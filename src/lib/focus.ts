import { getBlocker } from './blocker';
import { timeOf, timeToMinutes, toKey, tzOffset, uid, weekdayOf } from './dates';
import { habitLogId, setHabit } from './domain';
import { translate } from './i18n';
import { syncFocusActivity } from './live-activity';
import { cancelOneOff, clearOngoing, notifyFor, scheduleOneOff, showOngoing } from './notifications';
import { getState } from './store';
import type { BlockSchedule, FocusMode, FocusTimer, Habit } from './types';

const NOTIF_ID = 'focus:end';
const ONGOING_ID = 'focus:ongoing';
let ongoingKey = '';
export const SESSION_PREFIX = 'momentum_session_';
export const SCHEDULE_PREFIX = 'momentum_sched_';
export const MIN_BLOCK_MINUTES = 15;
export const MAX_MONITORS = 20;

function setTimer(patch: Partial<FocusTimer>) {
  const s = getState();
  s.updateSettings({ focusTimer: { ...s.settings.focusTimer, ...patch } });
  syncOngoing();
}

export function syncOngoing() {
  const timer = getState().settings.focusTimer;
  const key = `${timer.status}|${timer.phase}|${timer.endsAt}|${timer.remainingMs}|${!!timer.block}|${timer.task}`;
  if (key === ongoingKey) return;
  ongoingKey = key;
  if (timer.status === 'idle') {
    void clearOngoing(ONGOING_ID);
    syncFocusActivity(null);
    return;
  }
  const lang = getState().settings.language;
  const tr = (k: Parameters<typeof translate>[1], p?: Record<string, string | number>) => translate(lang, k, p);
  let title: string;
  let body: string;
  if (timer.status === 'paused') {
    title = tr('focus.ongoingPaused');
    body = tr('focus.ongoingPausedBody', { min: Math.ceil(timer.remainingMs / 60000) });
  } else {
    title = timer.phase === 'break' ? tr('focus.ongoingBreak') : timer.task ? `${tr('focus.ongoingTitle')} · ${timer.task}` : tr('focus.ongoingTitle');
    body = tr('focus.ongoingBody', { time: timeOf(timer.endsAt ?? Date.now()) });
    if (timer.phase === 'focus' && timer.block) body = `${body} · ${tr('focus.ongoingBlocked')}`;
  }
  if (notifyFor('focus')) void showOngoing(ONGOING_ID, title, body, '/focus');
  const end = timer.status === 'running' && timer.endsAt ? timer.endsAt : Date.now() + timer.remainingMs;
  syncFocusActivity({
    title: timer.phase === 'break' ? tr('focus.ongoingBreak') : tr('focus.ongoingTitle'),
    subtitle: timer.status === 'paused' ? tr('focus.ongoingPaused') : [timer.task, timer.block ? tr('focus.ongoingBlocked') : ''].filter(Boolean).join(' · ') || body,
    start: end - timer.plannedMin * 60000,
    end,
    paused: timer.status === 'paused',
    remaining: `${Math.ceil(timer.remainingMs / 60000)} ${tr('common.minShort')}`,
    isBreak: timer.phase === 'break',
  });
}

export function clearFocusNotices() {
  void cancelOneOff(NOTIF_ID);
  void clearOngoing(ONGOING_ID);
}

function phaseMinutes(phase: FocusTimer['phase']) {
  const { focusMin, breakMin } = getState().settings;
  return phase === 'focus' ? focusMin : breakMin;
}

function notify(endsAt: number, phase: FocusTimer['phase']) {
  const { language } = getState().settings;
  const title = translate(language, phase === 'focus' ? 'focus.notifFocusTitle' : 'focus.notifBreakTitle');
  const body = translate(language, phase === 'focus' ? 'focus.phaseDoneFocus' : 'focus.phaseDoneBreak');
  if (notifyFor('focus')) void scheduleOneOff(NOTIF_ID, title, body, new Date(endsAt), '/focus');
}

export function remainingMs(timer: FocusTimer, now = Date.now()) {
  if (timer.status === 'running' && timer.endsAt) return Math.min(timer.remainingMs, Math.max(0, timer.endsAt - now));
  return timer.remainingMs;
}

