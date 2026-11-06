import { addDays, diffDays, rangeKeys, startOfWeek, todayKey } from './dates';
import { habitStreak, isDailyHabit, isHabitDone } from './domain';
import { goalStatus } from './finance';
import { dosesForDate } from './meds';
import { getState, useStore } from './store';
import { completion, dayPlan, filterPlan, goalReached } from './today';
import type { CollectionState, DateKey } from './types';

export type StreakState = Pick<
  CollectionState,
  'doseLogs' | 'activityLogs' | 'habitLogs' | 'habits' | 'focusSessions' | 'workouts' | 'meds' | 'goals' | 'goalEntries' | 'reviews' | 'activities'
>;

export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;

export function activeDays(s: StreakState): Set<DateKey> {
  const days = new Set<DateKey>();
  for (const l of Object.values(s.doseLogs)) if (l.status === 'taken') days.add(l.date);
  for (const l of Object.values(s.activityLogs)) if (l.status === 'done') days.add(l.date);
  for (const l of Object.values(s.habitLogs)) {
    const habit = s.habits[l.habitId];
    if (l.done || l.value > 0 || (habit && isHabitDone(habit, l))) days.add(l.date);
  }
  for (const f of Object.values(s.focusSessions)) if (f.completed) days.add(f.date);
  for (const w of Object.values(s.workouts)) if (w.completed) days.add(w.date);
  return days;
}

export type DayMark = 'done' | 'frozen' | 'rest' | 'missed' | 'pending' | 'future' | 'before';

export interface Streak {
  current: number;
  best: number;
  freezes: number;
  todayDone: boolean;
  marks: Record<DateKey, DayMark>;
  first: DateKey | null;
}

export interface StreakRule {
  goalPct: number;
  tools: readonly string[];
}

export function streakDays(s: StreakState, today: DateKey, rule: StreakRule, now = Date.now()): { counted: Set<DateKey>; rest: Set<DateKey> } {
  const active = activeDays(s);
  if (rule.goalPct <= 0) return { counted: active, rest: new Set() };
  const counted = new Set<DateKey>();
  const rest = new Set<DateKey>();
  const first = [...active].sort()[0];
  if (!first || first > today) return { counted, rest };
  for (const day of rangeKeys(first, today)) {
    const comp = completion(filterPlan(dayPlan(s, day, now), rule.tools));
    if (comp.total === 0) rest.add(day);
    else if (goalReached(comp, rule.goalPct)) counted.add(day);
  }
  return { counted, rest };
}

export function computeStreak(days: Set<DateKey>, today: DateKey, rest: Set<DateKey> = new Set()): Streak {
  const sorted = [...days].filter((d) => d <= today).sort();
  const first = sorted[0] ?? null;
  const marks: Record<DateKey, DayMark> = {};
  let current = 0;
  let best = 0;
  let freezes = 0;
  let sinceFreeze = 0;
  if (first) {
    for (const day of rangeKeys(first, today)) {
      if (days.has(day)) {
        current++;
        sinceFreeze++;
        if (sinceFreeze >= FREEZE_EVERY) {
          sinceFreeze = 0;
          freezes = Math.min(MAX_FREEZES, freezes + 1);
        }
        marks[day] = 'done';
      } else if (rest.has(day)) {
        marks[day] = 'rest';
      } else if (day === today) {
        marks[day] = 'pending';
      } else if (current > 0 && freezes > 0) {
        freezes--;
        marks[day] = 'frozen';
      } else {
        current = 0;
        sinceFreeze = 0;
        marks[day] = 'missed';
      }
      best = Math.max(best, current);
    }
  }
  return { current, best, freezes, todayDone: days.has(today), marks, first };
}

export function weekMarks(streak: Streak, today: DateKey): { date: DateKey; mark: DayMark }[] {
  const start = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const mark: DayMark = date > today ? 'future' : !streak.first || date < streak.first ? 'before' : (streak.marks[date] ?? 'missed');
    return { date, mark };
  });
}

