import { addDays, diffDays, startOfWeek } from './dates';
import type { Activity, ActivityLog, Language, Preparation, Settings, SkiEntry, SkiGoal } from './types';

export const LEGACY_PREP_ID = 'prep-ski';
const LEGACY_PREP_NAME: Record<Language, string> = { en: 'Ski season', ka: 'თხილამურის სეზონი' };

export function migrateToPreps(goals: Record<string, SkiGoal>, preps: Record<string, Preparation>, settings: Settings): { preps: Preparation[]; goals: SkiGoal[] } | null {
  const loose = Object.values(goals).filter((g) => !g.prepId);
  const needsPrep = !preps[LEGACY_PREP_ID] && (loose.length > 0 || (!settings.prepsMigrated && !!settings.skiSeasonDate));
  if (!needsPrep && loose.length === 0) return null;
  return {
    preps: needsPrep ? [{ id: LEGACY_PREP_ID, name: LEGACY_PREP_NAME[settings.language], date: settings.skiSeasonDate, createdAt: Date.now() }] : [],
    goals: loose.map((g) => ({ ...g, prepId: LEGACY_PREP_ID })),
  };
}

export function daysUntil(prep: Preparation, today: string): number | null {
  return prep.date ? diffDays(today, prep.date) : null;
}

export function sortPreps(preps: Preparation[], today: string): Preparation[] {
  const rank = (p: Preparation) => (!p.date ? 1 : p.date >= today ? 0 : 2);
  return [...preps].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.createdAt - b.createdAt);
}

export function prepSessions(activities: Record<string, Activity>, logs: Record<string, ActivityLog>, prepId: string, today: string): { week: number; total: number; linked: number } {
  const from = startOfWeek(today);
  const to = addDays(from, 6);
  let week = 0;
  let total = 0;
  for (const log of Object.values(logs)) {
    if (log.status !== 'done' || activities[log.activityId]?.prepId !== prepId) continue;
    total++;
    if (log.date >= from && log.date <= to) week++;
  }
  return { week, total, linked: Object.values(activities).filter((a) => a.prepId === prepId && !a.archived).length };
}

export function prepEntryIds(entries: Record<string, SkiEntry>, goalIds: string[]): string[] {
  return Object.values(entries)
    .filter((e) => goalIds.includes(e.goalId))
    .map((e) => e.id);
}
