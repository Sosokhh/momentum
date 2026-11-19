import { create } from 'zustand';

import { NAV_ITEMS, type NavId } from './nav';
import { useStore } from './store';

export const LOCKABLE_TOOLS: NavId[] = NAV_ITEMS.filter((i) => i.id !== 'index').map((i) => i.id);

const ROUTES: [string, NavId][] = [
  ['/habits', 'habits'],
  ['/habit', 'habits'],
  ['/meds', 'meds'],
  ['/med', 'meds'],
  ['/training', 'training'],
  ['/workout', 'training'],
  ['/exercise', 'training'],
  ['/activity', 'training'],
  ['/prep', 'training'],
  ['/progress', 'progress'],
  ['/nutrition', 'nutrition'],
  ['/focus', 'focus'],
  ['/wealth', 'wealth'],
  ['/social', 'social'],
  ['/learning', 'trading'],
  ['/recovery', 'recovery'],
  ['/badges', 'badges'],
];

export function toolForPath(path: string): NavId | undefined {
  return ROUTES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1];
}

const EMPTY: string[] = [];
const useUnlocked = create<{ ids: string[] }>(() => ({ ids: [] }));

export function unlockTool(id: string): void {
  useUnlocked.setState((s) => (s.ids.includes(id) ? s : { ids: [...s.ids, id] }));
}

export function relockTools(): void {
  useUnlocked.setState({ ids: [] });
}

export function useToolHidden(): (id: string) => boolean {
  const locked = useStore((s) => (s.settings.pinHash && !s.settings.appLock ? s.settings.lockedTools : EMPTY));
  const unlocked = useUnlocked((s) => s.ids);
  return (id) => locked.includes(id) && !unlocked.includes(id);
}