function idleFocus(): Partial<FocusTimer> {
  const m = phaseMinutes('focus');
  return {
    phase: 'focus',
    status: 'idle',
    endsAt: null,
    remainingMs: m * 60000,
    phaseStartedAt: null,
    plannedMin: m,
    task: '',
    mode: 'pomodoro',
    breakMin: getState().settings.breakMin,
    presetId: null,
    taskId: null,
    habitId: null,
    selectionId: null,
    topicId: null,
    block: null,
  };
}

export function scheduleInWindow(schedule: BlockSchedule, now = new Date()): boolean {
  if (!schedule.enabled || !schedule.selectionId) return false;
  const start = timeToMinutes(schedule.start);
  const end = timeToMinutes(schedule.end);
  const minute = now.getHours() * 60 + now.getMinutes();
  const today = weekdayOf(toKey(now));
  const yesterday = (today + 6) % 7;
  if (start < end) return schedule.weekdays.includes(today) && minute >= start && minute < end;
  return (schedule.weekdays.includes(today) && minute >= start) || (schedule.weekdays.includes(yesterday) && minute < end);
}

function restoreScheduledBlocks() {
  const blocker = getBlocker();
  for (const schedule of Object.values(getState().blockSchedules)) {
    if (scheduleInWindow(schedule)) blocker.reblock(schedule.selectionId!);
  }
}

async function applyBlock(selectionId: string, until: number) {
  const blocker = getBlocker();
  if (blocker.unavailable || blocker.status() !== 'approved') {
    setTimer({ block: null, blockNotice: blocker.unavailable ? 'failed' : 'revoked' });
    return;
  }
  if (until - Date.now() < MIN_BLOCK_MINUTES * 60000) {
    setTimer({ block: null, blockNotice: 'tooShort' });
    return;
  }
  const started = getState().settings.focusTimer.phaseStartedAt;
  const activity = `${SESSION_PREFIX}${uid()}`;
  const result = await blocker.block(selectionId, activity, until);
  const timer = getState().settings.focusTimer;
  const stillRunning = timer.status === 'running' && timer.phase === 'focus' && timer.phaseStartedAt === started;
  if (result.ok && !stillRunning) {
    blocker.unblock(selectionId, activity);
    restoreScheduledBlocks();
    return;
  }
  if (result.ok) setTimer({ block: { selectionId, activity, appliedAt: Date.now(), until }, blockNotice: null });
  else setTimer({ block: null, blockNotice: 'failed' });
}

function liftBlock() {
  const { block } = getState().settings.focusTimer;
  if (!block) return;
  getBlocker().unblock(block.selectionId, block.activity);
  setTimer({ block: null });
  restoreScheduledBlocks();
}

export interface StartOptions {
  minutes: number;
  mode: FocusMode;
  breakMin: number;
  task?: string;
  taskId?: string | null;
  presetId?: string | null;
  habitId?: string | null;
  selectionId?: string | null;
  topicId?: string | null;
}

export async function startSession(o: StartOptions) {
  const timer = getState().settings.focusTimer;
  if (timer.status !== 'idle') return;
  const now = Date.now();
  const endsAt = now + o.minutes * 60000;
  setTimer({
    phase: 'focus',
    status: 'running',
    endsAt,
    remainingMs: o.minutes * 60000,
    plannedMin: o.minutes,
    phaseStartedAt: now,
    task: o.task ?? '',
    taskId: o.taskId ?? null,
    mode: o.mode,
    breakMin: o.breakMin,
    presetId: o.presetId ?? null,
    habitId: o.habitId ?? null,
    selectionId: o.selectionId ?? null,
    topicId: o.topicId ?? null,
    block: null,
    blockNotice: null,
  });
  notify(endsAt, 'focus');
  if (o.selectionId) await applyBlock(o.selectionId, endsAt);
}

