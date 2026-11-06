import type { LiveActivity, LiveActivityFactory } from 'expo-widgets';

import type { FocusActivityState } from './live-activity';

type Factory = LiveActivityFactory<FocusActivityState>;

function load(): Factory | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('../widgets/FocusActivity') as { default: Factory }).default;
  } catch {
    return null;
  }
}

let factory: Factory | null | undefined;
let current: LiveActivity<FocusActivityState> | null = null;

function instance(): LiveActivity<FocusActivityState> | null {
  if (factory === undefined) factory = load();
  if (!factory) return null;
  if (!current) {
    try {
      current = factory.getInstances()[0] ?? null;
    } catch {
      current = null;
    }
  }
  return current;
}

export function syncFocusActivity(state: FocusActivityState | null): void {
  try {
    const existing = instance();
    if (!factory) return;
    if (!state) {
      if (existing) void existing.end('immediate').catch(() => undefined);
      for (const other of factory.getInstances()) void other.end('immediate').catch(() => undefined);
      current = null;
      return;
    }
    const stale = state.paused ? undefined : new Date(state.end + 60000);
    if (existing) void existing.update(state, stale).catch(() => undefined);
    else current = factory.start(state, 'momentum://focus', stale);
  } catch {
    current = null;
  }
}
