import { addDays, asRecorded, at, diffDays, isTime, timeOf, timeToMinutes, todayKey, toKey, tzOffset, weekdayOf } from './dates';
import { localizeMedUnit } from './seed';
import { getState } from './store';
import type { DateKey, DoseLog, DoseStatus, Language, Med, MedSchedule, TimeHM } from './types';

export type DoseState = 'taken' | 'skipped' | 'snoozed' | 'upcoming' | 'due' | 'unrecorded';

export interface DoseItem {
  med: Med;
  date: DateKey;
  time: TimeHM;
  until: TimeHM | null;
  log: DoseLog | null;
  state: DoseState;
}

export const DUE_WINDOW_MIN = 120;

export function doseId(medId: string, date: DateKey, time: TimeHM) {
  return `${medId}|${date}|${time}`;
}

export function isSupplement(med: Med) {
  return med.kind === 'vitamin' || med.kind === 'supplement';
}

export function scheduleOn(med: Med, date: DateKey): MedSchedule | null {
  let found: MedSchedule | null = null;
  for (const version of med.schedules) {
    if (version.from <= date && (!found || version.from >= found.from)) found = version;
  }
  return found;
}

function occursOn(version: MedSchedule, med: Med, date: DateKey): boolean {
  if (version.frequency === 'daily') return true;
  if (version.frequency === 'weekdays') return version.weekdays.includes(weekdayOf(date));
  const anchor = med.startDate || version.from;
  const n = Math.max(1, Math.round(version.intervalDays));
  const diff = diffDays(anchor, date);
  return diff >= 0 && diff % n === 0;
}

export function expectedTimes(med: Med, date: DateKey): TimeHM[] {
  if (!med.confirmed) return [];
  if (med.startDate && date < med.startDate) return [];
  if (med.endDate && date > med.endDate) return [];
  const version = scheduleOn(med, date);
  if (!version || version.off || !occursOn(version, med, date)) return [];
  const times = [...version.times].sort();
  if (date === version.from && version.fromTime) {
    return times.filter((t) => (version.windowEnds?.[t] ?? t) >= version.fromTime);
  }
  return times;
}

export function windowEndOn(med: Med, date: DateKey, time: TimeHM): TimeHM | null {
  return scheduleOn(med, date)?.windowEnds?.[time] ?? null;
}

export const DAY_PARTS = {
  morning: { start: '08:00', end: '12:00' },
  afternoon: { start: '12:00', end: '17:00' },
  evening: { start: '17:00', end: '22:00' },
  night: { start: '22:00', end: '23:59' },
} as const;

export type DayPart = keyof typeof DAY_PARTS;
export const DAY_PART_IDS = Object.keys(DAY_PARTS) as DayPart[];
export type SlotNames = Record<DayPart | 'anyTime' | 'or', string>;

export const ANY_TIME = { start: '00:00', end: '23:59' } as const;
export const ANY_TIME_REMINDER: TimeHM = '20:00';

export function isAnyTime(time: TimeHM, until?: TimeHM | null): boolean {
  return time === ANY_TIME.start && until === ANY_TIME.end;
}

export function isAnyTimeMed(med: Med): boolean {
  return med.times.length === 1 && isAnyTime(med.times[0], med.windowEnds?.[med.times[0]]);
}

export function dayPartOf(time: TimeHM, until?: TimeHM | null): DayPart | null {
  return DAY_PART_IDS.find((id) => DAY_PARTS[id].start === time && DAY_PARTS[id].end === until) ?? null;
}

export function partSpanOf(time: TimeHM, until?: TimeHM | null): { from: number; to: number } | null {
  const from = DAY_PART_IDS.findIndex((id) => DAY_PARTS[id].start === time);
  const to = DAY_PART_IDS.findIndex((id) => DAY_PARTS[id].end === until);
  return from >= 0 && to > from ? { from, to } : null;
}

export function spanWindow(from: number, to: number): { time: TimeHM; until: TimeHM } {
  return { time: DAY_PARTS[DAY_PART_IDS[from]].start, until: DAY_PARTS[DAY_PART_IDS[to]].end };
}

export function doseLabel(dose: string, unit: string, language: Language): string {
  return dose.trim() ? `${dose.trim()} ${localizeMedUnit(unit, language)}`.trim() : '';
}

export function slotLabel(time: TimeHM, until?: TimeHM | null, partNames?: SlotNames): string {
  if (partNames && isAnyTime(time, until)) return partNames.anyTime;
  const part = partNames ? dayPartOf(time, until) : null;
  if (part && partNames) return partNames[part];
  const span = partNames ? partSpanOf(time, until) : null;
  if (span && partNames) {
    const first = partNames[DAY_PART_IDS[span.from]];
    const last = partNames[DAY_PART_IDS[span.to]];
    return span.to - span.from === 1 ? `${first} ${partNames.or} ${last}` : `${first}–${last}`;
  }
  return until ? `${time}–${until}` : time;
}