export async function resumeFocus() {
  const timer = getState().settings.focusTimer;
  if (timer.status !== 'paused') return;
  const endsAt = Date.now() + timer.remainingMs;
  setTimer({ status: 'running', endsAt });
  notify(endsAt, timer.phase);
  if (timer.phase === 'focus' && timer.selectionId) await applyBlock(timer.selectionId, endsAt);
}

export function startFocus(task?: string) {
  const timer = getState().settings.focusTimer;
  if (timer.status === 'running') return;
  if (timer.status === 'paused') {
    void resumeFocus();
    return;
  }
  if (timer.phase === 'break') {
    const endsAt = Date.now() + timer.remainingMs;
    setTimer({ status: 'running', endsAt, phaseStartedAt: Date.now() });
    notify(endsAt, 'break');
    return;
  }
  const { focusMin, breakMin } = getState().settings;
  void startSession({ minutes: timer.plannedMin || focusMin, mode: timer.mode ?? 'pomodoro', breakMin: timer.breakMin ?? breakMin, task: task ?? timer.task });
}

export function pauseFocus() {
  const timer = getState().settings.focusTimer;
  if (timer.status !== 'running') return;
  setTimer({ status: 'paused', remainingMs: remainingMs(timer), endsAt: null });
  void cancelOneOff(NOTIF_ID);
  liftBlock();
}

export function isMinutesHabit(habit: Habit) {
  return !!habit.target && /^(წთ|წუთი|min|mins|minutes?)$/i.test(habit.unit.trim());
}

function creditHabit(habitId: string | null | undefined, date: string, minutes: number) {
  if (!habitId) return;
  const s = getState();
  const habit = s.habits[habitId];
  if (!habit || habit.archived) return;
  const log = s.habitLogs[habitLogId(habit.id, date)];
  if (habit.target) {
    const step = isMinutesHabit(habit) ? Math.round(minutes) : 1;
    setHabit(habit, date, { value: (log?.value ?? 0) + step });
  } else setHabit(habit, date, { done: true });
}

function creditTopic(id: string, timer: FocusTimer, date: string, startedAt: number, minutes: number) {
  const topic = timer.topicId ? getState().learnTopics[timer.topicId] : undefined;
  if (!topic) return;
  getState().put('learnSessions', { id, topicId: topic.id, date, minutes: Math.round(minutes), topic: timer.task === topic.name ? '' : timer.task, notes: '', createdAt: startedAt });
}

function logSession(minutes: number, completed: boolean) {
  const timer = getState().settings.focusTimer;
  if (minutes < 1) return;
  const startedAt = timer.phaseStartedAt ?? Date.now() - minutes * 60000;
  const date = toKey(new Date(startedAt));
  const id = uid();
  getState().put('focusSessions', {
    id,
    date,
    startedAt,
    tz: tzOffset(startedAt),
    minutes: Math.round(minutes),
    task: timer.task,
    completed,
    plannedMin: timer.plannedMin,
    endedAt: Date.now(),
    mode: timer.mode ?? 'pomodoro',
    presetId: timer.presetId ?? null,
    taskId: timer.taskId ?? null,
    habitId: timer.habitId ?? null,
    topicId: timer.topicId ?? null,
    blocked: !!timer.block,
  });
  creditTopic(id, timer, date, startedAt, minutes);
  if (completed) creditHabit(timer.habitId, date, minutes);
}

export function endSession() {
  const timer = getState().settings.focusTimer;
  if (timer.phase === 'focus' && timer.status !== 'idle') {
    const elapsed = timer.plannedMin * 60000 - remainingMs(timer);
    logSession(elapsed / 60000, false);
  }
  liftBlock();
  setTimer({ ...idleFocus(), blockNotice: null });
  void cancelOneOff(NOTIF_ID);
}

export const resetFocus = endSession;

export function skipBreak() {
  setTimer(idleFocus());
  void cancelOneOff(NOTIF_ID);
}