function longestRun(dates: DateKey[]): number {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let prev: DateKey | null = null;
  for (const d of sorted) {
    run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export type BadgeGroup = 'streak' | 'meds' | 'training' | 'habits' | 'focus' | 'wealth';

export interface BadgeDef {
  id: string;
  group: BadgeGroup;
  icon: string;
  value: number;
  progress: (m: BadgeMetrics) => number;
}

export interface BadgeMetrics {
  bestStreak: number;
  medRun: number;
  workouts: number;
  waterRun: number;
  bestHabitRun: number;
  focusHours: number;
  goalsReached: number;
  reviewRun: number;
}

export function badgeMetrics(s: StreakState, today: DateKey, rule: StreakRule = { goalPct: 0, tools: [] }): BadgeMetrics {
  const days = streakDays(s, today, rule);
  const streak = computeStreak(days.counted, today, days.rest);
  const doseDays: DateKey[] = [];
  const medDates = [...new Set(Object.values(s.doseLogs).map((l) => l.date))];
  for (const d of medDates) {
    if (d > today) continue;
    const items = dosesForDate(s.meds, s.doseLogs, d);
    if (items.length > 0 && items.every((i) => i.state === 'taken')) doseDays.push(d);
  }
  const water = s.habits['hb-water'];
  const waterDays = water ? Object.values(s.habitLogs).filter((l) => l.habitId === water.id && isHabitDone(water, l)).map((l) => l.date) : [];
  const habitBest = Math.max(0, ...Object.values(s.habits).filter(isDailyHabit).map((h) => habitStreak(h, s.habitLogs, today).best));
  const doneActivities = Object.values(s.activityLogs).filter((l) => l.status === 'done' && s.activities[l.activityId]?.kind !== 'rest').length;
  const looseWorkouts = Object.values(s.workouts).filter((w) => w.completed && !w.activityId).length;
  const focusHours = Object.values(s.focusSessions).reduce((a, f) => a + f.minutes, 0) / 60;
  const goalsReached = Object.values(s.goals).filter((g) => g.target > 0 && goalStatus(g, s.goalEntries, today).remaining === 0).length;
  const months = Object.keys(s.reviews).sort();
  let reviewRun = 0;
  let run = 0;
  for (let i = 0; i < months.length; i++) {
    const prev = months[i - 1];
    const consecutive = prev && diffDays(`${prev}-01`, `${months[i]}-01`) <= 31;
    run = consecutive ? run + 1 : 1;
    reviewRun = Math.max(reviewRun, run);
  }
  return {
    bestStreak: streak.best,
    medRun: longestRun(doseDays),
    workouts: doneActivities + looseWorkouts,
    waterRun: longestRun(waterDays),
    bestHabitRun: habitBest,
    focusHours,
    goalsReached,
    reviewRun,
  };
}

const streakBadge = (n: number): BadgeDef => ({ id: `streak${n}`, group: 'streak', icon: 'flame', value: n, progress: (m) => m.bestStreak / n });

export const BADGES: BadgeDef[] = [
  ...[3, 7, 14, 30, 50, 100, 365].map(streakBadge),
  { id: 'meds7', group: 'meds', icon: 'medkit', value: 7, progress: (m) => m.medRun / 7 },
  { id: 'meds30', group: 'meds', icon: 'medkit', value: 30, progress: (m) => m.medRun / 30 },
  { id: 'workouts10', group: 'training', icon: 'barbell', value: 10, progress: (m) => m.workouts / 10 },
  { id: 'workouts50', group: 'training', icon: 'barbell', value: 50, progress: (m) => m.workouts / 50 },
  { id: 'workouts100', group: 'training', icon: 'barbell', value: 100, progress: (m) => m.workouts / 100 },
  { id: 'water3', group: 'habits', icon: 'water', value: 3, progress: (m) => m.waterRun / 3 },
  { id: 'habit30', group: 'habits', icon: 'checkmark-done', value: 30, progress: (m) => m.bestHabitRun / 30 },
  { id: 'focus10', group: 'focus', icon: 'timer', value: 10, progress: (m) => m.focusHours / 10 },
  { id: 'focus50', group: 'focus', icon: 'timer', value: 50, progress: (m) => m.focusHours / 50 },
  { id: 'focus100', group: 'focus', icon: 'timer', value: 100, progress: (m) => m.focusHours / 100 },
  { id: 'goal1', group: 'wealth', icon: 'flag', value: 1, progress: (m) => m.goalsReached },
  { id: 'review3', group: 'wealth', icon: 'calendar', value: 3, progress: (m) => m.reviewRun / 3 },
];

export function earnedBadges(m: BadgeMetrics): string[] {
  return BADGES.filter((b) => b.progress(m) >= 1).map((b) => b.id);
}

export function syncBadges(today = todayKey()) {
  const s = getState();
  const earned = earnedBadges(badgeMetrics(s, today, { goalPct: s.settings.dailyGoalPct, tools: s.settings.tools }));
  const fresh = earned.filter((id) => !s.badges[id]);
  const celebrate = s.settings.badgesInitialized && s.settings.badgeCelebrations;
  if (fresh.length) s.put('badges', ...fresh.map((id) => ({ id, earnedAt: Date.now(), seen: !celebrate })));
  if (!s.settings.badgesInitialized) s.updateSettings({ badgesInitialized: true });
}

const WATCHED = ['doseLogs', 'activityLogs', 'habitLogs', 'focusSessions', 'workouts', 'goalEntries', 'goals', 'reviews'] as const;

export function startBadgeWatcher(): () => void {
  syncBadges();
  return useStore.subscribe((state, prev) => {
    if (WATCHED.some((k) => state[k] !== prev[k])) syncBadges();
  });
}
