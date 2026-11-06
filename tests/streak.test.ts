import assert from 'node:assert/strict';

import { addDays, todayKey } from '@/lib/dates';
import { setHabit } from '@/lib/domain';
import { getState } from '@/lib/store';
import { BADGES, badgeMetrics, computeStreak, earnedBadges, startBadgeWatcher, streakDays, weekMarks } from '@/lib/streak';

import { addSampleData } from './fixtures';

const results: string[] = [];
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}\n     ${(e as Error).message.split('\n').join('\n     ')}`);
    process.exitCode = 1;
  }
}

const today = todayKey();
const days = (...offsets: number[]) => new Set(offsets.map((o) => addDays(today, -o)));

async function main() {
  addSampleData();
  await test('today not done yet does not break the streak', () => {
    const s = computeStreak(days(1, 2, 3), today);
    assert.equal(s.current, 3);
    assert.equal(s.todayDone, false);
    assert.equal(s.marks[today], 'pending');
    assert.equal(computeStreak(days(0, 1, 2, 3), today).current, 4);
  });

  await test('a missed day resets the streak when no freeze is saved', () => {
    const s = computeStreak(days(0, 1, 3, 4, 5), today);
    assert.equal(s.current, 2);
    assert.equal(s.best, 3);
    assert.equal(s.marks[addDays(today, -2)], 'missed');
  });

  await test('every 7 counted days earn a freeze (max 2) that covers a missed day', () => {
    const s = computeStreak(days(0, 1, 3, 4, 5, 6, 7, 8, 9), today);
    assert.equal(s.marks[addDays(today, -2)], 'frozen');
    assert.equal(s.current, 9);
    assert.equal(s.freezes, 0);
    const long = computeStreak(new Set(Array.from({ length: 30 }, (_, i) => addDays(today, -i))), today);
    assert.equal(long.freezes, 2);
    assert.equal(long.current, 30);
  });

  await test('week marks never show days before first use as missed', () => {
    const marks = weekMarks(computeStreak(days(0), today), today);
    assert.ok(marks.every((m) => m.mark === 'before' || m.mark === 'done' || m.mark === 'future'));
  });

  await test('badges come only from recorded data and celebrate only new ones', () => {
    getState().updateSettings({ dailyGoalPct: 0 });
    const s = getState();
    assert.deepEqual(earnedBadges(badgeMetrics(s, today)), []);
    const stop = startBadgeWatcher();
    assert.equal(getState().settings.badgesInitialized, true);
    const water = s.habits['hb-water'];
    for (const o of [2, 1, 0]) setHabit(water, addDays(today, -o), { value: 8 });
    const earned = Object.values(getState().badges);
    assert.ok(earned.some((b) => b.id === 'water3' && b.seen === false));
    assert.ok(earned.some((b) => b.id === 'streak3'));
    stop();
    assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
  });

  await test('with a daily goal, a day counts only when enough of the plan is done; rest days do not break the streak', () => {
    const y = addDays(today, -1);
    const habits = Object.values(getState().habits).sort((a, b) => a.order - b.order);
    for (const h of habits.slice(0, 6)) setHabit(h, y, h.target ? { value: h.target } : { done: true });
    const half = streakDays(getState(), today, { goalPct: 50, tools: [] });
    assert.ok(half.counted.has(y));
    const strict = streakDays(getState(), today, { goalPct: 75, tools: [] });
    assert.ok(!strict.counted.has(y));
    const any = streakDays(getState(), today, { goalPct: 0, tools: [] });
    assert.ok(any.counted.has(y));
    const rested = computeStreak(days(0, 2), today, days(1));
    assert.equal(rested.current, 2);
    assert.equal(rested.marks[addDays(today, -1)], 'rest');
  });

  console.log(results.join('\n'));
}

void main();