export function reconcileFocus(now = Date.now()): FocusTimer['phase'] | null {
  const timer = getState().settings.focusTimer;
  if (timer.status !== 'running' || !timer.endsAt || timer.endsAt > now) return null;
  if (timer.phase === 'focus') {
    logSession(timer.plannedMin, true);
    liftBlock();
    const breakMin = timer.breakMin ?? phaseMinutes('break');
    if (timer.mode === 'deep' || breakMin <= 0) {
      setTimer(idleFocus());
      return 'focus';
    }
    setTimer({ phase: 'break', status: 'idle', endsAt: null, remainingMs: breakMin * 60000, phaseStartedAt: null, plannedMin: breakMin, block: null });
    return 'focus';
  }
  setTimer(idleFocus());
  return 'break';
}

export function reconcileBlocking(now = Date.now()) {
  const blocker = getBlocker();
  const timer = getState().settings.focusTimer;
  if (blocker.unavailable) {
    if (timer.block) setTimer({ block: null });
    return;
  }
  const sessionLive = timer.status === 'running' && timer.phase === 'focus' && !!timer.endsAt && timer.endsAt > now;
  if (timer.block && blocker.status() !== 'approved') {
    setTimer({ block: null, blockNotice: 'revoked' });
  } else if (timer.block && !sessionLive) {
    liftBlock();
  }
  const keep = getState().settings.focusTimer.block?.activity;
  blocker.stopActivities(blocker.activities().filter((a) => a.startsWith(SESSION_PREFIX) && a !== keep));
  const scheduled = Object.values(getState().blockSchedules).some((s) => scheduleInWindow(s, new Date(now)));
  if (!getState().settings.focusTimer.block && !scheduled && blocker.shieldActive()) blocker.resetBlocks();
}

export function scheduleWindows(schedules: BlockSchedule[]) {
  const windows = [];
  for (const s of schedules) {
    if (!s.enabled || !s.selectionId) continue;
    const [sh, sm] = s.start.split(':').map(Number);
    const [eh, em] = s.end.split(':').map(Number);
    const overnight = timeToMinutes(s.end) <= timeToMinutes(s.start);
    for (const wd of s.weekdays) {
      const iosStart = ((wd + 1) % 7) + 1;
      const iosEnd = overnight ? (iosStart % 7) + 1 : iosStart;
      windows.push({
        activity: `${SCHEDULE_PREFIX}${s.id}_${wd}`,
        selectionId: s.selectionId,
        start: { weekday: iosStart, hour: sh, minute: sm },
        end: { weekday: iosEnd, hour: eh, minute: em },
      });
    }
  }
  return windows;
}

export type ScheduleApplyResult = { ok: true; count: number } | { ok: false; error: 'tooMany' | 'unavailable' | 'failed'; detail?: string };

export async function applySchedules(): Promise<ScheduleApplyResult> {
  const blocker = getBlocker();
  if (blocker.unavailable || blocker.status() !== 'approved') return { ok: false, error: 'unavailable' };
  const windows = scheduleWindows(Object.values(getState().blockSchedules));
  if (windows.length > MAX_MONITORS - 1) return { ok: false, error: 'tooMany' };
  blocker.stopActivities(blocker.activities().filter((a) => a.startsWith(SCHEDULE_PREFIX)));
  for (const w of windows) {
    const res = await blocker.startSchedule(w);
    if (!res.ok) return { ok: false, error: 'failed', detail: res.error };
  }
  const active = Object.values(getState().blockSchedules).some((s) => scheduleInWindow(s));
  if (!getState().settings.focusTimer.block && !active && blocker.shieldActive()) blocker.resetBlocks();
  restoreScheduledBlocks();
  return { ok: true, count: windows.length };
}

export function removeAllRestrictions() {
  const blocker = getBlocker();
  if (blocker.unavailable) return;
  blocker.stopActivities(blocker.activities());
  blocker.resetBlocks();
  if (getState().settings.focusTimer.block) setTimer({ block: null });
  getState().put('blockSchedules', ...Object.values(getState().blockSchedules).map((s) => ({ ...s, enabled: false })));
}

export function applyFocusLengths() {
  const timer = getState().settings.focusTimer;
  if (timer.status !== 'idle') return;
  const m = phaseMinutes(timer.phase);
  setTimer({ remainingMs: m * 60000, plannedMin: m });
}
