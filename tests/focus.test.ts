import assert from 'node:assert/strict';

import * as N from 'expo-notifications';

import { getBlocker, setBlocker, type BlockAuth, type Blocker, type ScheduleWindow } from '@/lib/blocker';
import { addDays, todayKey, uid } from '@/lib/dates';
import { habitLogId } from '@/lib/domain';
import {
  applySchedules,
  endSession,
  pauseFocus,
  reconcileBlocking,
  reconcileFocus,
  remainingMs,
  resumeFocus,
  scheduleInWindow,
  scheduleWindows,
  SESSION_PREFIX,
  startSession,
} from '@/lib/focus';
import { bestHours, byTask, goalStreak, milestones, minutesByHour, periodTotals } from '@/lib/focusStats';
import { getState } from '@/lib/store';
import type { BlockSchedule, FocusSession } from '@/lib/types';

import { addSampleData } from './fixtures';

const results: string[] = [];
const tick = () => new Promise((r) => setTimeout(r, 20));
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}\n     ${(e as Error).message.split('\n').join('\n     ')}`);
    process.exitCode = 1;
  }
}

class FakeBlocker implements Blocker {
  unavailable = null;
  auth: BlockAuth = 'notDetermined';
  blocked = new Set<string>();
  acts = new Map<string, string>();
  failNext = false;
  status() {
    return this.auth;
  }
  async request() {
    this.auth = 'approved';
    return this.auth;
  }
  async revoke() {
    this.auth = 'notDetermined';
    this.blocked.clear();
    return this.auth;
  }
  configureShield() {}
  async block(selectionId: string, activity: string) {
    if (this.failNext) {
      this.failNext = false;
      return { ok: false as const, error: 'intervalTooShort' };
    }
    this.blocked.add(selectionId);
    this.acts.set(activity, selectionId);
    return { ok: true as const };
  }
  unblock(selectionId: string, activity: string) {
    this.acts.delete(activity);
    this.blocked.delete(selectionId);
  }
  reblock(selectionId: string) {
    this.blocked.add(selectionId);
  }
  activities() {
    return [...this.acts.keys()];
  }
  stopActivities(names: string[]) {
    for (const n of names) this.acts.delete(n);
  }
  shieldActive() {
    return this.blocked.size > 0;
  }
  resetBlocks() {
    this.blocked.clear();
  }
  async startSchedule(w: ScheduleWindow) {
    this.acts.set(w.activity, w.selectionId);
    return { ok: true as const };
  }
}

const today = todayKey();
const s = () => getState();
const timer = () => getState().settings.focusTimer;
const sessions = () => Object.values(getState().focusSessions).sort((a, b) => a.startedAt - b.startedAt);
const last = () => sessions()[sessions().length - 1];

async function main() {
  addSampleData();
  await test('first launch seeds five editable presets with their own durations', () => {
    const presets = Object.values(s().focusPresets).sort((a, b) => a.order - b.order);
    assert.deepEqual(
      presets.map((p) => [p.kind, p.minutes]),
      [
        ['deep', 60],
        ['quick', 25],
        ['study', 45],
        ['gym', 90],
        ['custom', 30],
      ],
    );
    assert.ok(presets.every((p) => p.selectionId === null));
  });

  await test('without the native module a session still runs and nothing claims to be blocked', async () => {
    assert.equal(getBlocker().unavailable, 'expoGo');
    await startSession({ minutes: 25, mode: 'pomodoro', breakMin: 5, selectionId: 'social', task: 'report' });
    assert.equal(timer().status, 'running');
    assert.equal(timer().block, null);
    assert.equal(timer().blockNotice, 'failed');
    endSession();
    assert.equal(timer().status, 'idle');
  });

  const fake = new FakeBlocker();
  setBlocker(fake);

  await test('without authorization no restriction is applied', async () => {
    await startSession({ minutes: 25, mode: 'pomodoro', breakMin: 5, selectionId: 'social' });
    assert.equal(fake.blocked.size, 0);
    assert.equal(timer().block, null);
    assert.equal(timer().blockNotice, 'revoked');
    endSession();
  });

  await test('an authorized session blocks, pause lifts it, resume re-applies, ending early removes it', async () => {
    await fake.request();
    await startSession({ minutes: 45, mode: 'pomodoro', breakMin: 5, selectionId: 'social', task: 'thesis' });
    assert.ok(fake.blocked.has('social'));
    const first = timer().block!;
    assert.ok(first.activity.startsWith(SESSION_PREFIX));
    pauseFocus();
    assert.equal(fake.blocked.size, 0);
    assert.equal(fake.acts.size, 0);
    assert.equal(timer().block, null);
    await resumeFocus();
    assert.ok(fake.blocked.has('social'));
    assert.notEqual(timer().block!.activity, first.activity);
    s().updateSettings({ focusTimer: { ...timer(), phaseStartedAt: Date.now() - 10 * 60000, endsAt: Date.now() + 35 * 60000 } });
    endSession();
    assert.equal(fake.blocked.size, 0);
    assert.equal(fake.acts.size, 0);
    assert.equal(last().completed, false);
    assert.equal(last().blocked, true);
    assert.equal(last().task, 'thesis');
    assert.ok(last().minutes >= 9 && last().minutes <= 11);
  });

  await test('sessions under 15 minutes are never blocked (iOS cannot end them on its own)', async () => {
    await startSession({ minutes: 10, mode: 'pomodoro', breakMin: 5, selectionId: 'social' });
    assert.equal(fake.blocked.size, 0);
    assert.equal(timer().blockNotice, 'tooShort');
    endSession();
  });

  await test('a native failure leaves nothing blocked and is reported', async () => {
    fake.failNext = true;
    await startSession({ minutes: 30, mode: 'deep', breakMin: 0, selectionId: 'social' });
    assert.equal(fake.blocked.size, 0);
    assert.equal(timer().blockNotice, 'failed');
    endSession();
  });

  await test('completion logs the session, credits the linked habit and unblocks; deep mode skips the break', async () => {
    const before = s().habitLogs[habitLogId('hb-focus', today)]?.value ?? 0;
    await startSession({ minutes: 60, mode: 'deep', breakMin: 0, selectionId: 'social', habitId: 'hb-focus', presetId: 'preset-deep' });
    assert.ok(fake.blocked.has('social'));
    assert.equal(reconcileFocus(Date.now() + 61 * 60000), 'focus');
    assert.equal(fake.blocked.size, 0);
    assert.equal(last().completed, true);
    assert.equal(last().minutes, 60);
    assert.equal(last().presetId, 'preset-deep');
    assert.equal(s().habitLogs[habitLogId('hb-focus', today)].value, before + 1);
    assert.equal(timer().phase, 'focus');
    assert.equal(timer().status, 'idle');
  });

  await test('a minutes-based habit gets the session minutes; pomodoro goes to its break', async () => {
    const before = s().habitLogs[habitLogId('hb-learn', today)]?.value ?? 0;
    await startSession({ minutes: 20, mode: 'pomodoro', breakMin: 5, habitId: 'hb-learn' });
    reconcileFocus(Date.now() + 21 * 60000);
    assert.equal(s().habitLogs[habitLogId('hb-learn', today)].value, before + 20);
    assert.equal(timer().phase, 'break');
    assert.equal(timer().plannedMin, 5);
    reconcileFocus();
    endSession();
  });

  await test('after a pause the remaining time never jumps above what was left', async () => {
    await startSession({ minutes: 30, mode: 'deep', breakMin: 0 });
    await tick();
    const before = Date.now() - 5 * 60000;
    s().updateSettings({ focusTimer: { ...timer(), endsAt: Date.now() + 25 * 60000 } });
    pauseFocus();
    await tick();
    const left = timer().remainingMs;
    await resumeFocus();
    await tick();
    assert.ok(remainingMs(timer(), before) <= left);
    endSession();
    await tick();
  });

  await test('a session for a learning topic is also logged as study time for that topic', async () => {
    const topicId = 'lt-focus-test';
    s().put('learnTopics', { id: topicId, name: 'Guitar', icon: 'musical-notes', color: 'learn', weeklyGoalMin: 120, journal: false, order: 99, createdAt: Date.now() });
    await startSession({ minutes: 30, mode: 'deep', breakMin: 0, task: 'Guitar', topicId });
    await tick();
    reconcileFocus(Date.now() + 31 * 60000);
    const focus = last();
    assert.equal(focus.topicId, topicId);
    const learn = s().learnSessions[focus.id];
    assert.equal(learn.topicId, topicId);
    assert.equal(learn.minutes, 30);
    assert.equal(learn.topic, '');
    assert.equal(timer().topicId, null);
    await tick();
    await startSession({ minutes: 30, mode: 'deep', breakMin: 0, task: 'Scales', topicId });
    s().updateSettings({ focusTimer: { ...timer(), phaseStartedAt: Date.now() - 10 * 60000, endsAt: Date.now() + 20 * 60000 } });
    endSession();
    await tick();
    const early = Object.values(s().focusSessions).sort((x, y) => (y.endedAt ?? 0) - (x.endedAt ?? 0))[0];
    assert.equal(early.completed, false);
    assert.equal(s().learnSessions[early.id].minutes, 10);
    assert.equal(s().learnSessions[early.id].topic, 'Scales');
  });

  await test('an expired session found after a restart is closed and its restriction removed', async () => {
    await startSession({ minutes: 25, mode: 'pomodoro', breakMin: 5, selectionId: 'social' });
    const activity = timer().block!.activity;
    s().updateSettings({ focusTimer: { ...timer(), endsAt: Date.now() - 1000 } });
    reconcileBlocking();
    assert.equal(fake.blocked.size, 0);
    assert.ok(!fake.acts.has(activity));
    assert.equal(reconcileFocus(), 'focus');
    assert.equal(last().completed, true);
    endSession();
  });

  await test('a leftover shield with no session or schedule is cleared on launch', () => {
    fake.blocked.add('orphan');
    fake.acts.set(`${SESSION_PREFIX}old`, 'orphan');
    reconcileBlocking();
    assert.equal(fake.blocked.size, 0);
    assert.equal(fake.acts.size, 0);
  });

  await test('revoking Screen Time access mid-session is detected and reported', async () => {
    await startSession({ minutes: 25, mode: 'pomodoro', breakMin: 5, selectionId: 'social' });
    await fake.revoke();
    reconcileBlocking();
    assert.equal(timer().block, null);
    assert.equal(timer().blockNotice, 'revoked');
    assert.equal(timer().status, 'running');
    endSession();
    await fake.request();
  });

  await test('schedules map weekdays to iOS numbering, handle overnight windows and stay under the monitor limit', async () => {
    const work: BlockSchedule = { id: 'work', name: 'Work', weekdays: [0, 6], start: '09:00', end: '18:00', selectionId: 'social', enabled: true, createdAt: Date.now() };
    const night: BlockSchedule = { id: 'night', name: 'Night', weekdays: [6], start: '23:00', end: '07:00', selectionId: 'games', enabled: true, createdAt: Date.now() };
    const w = scheduleWindows([work, night]);
    assert.deepEqual(
      w.map((x) => [x.activity, x.start.weekday, x.end.weekday]),
      [
        ['momentum_sched_work_0', 2, 2],
        ['momentum_sched_work_6', 1, 1],
        ['momentum_sched_night_6', 1, 2],
      ],
    );
    const mon = new Date(2026, 9, 26, 10, 0);
    const monLate = new Date(2026, 9, 26, 19, 0);
    const monEarly = new Date(2026, 9, 26, 6, 30);
    assert.equal(scheduleInWindow(work, mon), true);
    assert.equal(scheduleInWindow(work, monLate), false);
    assert.equal(scheduleInWindow(night, monEarly), true);
    s().put('blockSchedules', work, night);
    const res = await applySchedules();
    assert.deepEqual(res, { ok: true, count: 3 });
    assert.ok(fake.acts.has('momentum_sched_night_6'));
    const many: BlockSchedule = { ...work, id: 'many', weekdays: [0, 1, 2, 3, 4, 5, 6] };
    s().put('blockSchedules', many, { ...many, id: 'many2' }, { ...many, id: 'many3' });
    assert.deepEqual(await applySchedules(), { ok: false, error: 'tooMany' });
    s().remove('blockSchedules', 'many', 'many2', 'many3', 'work', 'night');
    await applySchedules();
  });

  await test('statistics only use recorded sessions', () => {
    const base = new Date(`${today}T09:40:00`).getTime();
    const mk = (date: string, minutes: number, completed: boolean, task = '', hourOffset = 0): FocusSession => ({
      id: uid(),
      date,
      startedAt: base + hourOffset * 3600000,
      minutes,
      task,
      completed,
    });
    const list = [mk(today, 50, true, 'Report'), mk(today, 10, false, 'report'), mk(addDays(today, -1), 120, true, 'Study', 2), mk(addDays(today, -2), 30, true)];
    const p = periodTotals(list, today);
    assert.deepEqual(p.today, { minutes: 60, completed: 1, abandoned: 1 });
    const hours = minutesByHour([list[0]]);
    assert.equal(hours[9], 20);
    assert.equal(hours[10], 30);
    assert.equal(bestHours(list)[0], 12);
    assert.deepEqual(goalStreak(list, 60, today), { current: 2, best: 2 });
    const m = milestones(list);
    assert.deepEqual(m.hoursReached, [1]);
    assert.equal(m.nextHours, 5);
    assert.deepEqual(
      byTask(list).map((r) => [r.title, r.minutes, r.sessions]),
      [
        ['Study', 120, 1],
        ['report', 60, 2],
      ],
    );
  });

  await test('a lock-screen notification shows while a session runs and clears when it ends', async () => {
    await startSession({ minutes: 25, mode: 'pomodoro', breakMin: 5, task: 'essay' });
    await tick();
    assert.ok((N as unknown as { presented: Set<string> }).presented.has('focus:ongoing'));
    pauseFocus();
    await tick();
    assert.ok((N as unknown as { presented: Set<string> }).presented.has('focus:ongoing'));
    endSession();
    await tick();
    assert.equal((N as unknown as { presented: Set<string> }).presented.has('focus:ongoing'), false);
  });

  console.log(results.join('\n'));
}

void main();
