import { addDays, addMonths, daysInMonth, diffDays, rangeKeys, startOfMonth, startOfWeek, todayKey, uid, weekdayOf } from './dates';
import { getState } from './store';
import type {
  Activity,
  ActivityLog,
  ActivityStatus,
  DateKey,
  Exercise,
  FocusSession,
  Habit,
  HabitLog,
  GoalPeriod,
  HabitPeriod,
  Settings,
  Workout,
  WorkoutExercise,
} from './types';

export function activitiesForDate(activities: Record<string, Activity>, date: DateKey): Activity[] {
  const wd = weekdayOf(date);
  return Object.values(activities)
    .filter((a) => !a.archived && (a.date ? a.date === date : a.weekday === wd))
    .sort((a, b) => a.time.localeCompare(b.time) || a.createdAt - b.createdAt);
}

export function activityLogId(activityId: string, date: DateKey) {
  return `${activityId}|${date}`;
}

export function setActivityStatus(activity: Activity, date: DateKey, status: ActivityStatus | null, workoutId: string | null = null) {
  const s = getState();
  const id = activityLogId(activity.id, date);
  if (status === null) {
    s.remove('activityLogs', id);
    return;
  }
  const log: ActivityLog = { id, activityId: activity.id, date, status, workoutId: workoutId ?? s.activityLogs[id]?.workoutId ?? null, at: Date.now() };
  s.put('activityLogs', log);
}

export function postponeActivity(activity: Activity, date: DateKey) {
  const copy: Activity = {
    ...activity,
    id: uid(),
    weekday: null,
    date: addDays(date, 1),
    createdAt: Date.now(),
  };
  getState().put('activities', copy);
  setActivityStatus(activity, date, 'postponed');
}

export function lastSetsFor(workouts: Record<string, Workout>, exerciseId: string, excludeId?: string): WorkoutExercise | null {
  let best: { date: string; created: number; ex: WorkoutExercise } | null = null;
  for (const w of Object.values(workouts)) {
    if (w.id === excludeId) continue;
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done));
    if (!ex) continue;
    if (!best || w.date > best.date || (w.date === best.date && w.createdAt > best.created)) best = { date: w.date, created: w.createdAt, ex };
  }
  return best?.ex ?? null;
}

export function newWorkout(date: DateKey, activity: Activity | null, exercises: Record<string, Exercise>, workouts: Record<string, Workout>): Workout {
  const items: WorkoutExercise[] = (activity?.exerciseIds ?? [])
    .map((id) => exercises[id])
    .filter((e): e is Exercise => !!e)
    .map((e) => {
      const last = lastSetsFor(workouts, e.id);
      const sets = last
        ? last.sets.filter((s) => s.done).map((s) => ({ ...s, done: false }))
        : [{ reps: null, weight: null, seconds: null, distance: null, done: false }];
      return { exerciseId: e.id, name: e.name, metric: e.metric, sets, restSec: last?.restSec ?? null, notes: '' };
    });
  return {
    id: uid(),
    date,
    activityId: activity?.id ?? null,
    title: activity?.title ?? '',
    kind: activity?.kind ?? 'other',
    durationMin: activity?.duration ?? 45,
    distanceM: null,
    notes: '',
    exercises: items,
    completed: false,
    createdAt: Date.now(),
  };
}

export interface PersonalRecord {
  exerciseId: string;
  value: number;
  reps: number | null;
  date: DateKey;
}

export function personalRecord(workouts: Record<string, Workout>, exercise: Exercise): PersonalRecord | null {
  let pr: PersonalRecord | null = null;
  for (const w of Object.values(workouts)) {
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exercise.id) continue;
      for (const set of ex.sets) {
        if (!set.done) continue;
        const value =
          exercise.metric === 'weight' ? set.weight : exercise.metric === 'reps' ? set.reps : exercise.metric === 'time' ? set.seconds : set.distance;
        if (value === null || value === undefined) continue;
        if (!pr || value > pr.value || (value === pr.value && (set.reps ?? 0) > (pr.reps ?? 0))) {
          pr = { exerciseId: exercise.id, value, reps: set.reps, date: w.date };
        }
      }
    }
  }
  return pr;
}

export function exerciseSeries(workouts: Record<string, Workout>, exerciseId: string, from: DateKey, to: DateKey) {
  const byDate: Record<string, number> = {};
  for (const w of Object.values(workouts)) {
    if (w.date < from || w.date > to) continue;
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets) {
        if (!s.done || s.weight === null) continue;
        byDate[w.date] = Math.max(byDate[w.date] ?? 0, s.weight);
      }
    }
  }
  return Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

