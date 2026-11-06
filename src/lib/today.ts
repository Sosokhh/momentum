import { useEffect, useState } from 'react';

import { addDays, timeToMinutes, todayKey } from './dates';
import { activitiesForDate, activityLogId, habitLogId, isDailyHabit, isHabitDone } from './domain';
import { dosesForDate, isAnyTime, type DoseItem } from './meds';
import type { AppState } from './store';
import type { Activity, ActivityLog, DateKey, Habit, HabitLog } from './types';

export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export interface ActivityItem {
  activity: Activity;
  log: ActivityLog | null;
}

export interface HabitItem {
  habit: Habit;
  log: HabitLog | undefined;
  done: boolean;
}

export interface DayPlan {
  date: DateKey;
  doses: DoseItem[];
  activities: ActivityItem[];
  habits: HabitItem[];
}

export type PlanSource = Pick<AppState, 'meds' | 'doseLogs' | 'activities' | 'activityLogs' | 'habits' | 'habitLogs'>;

export function dayPlan(s: PlanSource, date: DateKey, now = Date.now()): DayPlan {
  return {
    date,
    doses: dosesForDate(s.meds, s.doseLogs, date, now),
    activities: activitiesForDate(s.activities, date).map((activity) => ({ activity, log: s.activityLogs[activityLogId(activity.id, date)] ?? null })),
    habits: Object.values(s.habits)
      .filter((h) => !h.archived && isDailyHabit(h))
      .sort((a, b) => a.order - b.order)
      .map((habit) => {
        const log = s.habitLogs[habitLogId(habit.id, date)];
        return { habit, log, done: isHabitDone(habit, log) };
      }),
  };
}

export function filterPlan(plan: DayPlan, tools: readonly string[]): DayPlan {
  return {
    ...plan,
    doses: tools.includes('meds') ? plan.doses : [],
    activities: tools.includes('training') ? plan.activities : [],
  };
}

export function goalReached(comp: { done: number; total: number; ratio: number }, goalPct: number): boolean {
  if (comp.total === 0) return false;
  return goalPct <= 0 ? comp.done > 0 : comp.ratio >= goalPct / 100;
}

export function completion(plan: DayPlan): { done: number; total: number; ratio: number } {
  let done = 0;
  let total = 0;
  for (const d of plan.doses) {
    if (d.state === 'skipped') continue;
    total++;
    if (d.state === 'taken') done++;
  }
  for (const a of plan.activities) {
    if (a.log?.status === 'skipped' || a.log?.status === 'postponed') continue;
    if (a.activity.optional && a.log?.status !== 'done') continue;
    total++;
    if (a.log?.status === 'done') done++;
  }
  for (const h of plan.habits) {
    total++;
    if (h.done) done++;
  }
  return { done, total, ratio: total === 0 ? 0 : done / total };
}

export type NextAction =
  | { type: 'dose'; item: DoseItem }
  | { type: 'activity'; item: ActivityItem }
  | { type: 'habit'; item: HabitItem }
  | null;

export function nextAction(plan: DayPlan, now = Date.now()): NextAction {
  const due = plan.doses.find((d) => d.state === 'due' && !isAnyTime(d.time, d.until));
  if (due) return { type: 'dose', item: due };
  const nowDate = new Date(now);
  const nowM = nowDate.getHours() * 60 + nowDate.getMinutes();
  const timed: { at: number; action: NextAction }[] = [];
  for (const d of plan.doses) if (d.state === 'upcoming' || d.state === 'snoozed') timed.push({ at: timeToMinutes(d.time), action: { type: 'dose', item: d } });
  for (const a of plan.activities) {
    if (a.log || !a.activity.time) continue;
    const m = timeToMinutes(a.activity.time);
    if (m + a.activity.duration >= nowM) timed.push({ at: m, action: { type: 'activity', item: a } });
  }
  timed.sort((x, y) => x.at - y.at);
  if (timed[0] && timed[0].at - nowM <= 90) return timed[0].action;
  const pendingActivity = plan.activities.find((a) => !a.log && !a.activity.time && !a.activity.optional);
  if (pendingActivity) return { type: 'activity', item: pendingActivity };
  const anyTime = plan.doses.find((d) => d.state === 'due');
  if (anyTime) return { type: 'dose', item: anyTime };
  if (timed[0]) return timed[0].action;
  const habit = plan.habits.find((h) => !h.done);
  if (habit) return { type: 'habit', item: habit };
  return null;
}

export function lastNDays(n: number, end = todayKey()): DateKey[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
}
