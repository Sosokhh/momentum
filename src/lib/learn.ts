import { addDays, startOfWeek, todayKey, uid } from './dates';
import type { Palette } from './theme';
import type { DateKey, LearnColor, LearnSession, LearnTopic } from './types';

export const LEARN_COLORS: LearnColor[] = ['learn', 'info', 'ski', 'accent', 'focus', 'wealth', 'training', 'social'];

export const LEARN_ICONS = ['book', 'language', 'code-slash', 'trending-up', 'musical-notes', 'calculator', 'color-palette', 'flask', 'globe', 'school', 'brush', 'mic', 'camera', 'barbell', 'leaf', 'chatbubbles'];

export const LEARN_PRESETS = [
  { key: 'language', icon: 'language', color: 'info' },
  { key: 'coding', icon: 'code-slash', color: 'learn' },
  { key: 'reading', icon: 'book', color: 'focus' },
  { key: 'music', icon: 'musical-notes', color: 'social' },
  { key: 'math', icon: 'calculator', color: 'accent' },
  { key: 'design', icon: 'color-palette', color: 'training' },
  { key: 'science', icon: 'flask', color: 'ski' },
] as const satisfies readonly { key: string; icon: string; color: LearnColor }[];

export function topicColors(c: Palette, color: LearnColor) {
  return { fg: c[color], soft: c[`${color}Soft`] };
}

export function sortedTopics(topics: Record<string, LearnTopic>): LearnTopic[] {
  return Object.values(topics).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function minutesBetween(sessions: LearnSession[], from: DateKey, to: DateKey, topicId?: string) {
  return sessions.filter((s) => s.date >= from && s.date <= to && (topicId === undefined || s.topicId === topicId)).reduce((sum, s) => sum + s.minutes, 0);
}

export function weekRange(today: DateKey): [DateKey, DateKey] {
  const start = startOfWeek(today);
  return [start, addDays(start, 6)];
}

export function lastStudied(sessions: LearnSession[], topicId: string): DateKey | null {
  let last: DateKey | null = null;
  for (const s of sessions) if (s.topicId === topicId && (last === null || s.date > last)) last = s.date;
  return last;
}

export function blankLearnSession(topicId: string, minutes: number): LearnSession {
  return { id: uid(), topicId, date: todayKey(), minutes, topic: '', notes: '', createdAt: Date.now() };
}