export function habitLogId(habitId: string, date: DateKey) {
  return `${habitId}|${date}`;
}

export function isHabitDone(habit: Habit, log: HabitLog | undefined): boolean {
  if (!log) return false;
  if (habit.target) return log.value >= habit.target || log.done;
  return log.done;
}

export function habitPeriod(habit: Habit): HabitPeriod {
  return habit.period ?? 'day';
}

export function isDailyHabit(habit: Habit): boolean {
  return habitPeriod(habit) === 'day';
}

export const GOAL_PERIODS: GoalPeriod[] = ['week', 'month', 'year'];

export function isOnceGoal(habit: Habit): boolean {
  return habitPeriod(habit) === 'once';
}

function goalPeriod(habit: Habit): GoalPeriod {
  const period = habitPeriod(habit);
  return period === 'day' || period === 'once' ? 'week' : period;
}

export function periodRange(period: GoalPeriod, date: DateKey): { from: DateKey; to: DateKey } {
  if (period === 'week') {
    const from = startOfWeek(date);
    return { from, to: addDays(from, 6) };
  }
  if (period === 'year') {
    const year = date.slice(0, 4);
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
  const from = startOfMonth(date);
  return { from, to: addDays(from, daysInMonth(from) - 1) };
}

export function periodProgress(habit: Habit, logs: Record<string, HabitLog>, date: DateKey): { count: number; goal: number; met: boolean; from: DateKey; to: DateKey } {
  const { from, to } = periodRange(goalPeriod(habit), date);
  let count = 0;
  for (const l of Object.values(logs)) if (l.habitId === habit.id && l.date >= from && l.date <= to && isHabitDone(habit, l)) count++;
  const goal = Math.max(1, habit.timesPerPeriod ?? 1);
  return { count, goal, met: count >= goal, from, to };
}

function previousPeriod(period: GoalPeriod, from: DateKey): DateKey {
  if (period === 'week') return addDays(from, -7);
  return addMonths(from, period === 'month' ? -1 : -12);
}

export function goalsSummary(habits: Habit[], logs: Record<string, HabitLog>, date: DateKey): { period: GoalPeriod; met: number; total: number }[] {
  return GOAL_PERIODS.map((period) => {
    const goals = habits.filter((h) => !h.archived && habitPeriod(h) === period);
    return { period, total: goals.length, met: goals.filter((h) => periodProgress(h, logs, date).met).length };
  }).filter((x) => x.total > 0);
}

export function periodStreak(habit: Habit, logs: Record<string, HabitLog>, today = todayKey()): { current: number; best: number } {
  const period = goalPeriod(habit);
  const created = new Date(habit.createdAt);
  const createdKey = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
  const first = Object.values(logs)
    .filter((l) => l.habitId === habit.id)
    .reduce((min, l) => (l.date < min ? l.date : min), createdKey);
  const met: boolean[] = [];
  let from = periodRange(period, today).from;
  while (from >= periodRange(period, first).from) {
    met.push(periodProgress(habit, logs, from).met);
    from = previousPeriod(period, from);
  }
  let current = 0;
  for (let i = met[0] ? 0 : 1; i < met.length && met[i]; i++) current++;
  let best = 0;
  let run = 0;
  for (const m of [...met].reverse()) {
    run = m ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best };
}

export function setHabit(habit: Habit, date: DateKey, patch: Partial<Pick<HabitLog, 'value' | 'done' | 'note'>>) {
  const s = getState();
  const id = habitLogId(habit.id, date);
  const prev = s.habitLogs[id] ?? { id, habitId: habit.id, date, value: 0, done: false, note: '' };
  const next: HabitLog = { ...prev, ...patch };
  if (habit.target && patch.value !== undefined) next.done = next.value >= habit.target;
  if (!next.done && next.value === 0 && !next.note) s.remove('habitLogs', id);
  else s.put('habitLogs', next);
}

export function onceDoneLog(habit: Habit, logs: Record<string, HabitLog>): HabitLog | undefined {
  return Object.values(logs).find((l) => l.habitId === habit.id && isHabitDone(habit, l));
}

export function toggleOnceGoal(habit: Habit, date: DateKey) {
  const done = onceDoneLog(habit, getState().habitLogs);
  if (done) setHabit(habit, done.date, { done: false, value: 0 });
  else setHabit(habit, date, { done: true });
}

export function toggleHabit(habit: Habit, date: DateKey) {
  const log = getState().habitLogs[habitLogId(habit.id, date)];
  const done = isHabitDone(habit, log);
  if (habit.target) setHabit(habit, date, { value: done ? 0 : habit.target, done: !done });
  else setHabit(habit, date, { done: !done });
}

export function habitStreak(habit: Habit, logs: Record<string, HabitLog>, today = todayKey()) {
  let current = 0;
  let d = isHabitDone(habit, logs[habitLogId(habit.id, today)]) ? today : addDays(today, -1);
  while (isHabitDone(habit, logs[habitLogId(habit.id, d)])) {
    current++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  const start = new Date(habit.createdAt);
  const startKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  const first = Object.values(logs)
    .filter((l) => l.habitId === habit.id)
    .reduce((min, l) => (l.date < min ? l.date : min), startKey);
  for (const key of rangeKeys(first, today)) {
    if (isHabitDone(habit, logs[habitLogId(habit.id, key)])) {
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }
  return { current, best };
}

export function habitRate(habits: Habit[], logs: Record<string, HabitLog>, from: DateKey, to: DateKey) {
  const today = todayKey();
  let total = 0;
  let done = 0;
  for (const key of rangeKeys(from, to < today ? to : today)) {
    for (const h of habits) {
      total++;
      if (isHabitDone(h, logs[habitLogId(h.id, key)])) done++;
    }
  }
  return total === 0 ? 0 : done / total;
}

export function socialTargetFor(settings: Settings, date: DateKey): { target: number; day: number; week: number } {
  const day = Math.max(0, diffDays(settings.socialStartDate, date));
  const week = Math.min(3, Math.floor(day / 7));
  const step = (settings.socialBaselineMin - settings.socialGoalMin) / 4;
  const target = day >= 28 ? settings.socialGoalMin : Math.round(settings.socialBaselineMin - step * (week + 1));
  return { target: Math.max(settings.socialGoalMin, target), day: Math.min(30, day + 1), week: week + 1 };
}

export function focusMinutesOn(sessions: Record<string, FocusSession>, date: DateKey) {
  return Object.values(sessions)
    .filter((f) => f.date === date)
    .reduce((sum, f) => sum + f.minutes, 0);
}

export function sumByDate<T extends { date: DateKey }>(items: T[], value: (item: T) => number, from: DateKey, to: DateKey) {
  const out: Record<string, number> = {};
  for (const key of rangeKeys(from, to)) out[key] = 0;
  for (const item of items) if (item.date >= from && item.date <= to) out[item.date] += value(item);
  return out;
}

export function weekBuckets(from: DateKey, to: DateKey) {
  const buckets: { start: DateKey; end: DateKey }[] = [];
  for (let s = startOfWeek(from); s <= to; s = addDays(s, 7)) buckets.push({ start: s, end: addDays(s, 6) });
  return buckets;
}

export const WORKOUT_KINDS: Activity['kind'][] = ['swim', 'run', 'walk', 'cycle', 'hike', 'yoga', 'upper', 'lower', 'full', 'basketball', 'football', 'tennis', 'ski', 'balance', 'mobility', 'flexibility', 'recovery', 'other'];

export const ACTIVITY_ICONS: Record<Activity['kind'], string> = {
  upper: 'barbell-outline',
  lower: 'barbell-outline',
  full: 'body-outline',
  swim: 'water-outline',
  run: 'footsteps-outline',
  walk: 'walk-outline',
  cycle: 'bicycle-outline',
  hike: 'trail-sign-outline',
  yoga: 'flower-outline',
  basketball: 'basketball-outline',
  football: 'football-outline',
  tennis: 'tennisball-outline',
  ski: 'snow-outline',
  balance: 'git-commit-outline',
  mobility: 'accessibility-outline',
  recovery: 'leaf-outline',
  flexibility: 'accessibility-outline',
  rest: 'cafe-outline',
  other: 'ellipse-outline',
};

export function saveLearnSession(topicId: string, minutes: number, title: string, notes: string, date: DateKey = todayKey()) {
  getState().put('learnSessions', { id: uid(), topicId, date, minutes: Math.round(minutes), topic: title.trim(), notes: notes.trim(), createdAt: Date.now() });
}
