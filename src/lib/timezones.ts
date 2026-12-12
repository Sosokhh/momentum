import type { DoseLog, FocusSession, Reminder, UrgeLog } from './types';

const HOME_TZ = 240;
const AWAY_TZ = 120;
const ARRIVED_AT = Date.UTC(2026, 10, 25, 22, 0);

export function legacyTz(ms: number): number {
  return ms >= ARRIVED_AT ? AWAY_TZ : HOME_TZ;
}

function stamp<T extends { tz?: number }>(items: Record<string, T>, when: (item: T) => number): T[] {
  return Object.values(items)
    .filter((item) => item.tz === undefined)
    .map((item) => ({ ...item, tz: legacyTz(when(item)) }));
}

export interface StampedRecords {
  doseLogs: DoseLog[];
  urgeLogs: UrgeLog[];
  focusSessions: FocusSession[];
  reminders: Reminder[];
}

export function stampLegacyTimeZones(collections: { doseLogs: Record<string, DoseLog>; urgeLogs: Record<string, UrgeLog>; focusSessions: Record<string, FocusSession>; reminders: Record<string, Reminder> }): StampedRecords {
  return {
    doseLogs: stamp(collections.doseLogs, (l) => l.takenAt ?? l.recordedAt),
    urgeLogs: stamp(collections.urgeLogs, (l) => l.at),
    focusSessions: stamp(collections.focusSessions, (s) => s.startedAt),
    reminders: stamp(collections.reminders, (r) => r.remindAt ?? r.createdAt),
  };
}
