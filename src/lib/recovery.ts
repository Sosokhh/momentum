import { at, toKey, tzOffset, uid } from './dates';
import { getState } from './store';
import type { DateKey, LearnColor, Recovery, RecoveryKind, UrgeLog, UrgeTrigger } from './types';

export const URGE_TRIGGERS: UrgeTrigger[] = ['stress', 'boredom', 'lonely', 'tired', 'lateNight', 'anxious', 'other'];
export const URGE_TRIGGER_CHOICES: UrgeTrigger[] = ['stress', 'boredom', 'tired', 'lateNight'];

export type IntensityLevel = 'mild' | 'medium' | 'strong';
export const INTENSITY_LEVELS: { level: IntensityLevel; value: number }[] = [
  { level: 'mild', value: 3 },
  { level: 'medium', value: 6 },
  { level: 'strong', value: 9 },
];

export function intensityLevel(value: number): IntensityLevel {
  if (value <= 3) return 'mild';
  return value <= 6 ? 'medium' : 'strong';
}

export const RECOVERY_MILESTONES = [1, 3, 7, 14, 30, 60, 90, 180, 365];

export function nextMilestone(days: number): { from: number; to: number } {
  const to = RECOVERY_MILESTONES.find((m) => m > days) ?? (Math.floor(days / 365) + 1) * 365;
  const from = [...RECOVERY_MILESTONES].reverse().find((m) => m <= days && m < to) ?? 0;
  return { from: to > 365 ? to - 365 : from, to };
}

export const RECOVERY_ICONS = ['leaf', 'shield-checkmark', 'hand-left', 'hand-right', 'eye-off', 'logo-no-smoking', 'wine', 'phone-portrait', 'game-controller', 'cash', 'ice-cream', 'cafe', 'heart', 'sunny'];

export const RECOVERY_PRESETS = [
  { key: 'smoking', icon: 'logo-no-smoking', color: 'info' },
  { key: 'skinPicking', icon: 'hand-left', color: 'training' },
  { key: 'nailBiting', icon: 'hand-right', color: 'ski' },
  { key: 'adult', icon: 'eye-off', color: 'social' },
  { key: 'alcohol', icon: 'wine', color: 'learn' },
  { key: 'socialMedia', icon: 'phone-portrait', color: 'focus' },
  { key: 'gambling', icon: 'cash', color: 'wealth' },
  { key: 'sugar', icon: 'ice-cream', color: 'accent' },
] as const satisfies readonly { key: RecoveryKind; icon: string; color: LearnColor }[];

export type SavingField = 'count' | 'minutes' | 'money' | 'unitPrice';

export const PACK_SIZE = 20;

export const KIND_SAVINGS: Record<RecoveryKind, { fields: SavingField[]; perPack?: number }> = {
  smoking: { fields: ['count', 'unitPrice'], perPack: PACK_SIZE },
  skinPicking: { fields: ['minutes'] },
  nailBiting: { fields: ['count'] },
  adult: { fields: ['minutes'] },
  alcohol: { fields: ['count', 'unitPrice'] },
  socialMedia: { fields: ['minutes'] },
  gambling: { fields: ['money'] },
  sugar: { fields: ['count'] },
};

export const GENERIC_SAVINGS: SavingField[] = ['money', 'minutes', 'count'];

export function savingFields(kind: RecoveryKind | undefined): SavingField[] {
  return kind ? KIND_SAVINGS[kind].fields : GENERIC_SAVINGS;
}

export function kindFromName(name: string, presetNames: Record<RecoveryKind, string>[]): RecoveryKind | undefined {
  const clean = name.replace(/\(.*?\)/g, '').trim().toLowerCase();
  for (const names of presetNames) {
    const hit = (Object.keys(names) as RecoveryKind[]).find((k) => names[k].toLowerCase() === clean);
    if (hit) return hit;
  }
  return undefined;
}

export const URGE_WAVE_MIN = 15;

export type DayPartBucket = 'night' | 'morning' | 'afternoon' | 'evening';
export const DAY_BUCKETS: DayPartBucket[] = ['morning', 'afternoon', 'evening', 'night'];

const DAY_MS = 86400000;

export function blankRecovery(order: number): Recovery {
  return { id: uid(), name: '', icon: 'leaf', color: 'accent', startedAt: Date.now(), reasons: [], alternatives: [], order, createdAt: Date.now() };
}

export function startFrom(date: DateKey, now = Date.now()): number {
  return date === toKey(new Date(now)) ? now : at(date, '00:00').getTime();
}

