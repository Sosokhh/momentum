import { addDays, startOfMonth, startOfWeek } from './dates';
import type { DateKey, FocusSession } from './types';

export interface PeriodTotals {
  minutes: number;
  completed: number;
  abandoned: number;
}

export function totals(sessions: FocusSession[], from: DateKey, to: DateKey): PeriodTotals {
  const out = { minutes: 0, completed: 0, abandoned: 0 };
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue;
    out.minutes += s.minutes;
    if (s.completed) out.completed++;
    else out.abandoned++;
  }
  return out;
}

export function periodTotals(sessions: FocusSession[], today: DateKey) {
  return {
    today: totals(sessions, today, today),
    week: totals(sessions, startOfWeek(today), today),
    month: totals(sessions, startOfMonth(today), today),
    all: totals(sessions, '0000-00-00', '9999-99-99'),
  };
}

export function minutesByDay(sessions: FocusSession[]): Record<DateKey, number> {
  const out: Record<DateKey, number> = {};
  for (const s of sessions) out[s.date] = (out[s.date] ?? 0) + s.minutes;
  return out;
}

export function minutesByHour(sessions: FocusSession[]): number[] {
  const out = Array.from({ length: 24 }, () => 0);
  for (const s of sessions) {
    const start = new Date(s.startedAt);
    let hour = start.getHours();
    let left = s.minutes;
    let minuteInHour = start.getMinutes();
    while (left > 0) {
      const chunk = Math.min(left, 60 - minuteInHour);
      out[hour] += chunk;
      left -= chunk;
      minuteInHour = 0;
      hour = (hour + 1) % 24;
    }
  }
  return out;
}

export function bestHours(sessions: FocusSession[], count = 3): number[] {
  return minutesByHour(sessions)
    .map((minutes, hour) => ({ hour, minutes }))
    .filter((h) => h.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || a.hour - b.hour)
    .slice(0, count)
    .map((h) => h.hour);
}

export function goalStreak(sessions: FocusSession[], goalMin: number, today: DateKey): { current: number; best: number } {
  const byDay = minutesByDay(sessions);
  const met = (d: DateKey) => (byDay[d] ?? 0) >= goalMin;
  let current = 0;
  let cursor = met(today) ? today : addDays(today, -1);
  while (met(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  const days = Object.keys(byDay).sort();
  if (days.length) {
    for (let d = days[0]; d <= today; d = addDays(d, 1)) {
      run = met(d) ? run + 1 : 0;
      best = Math.max(best, run);
    }
  }
  return { current, best: Math.max(best, current) };
}

export const HOUR_MILESTONES = [1, 5, 10, 25, 50, 100, 250, 500, 1000];
export const SESSION_MILESTONES = [1, 10, 25, 50, 100, 250, 500, 1000];

export function milestones(sessions: FocusSession[]) {
  const minutes = sessions.reduce((a, s) => a + s.minutes, 0);
  const completed = sessions.filter((s) => s.completed).length;
  const hours = minutes / 60;
  return {
    hours,
    completed,
    hoursReached: HOUR_MILESTONES.filter((m) => hours >= m),
    nextHours: HOUR_MILESTONES.find((m) => hours < m) ?? null,
    sessionsReached: SESSION_MILESTONES.filter((m) => completed >= m),
    nextSessions: SESSION_MILESTONES.find((m) => completed < m) ?? null,
  };
}

export function byTask(sessions: FocusSession[]): { key: string; title: string; minutes: number; sessions: number }[] {
  const map = new Map<string, { key: string; title: string; minutes: number; sessions: number }>();
  for (const s of sessions) {
    const title = s.task.trim();
    if (!title && !s.taskId) continue;
    const key = s.taskId ?? title.toLowerCase();
    const row = map.get(key) ?? { key, title: title || '—', minutes: 0, sessions: 0 };
    row.minutes += s.minutes;
    row.sessions++;
    if (title) row.title = title;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes);
}
