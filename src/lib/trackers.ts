import { addDays, todayKey, uid } from './dates';
import { getState } from './store';
import type { DateKey, Tracker, TrackerLog } from './types';

export const TRACKER_ICONS = [
  'water', 'cafe', 'beer', 'wine', 'nutrition', 'restaurant', 'fast-food', 'ice-cream',
  'walk', 'footsteps', 'bicycle', 'barbell', 'fitness', 'basketball', 'football', 'body',
  'bed', 'moon', 'sunny', 'heart', 'pulse', 'medkit', 'bandage', 'scale',
  'book', 'library', 'school', 'pencil', 'language', 'code-slash', 'bulb', 'journal',
  'happy', 'sad', 'leaf', 'flower', 'paw', 'ban', 'phone-portrait', 'game-controller',
  'cash', 'wallet', 'time', 'alarm', 'flame', 'trophy', 'star', 'musical-notes',
];

export function trackerLogId(trackerId: string, date: DateKey) {
  return `${trackerId}|${date}`;
}

export function blankTracker(order: number): Tracker {
  return { id: uid(), name: '', icon: 'water', color: 'info', unit: '', goal: null, step: 1, order, archived: false, createdAt: Date.now() };
}

export function sortedTrackers(trackers: Record<string, Tracker>): Tracker[] {
  return Object.values(trackers)
    .filter((t) => !t.archived)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function valueOn(logs: Record<string, TrackerLog>, trackerId: string, date: DateKey): number {
  return logs[trackerLogId(trackerId, date)]?.value ?? 0;
}

export function setTrackerValue(trackerId: string, date: DateKey, value: number) {
  const id = trackerLogId(trackerId, date);
  const next = Math.max(0, Math.round(value * 100) / 100);
  if (next === 0) getState().remove('trackerLogs', id);
  else getState().put('trackerLogs', { id, trackerId, date, value: next });
}

export function changeTracker(tracker: Tracker, delta: number, date: DateKey = todayKey()) {
  setTrackerValue(tracker.id, date, valueOn(getState().trackerLogs, tracker.id, date) + delta);
}

export function lastDays(logs: Record<string, TrackerLog>, trackerId: string, today: DateKey, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    return { date, value: valueOn(logs, trackerId, date) };
  });
}

export function deleteTracker(trackerId: string) {
  const s = getState();
  s.remove('trackerLogs', ...Object.values(s.trackerLogs).filter((l) => l.trackerId === trackerId).map((l) => l.id));
  s.remove('trackers', trackerId);
}

export function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
