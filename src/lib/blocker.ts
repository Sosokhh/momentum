import { Platform } from 'react-native';

import { createNativeBlocker } from './blocker-native';

export type BlockAuth = 'notDetermined' | 'denied' | 'approved';
export type BlockUnavailable = 'web' | 'android' | 'expoGo';

export interface ScheduleWindow {
  activity: string;
  selectionId: string;
  start: { weekday: number; hour: number; minute: number };
  end: { weekday: number; hour: number; minute: number };
}

export type BlockResult = { ok: true } | { ok: false; error: string };

export interface Blocker {
  unavailable: BlockUnavailable | null;
  status(): BlockAuth;
  request(): Promise<BlockAuth>;
  revoke(): Promise<BlockAuth>;
  configureShield(text: { title: string; subtitle: string; button: string }): void;
  block(selectionId: string, activity: string, until: number): Promise<BlockResult>;
  unblock(selectionId: string, activity: string): void;
  reblock(selectionId: string): void;
  activities(): string[];
  stopActivities(names: string[]): void;
  shieldActive(): boolean;
  resetBlocks(): void;
  startSchedule(window: ScheduleWindow): Promise<BlockResult>;
}

const unavailable = (reason: BlockUnavailable): Blocker => ({
  unavailable: reason,
  status: () => 'notDetermined',
  request: async () => 'notDetermined',
  revoke: async () => 'notDetermined',
  configureShield: () => {},
  block: async () => ({ ok: false, error: reason }),
  unblock: () => {},
  reblock: () => {},
  activities: () => [],
  stopActivities: () => {},
  shieldActive: () => false,
  resetBlocks: () => {},
  startSchedule: async () => ({ ok: false, error: reason }),
});

let current: Blocker | null = null;

export function getBlocker(): Blocker {
  if (current) return current;
  if (Platform.OS === 'web') current = unavailable('web');
  else if (Platform.OS !== 'ios') current = unavailable('android');
  else current = createNativeBlocker() ?? unavailable('expoGo');
  return current;
}

export function setBlocker(blocker: Blocker | null) {
  current = blocker;
}
