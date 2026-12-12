import type { TKey } from './i18n';

export type NavId = 'index' | 'training' | 'meds' | 'nutrition' | 'habits' | 'progress' | 'focus' | 'wealth' | 'social' | 'trading' | 'recovery' | 'badges';

export interface NavItem {
  id: NavId;
  label: TKey;
  icon: string;
  activeIcon: string;
  kind: 'tab' | 'page';
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'index', label: 'tabs.home', icon: 'home-outline', activeIcon: 'home', kind: 'tab', href: '/' },
  { id: 'training', label: 'tabs.training', icon: 'barbell-outline', activeIcon: 'barbell', kind: 'tab', href: '/training' },
  { id: 'meds', label: 'tabs.meds', icon: 'medkit-outline', activeIcon: 'medkit', kind: 'tab', href: '/meds' },
  { id: 'habits', label: 'tabs.habits', icon: 'checkmark-circle-outline', activeIcon: 'checkmark-circle', kind: 'tab', href: '/habits' },
  { id: 'progress', label: 'tabs.progress', icon: 'stats-chart-outline', activeIcon: 'stats-chart', kind: 'tab', href: '/progress' },
  { id: 'nutrition', label: 'more.nutrition', icon: 'nutrition-outline', activeIcon: 'nutrition', kind: 'page', href: '/nutrition' },
  { id: 'focus', label: 'more.focus', icon: 'timer-outline', activeIcon: 'timer', kind: 'page', href: '/focus' },
  { id: 'wealth', label: 'more.wealth', icon: 'wallet-outline', activeIcon: 'wallet', kind: 'page', href: '/wealth' },
  { id: 'social', label: 'more.social', icon: 'phone-portrait-outline', activeIcon: 'phone-portrait', kind: 'page', href: '/social' },
  { id: 'trading', label: 'more.trading', icon: 'book-outline', activeIcon: 'book', kind: 'page', href: '/learning' },
  { id: 'recovery', label: 'more.recovery', icon: 'leaf-outline', activeIcon: 'leaf', kind: 'page', href: '/recovery' },
  { id: 'badges', label: 'badges.title', icon: 'ribbon-outline', activeIcon: 'ribbon', kind: 'page', href: '/badges' },
];

export const DEFAULT_BAR: NavId[] = ['index', 'training', 'meds', 'habits', 'progress'];
export const MAX_BAR = 5;

export function navItem(id: string): NavItem | undefined {
  return NAV_ITEMS.find((i) => i.id === id);
}

export const CORE_TOOLS: NavId[] = ['index', 'habits', 'progress', 'badges'];
export const TOGGLEABLE_TOOLS: NavId[] = ['meds', 'training', 'nutrition', 'focus', 'wealth', 'social', 'trading', 'recovery'];

export function toolEnabled(id: string, tools: readonly string[] | undefined): boolean {
  return CORE_TOOLS.includes(id as NavId) || (tools ?? TOGGLEABLE_TOOLS).includes(id);
}

export function cleanBar(ids: readonly string[] | undefined, tools?: readonly string[]): NavId[] {
  const seen = new Set<string>();
  const out: NavId[] = ['index'];
  for (const id of ids ?? DEFAULT_BAR) {
    if (id === 'index' || seen.has(id) || !navItem(id) || !toolEnabled(id, tools)) continue;
    seen.add(id);
    out.push(id as NavId);
  }
  return out.slice(0, MAX_BAR);
}

export function moveItem(bar: NavId[], id: NavId, dir: -1 | 1): NavId[] {
  const i = bar.indexOf(id);
  const j = i + dir;
  if (i <= 0 || j <= 0 || j >= bar.length) return bar;
  const next = [...bar];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function toggleItem(bar: NavId[], id: NavId): NavId[] {
  if (id === 'index') return bar;
  if (bar.includes(id)) return bar.filter((x) => x !== id);
  return bar.length >= MAX_BAR ? bar : [...bar, id];
}
