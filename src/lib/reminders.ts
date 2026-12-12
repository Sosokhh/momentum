import { addDays, asRecorded, at, toKey, tzOffset, uid } from './dates';
import { getState } from './store';
import type { Reminder, TimeHM } from './types';

export type ReminderWhen = 'none' | 'keep' | 'tonight' | 'tomorrowMorning' | 'custom';

export const TONIGHT: TimeHM = '21:00';
export const MORNING: TimeHM = '09:00';

export function whenOptions(now: number, existing: number | null): ReminderWhen[] {
  const tonightOpen = at(toKey(new Date(now)), TONIGHT).getTime() > now;
  return [existing ? 'keep' : null, 'none', tonightOpen ? 'tonight' : null, 'tomorrowMorning', 'custom'].filter((x): x is ReminderWhen => x !== null);
}

function nextAt(time: TimeHM, now: number): number {
  const today = toKey(new Date(now));
  const sameDay = at(today, time).getTime();
  return sameDay > now ? sameDay : at(addDays(today, 1), time).getTime();
}

export function remindTime(when: ReminderWhen, now: number, custom: TimeHM, existing: number | null): number | null {
  if (when === 'keep') return existing;
  if (when === 'tonight') return at(toKey(new Date(now)), TONIGHT).getTime();
  if (when === 'tomorrowMorning') return at(addDays(toKey(new Date(now)), 1), MORNING).getTime();
  if (when === 'custom') return nextAt(custom, now);
  return null;
}

function order(a: Reminder, b: Reminder): number {
  const left = remindLocal(a);
  const right = remindLocal(b);
  if (left !== null && right !== null) return left - right;
  if (left !== null) return -1;
  if (right !== null) return 1;
  return a.createdAt - b.createdAt;
}

export function remindLocal(r: Reminder): number | null {
  return r.remindAt === null ? null : asRecorded(r.remindAt, r.tz);
}

export function activeReminders(items: Record<string, Reminder>): Reminder[] {
  return Object.values(items)
    .filter((r) => r.doneAt === null)
    .sort(order);
}

function doneOn(r: Reminder, day: string): boolean {
  return r.doneAt !== null && toKey(new Date(r.doneAt)) === day;
}

export function homeReminders(items: Record<string, Reminder>, now: number): Reminder[] {
  const today = toKey(new Date(now));
  return Object.values(items)
    .filter((r) => r.doneAt === null || doneOn(r, today))
    .sort(order);
}

export function pinnedReminders(items: Record<string, Reminder>): Reminder[] {
  return activeReminders(items).filter((r) => r.pinned === true);
}

export function toggleReminder(id: string, now = Date.now()) {
  const item = getState().reminders[id];
  if (item) getState().put('reminders', { ...item, doneAt: item.doneAt === null ? now : null });
}

export function blankReminder(): Reminder {
  return { id: uid(), text: '', remindAt: null, doneAt: null, createdAt: Date.now() };
}

export function saveReminder(item: Reminder, text: string, remindAt: number | null, pinned = false): Reminder | null {
  const clean = text.trim();
  if (!clean) return null;
  const kept = remindAt !== null && remindAt === item.remindAt;
  const next = { ...item, text: clean, remindAt, pinned, tz: kept ? (item.tz ?? tzOffset(remindAt)) : tzOffset(remindAt ?? Date.now()) };
  getState().put('reminders', next);
  return next;
}

export function completeReminder(id: string, now = Date.now()) {
  const item = getState().reminders[id];
  if (item && item.doneAt === null) getState().put('reminders', { ...item, doneAt: now });
}

export function deleteReminder(id: string) {
  getState().remove('reminders', id);
}