export function medSchedulesText(med: Med, partNames?: SlotNames): string {
  return med.times.map((time) => slotLabel(time, med.windowEnds?.[time], partNames)).join(', ');
}

export function doseState(log: DoseLog | null, date: DateKey, time: TimeHM, now = Date.now(), until: TimeHM | null = null): DoseState {
  if (log?.status === 'taken') return 'taken';
  if (log?.status === 'skipped') return 'skipped';
  const nowDate = new Date(now);
  const today = toKey(nowDate);
  const diff = nowDate.getHours() * 60 + nowDate.getMinutes() - timeToMinutes(time);
  const notStarted = date > today || (date === today && diff < 0);
  if (log?.status === 'snoozed') {
    if (log.snoozeUntil && log.snoozeUntil > now) return 'snoozed';
    return notStarted ? 'upcoming' : 'due';
  }
  if (notStarted) return 'upcoming';
  if (date < today) return 'unrecorded';
  const dueFor = until ? timeToMinutes(until) - timeToMinutes(time) : DUE_WINDOW_MIN;
  return diff <= dueFor ? 'due' : 'unrecorded';
}

export function dosesForDate(meds: Record<string, Med>, logs: Record<string, DoseLog>, date: DateKey, now = Date.now()): DoseItem[] {
  const items: DoseItem[] = [];
  const seen = new Set<string>();
  for (const med of Object.values(meds)) {
    for (const time of expectedTimes(med, date)) {
      const id = doseId(med.id, date, time);
      seen.add(id);
      const log = logs[id] ?? null;
      const until = windowEndOn(med, date, time);
      items.push({ med, date, time, until, log, state: doseState(log, date, time, now, until) });
    }
  }
  for (const log of Object.values(logs)) {
    if (log.date !== date || seen.has(log.id)) continue;
    const med = meds[log.medId];
    if (!med) continue;
    items.push({ med, date, time: log.time, until: null, log, state: doseState(log, date, log.time, now) });
  }
  return items.sort((a, b) => a.time.localeCompare(b.time) || a.med.order - b.med.order);
}

export function recordDose(med: Med, date: DateKey, time: TimeHM, status: DoseStatus, opts: { takenAt?: number; snoozeUntil?: number; skipReason?: string } = {}) {
  const log: DoseLog = {
    id: doseId(med.id, date, time),
    medId: med.id,
    date,
    time,
    status,
    takenAt: status === 'taken' ? (opts.takenAt ?? Date.now()) : null,
    snoozeUntil: status === 'snoozed' ? (opts.snoozeUntil ?? null) : null,
    medName: med.name,
    dose: med.dose,
    unit: med.unit,
    recordedAt: Date.now(),
    tz: tzOffset(opts.takenAt ?? Date.now()),
    ...(status === 'skipped' && opts.skipReason?.trim() ? { skipReason: opts.skipReason.trim() } : {}),
  };
  getState().put('doseLogs', log);
  return log;
}

export const TIMING_TOLERANCE_MIN = 30;

export type DoseTiming = { kind: 'early' | 'onTime' | 'late'; minutes: number };

export function doseTiming(date: DateKey, time: TimeHM, until: TimeHM | null, takenAt: number, toleranceMin = TIMING_TOLERANCE_MIN): DoseTiming {
  const start = at(date, time).getTime();
  const end = until ? at(date, until).getTime() : start;
  const tolerance = toleranceMin * 60000;
  if (takenAt < start - tolerance) return { kind: 'early', minutes: Math.round((start - takenAt) / 60000) };
  if (takenAt > end + tolerance) return { kind: 'late', minutes: Math.round((takenAt - end) / 60000) };
  return { kind: 'onTime', minutes: 0 };
}

export function rememberSkipReason(reason: string) {
  const text = reason.trim();
  if (!text) return;
  const { skipReasons } = getState().settings;
  getState().updateSettings({ skipReasons: [text, ...skipReasons.filter((r) => r.toLowerCase() !== text.toLowerCase())].slice(0, 8) });
}

export function forgetSkipReason(reason: string) {
  getState().updateSettings({ skipReasons: getState().settings.skipReasons.filter((r) => r !== reason) });
}

export function clearDose(med: Med, date: DateKey, time: TimeHM) {
  getState().remove('doseLogs', doseId(med.id, date, time));
}

export function windowsValid(med: Med): boolean {
  return med.times.every((time) => {
    const end = med.windowEnds?.[time];
    return !end || (isTime(end) && end > time);
  });
}

export function canActivate(med: Med): boolean {
  const timesOk = med.times.length > 0 && med.times.every(isTime) && windowsValid(med);
  const freqOk =
    med.frequency === 'daily' ||
    (med.frequency === 'weekdays' && med.weekdays.length > 0) ||
    (med.frequency === 'interval' && med.intervalDays >= 1);
  return timesOk && freqOk && med.name.trim().length > 0;
}