export function sortedRecoveries(items: Record<string, Recovery>): Recovery[] {
  return Object.values(items).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function logsFor(logs: Record<string, UrgeLog>, recoveryId: string): UrgeLog[] {
  return Object.values(logs)
    .filter((l) => l.recoveryId === recoveryId)
    .sort((a, b) => b.at - a.at);
}

function relapseTimes(rec: Recovery, logs: UrgeLog[]): number[] {
  return logs
    .filter((l) => l.relapse && l.at >= rec.startedAt)
    .map((l) => l.at)
    .sort((a, b) => a - b);
}

export function streakStart(rec: Recovery, logs: UrgeLog[]): number {
  const relapses = relapseTimes(rec, logs);
  return relapses.length ? relapses[relapses.length - 1] : rec.startedAt;
}

export function splitDuration(ms: number): { days: number; hours: number } {
  const safe = Math.max(0, ms);
  return { days: Math.floor(safe / DAY_MS), hours: Math.floor((safe % DAY_MS) / 3600000) };
}

export function bestStreakMs(rec: Recovery, logs: UrgeLog[], now = Date.now()): number {
  const marks = [rec.startedAt, ...relapseTimes(rec, logs), now];
  let best = 0;
  for (let i = 1; i < marks.length; i++) best = Math.max(best, marks[i] - marks[i - 1]);
  return best;
}

export function resistedCount(logs: UrgeLog[]): number {
  return logs.filter((l) => !l.relapse).length;
}

export function triggerCounts(logs: UrgeLog[]): { trigger: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of logs) for (const tr of l.triggers) counts.set(tr, (counts.get(tr) ?? 0) + 1);
  return [...counts.entries()].map(([trigger, count]) => ({ trigger, count })).sort((a, b) => b.count - a.count);
}

export function bucketOf(timestamp: number): DayPartBucket {
  const h = new Date(timestamp).getHours();
  if (h < 6) return 'night';
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

export function bucketCounts(logs: UrgeLog[]): Record<DayPartBucket, number> {
  const out: Record<DayPartBucket, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const l of logs) out[bucketOf(l.at)] += 1;
  return out;
}

export function cleanDays(rec: Recovery, logs: UrgeLog[], now = Date.now()): number {
  const slipDays = new Set(logs.filter((l) => l.relapse && l.at >= rec.startedAt).map((l) => l.date)).size;
  return Math.max(0, Math.floor((now - rec.startedAt) / DAY_MS) - slipDays);
}

export function savings(rec: Recovery, logs: UrgeLog[], now = Date.now()): { money: number; minutes: number; count: number } {
  const days = cleanDays(rec, logs, now);
  const per = rec.perDay ?? {};
  const perDayMoney = (per.money ?? 0) + (per.count ?? 0) * (per.unitPrice ?? 0);
  return { money: days * perDayMoney, minutes: days * (per.minutes ?? 0), count: days * (per.count ?? 0) };
}

export function peakBucket(logs: UrgeLog[]): DayPartBucket | null {
  if (logs.length === 0) return null;
  const counts = bucketCounts(logs);
  return DAY_BUCKETS.reduce((best, b) => (counts[b] > counts[best] ? b : best), DAY_BUCKETS[0]);
}

export function logUrge(rec: Recovery, entry: { relapse: boolean; intensity: number; triggers: string[]; note: string; at?: number }): UrgeLog {
  const when = entry.at ?? Date.now();
  const log: UrgeLog = {
    id: uid(),
    recoveryId: rec.id,
    at: when,
    date: toKey(new Date(when)),
    tz: tzOffset(when),
    relapse: entry.relapse,
    intensity: entry.intensity,
    triggers: entry.triggers,
    note: entry.note.trim(),
    createdAt: Date.now(),
  };
  getState().put('urgeLogs', log);
  return log;
}

export function isBuiltInTrigger(trigger: string): trigger is UrgeTrigger {
  return (URGE_TRIGGERS as string[]).includes(trigger);
}

export function addCustomTrigger(rec: Recovery, name: string): string | null {
  const text = name.trim();
  if (!text) return null;
  const list = rec.customTriggers ?? [];
  const existing = list.find((x) => x.toLowerCase() === text.toLowerCase());
  if (existing) return existing;
  getState().put('recoveries', { ...rec, customTriggers: [...list, text] });
  return text;
}

export function deleteRecovery(id: string) {
  const s = getState();
  s.remove('urgeLogs', ...Object.values(s.urgeLogs).filter((l) => l.recoveryId === id).map((l) => l.id));
  s.remove('recoveries', id);
}