function versionFromMed(med: Med, off: boolean): MedSchedule {
  return {
    from: todayKey(),
    fromTime: timeOf(new Date()),
    off,
    times: [...med.times].sort(),
    windowEnds: med.windowEnds,
    frequency: med.frequency,
    weekdays: [...med.weekdays].sort(),
    intervalDays: med.intervalDays,
  };
}

function pushVersion(med: Med, version: MedSchedule): MedSchedule[] {
  const kept = med.schedules.filter((v) => v.from < version.from);
  const sameDay = med.schedules.find((v) => v.from === version.from);
  if (sameDay && !sameDay.off && !version.off) version.fromTime = sameDay.fromTime;
  return [...kept, version];
}

function sameSchedule(a: MedSchedule | null, med: Med): boolean {
  if (!a) return false;
  return (
    a.frequency === med.frequency &&
    a.intervalDays === med.intervalDays &&
    [...a.times].sort().join() === [...med.times].sort().join() &&
    med.times.every((time) => a.windowEnds?.[time] === med.windowEnds?.[time]) &&
    [...a.weekdays].sort().join() === [...med.weekdays].sort().join()
  );
}

export function activate(med: Med): Med {
  return {
    ...med,
    confirmed: true,
    status: 'active',
    startDate: med.startDate || todayKey(),
    schedules: pushVersion(med, versionFromMed(med, false)),
  };
}

export function applyEdit(med: Med): Med {
  if (med.status !== 'active' || !med.confirmed) return med;
  const current = scheduleOn(med, todayKey());
  if (current && !current.off && sameSchedule(current, med)) return med;
  return { ...med, schedules: pushVersion(med, versionFromMed(med, false)) };
}

export function pause(med: Med): Med {
  return { ...med, status: 'paused', schedules: pushVersion(med, versionFromMed(med, true)) };
}

export function resume(med: Med): Med {
  return { ...med, status: 'active', schedules: pushVersion(med, versionFromMed(med, false)) };
}

export function discontinue(med: Med): Med {
  return {
    ...med,
    status: 'discontinued',
    remindersEnabled: false,
    endDate: med.endDate && med.endDate < todayKey() ? med.endDate : todayKey(),
    schedules: pushVersion(med, versionFromMed(med, true)),
  };
}

export function remindable(med: Med): boolean {
  return med.confirmed && med.status === 'active' && med.remindersEnabled && canActivate(med) && (!med.endDate || med.endDate >= todayKey());
}

export interface Adherence {
  scheduled: number;
  taken: number;
  skipped: number;
  unrecorded: number;
}

export function adherence(meds: Record<string, Med>, logs: Record<string, DoseLog>, from: DateKey, to: DateKey, medId?: string): Adherence {
  const result: Adherence = { scheduled: 0, taken: 0, skipped: 0, unrecorded: 0 };
  const today = todayKey();
  for (let d = from; d <= to && d <= today; d = addDays(d, 1)) {
    for (const item of dosesForDate(meds, logs, d)) {
      if (medId && item.med.id !== medId) continue;
      if (item.state === 'upcoming') continue;
      result.scheduled++;
      if (item.state === 'taken') result.taken++;
      else if (item.state === 'skipped') result.skipped++;
      else if (item.state === 'unrecorded') result.unrecorded++;
    }
  }
  return result;
}

const LEVO = /levothyrox|euthyrox|ლევოთ|eutirox|l-?thyrox/i;
const IRON = /\biron\b|რკინ|ferr|ферр|sorbifer|tardyferon|maltofer/i;
const CALCIUM = /calcium|კალციუმ/i;

export function guidanceFor(med: Med): ('levo' | 'iron' | 'calcium')[] {
  const text = `${med.name} ${med.product}`;
  const out: ('levo' | 'iron' | 'calcium')[] = [];
  if (LEVO.test(text)) out.push('levo');
  if (IRON.test(text)) out.push('iron');
  if (CALCIUM.test(text)) out.push('calcium');
  return out;
}

export function separationWarnings(meds: Med[]): { a: string; b: string }[] {
  const active = meds.filter((m) => m.status !== 'discontinued' && m.times.length > 0);
  const levos = active.filter((m) => guidanceFor(m).includes('levo'));
  const irons = active.filter((m) => guidanceFor(m).includes('iron') || guidanceFor(m).includes('calcium'));
  const out: { a: string; b: string }[] = [];
  for (const l of levos) {
    for (const i of irons) {
      const close = l.times.some((lt) =>
        i.times.some((it) => {
          const d = Math.abs(timeToMinutes(lt) - timeToMinutes(it));
          return Math.min(d, 1440 - d) < 240;
        }),
      );
      if (close) out.push({ a: l.name, b: i.name });
    }
  }
  return out;
}

export function takenLocal(log: DoseLog | null | undefined): number | null {
  return log?.takenAt ? asRecorded(log.takenAt, log.tz) : null;
}

export function takenTimeLabel(log: DoseLog | null): string | null {
  const taken = takenLocal(log);
  return taken === null ? null : timeOf(taken);
}

export function dueDate(item: DoseItem) {
  return at(item.date, item.time);
}
