import type { BlockAuth, Blocker, BlockResult } from './blocker';

type Lib = typeof import('react-native-device-activity');

function load(): Lib | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lib = require('react-native-device-activity') as Lib;
    return lib.isAvailable() ? lib : null;
  } catch {
    return null;
  }
}

function components(ms: number) {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
}

function toAuth(status: number): BlockAuth {
  return status === 2 ? 'approved' : status === 1 ? 'denied' : 'notDetermined';
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function createNativeBlocker(): Blocker | null {
  const lib = load();
  if (!lib) return null;

  const configureWindow = (activity: string, selectionId: string) => {
    lib.configureActions({ activityName: activity, callbackName: 'intervalDidStart', actions: [{ type: 'blockSelection', familyActivitySelectionId: selectionId }] });
    lib.configureActions({ activityName: activity, callbackName: 'intervalDidEnd', actions: [{ type: 'unblockSelection', familyActivitySelectionId: selectionId }] });
  };

  return {
    unavailable: null,
    status: () => toAuth(lib.getAuthorizationStatus()),
    request: async () => {
      try {
        await lib.requestAuthorization('individual');
      } catch {
        return toAuth(lib.getAuthorizationStatus());
      }
      return toAuth(await lib.pollAuthorizationStatus({ maxAttempts: 10, pollIntervalMs: 300 }));
    },
    revoke: async () => toAuth(await lib.revokeAuthorization()),
    configureShield: ({ title, subtitle, button }) => {
      lib.updateShield({ title, subtitle, primaryButtonLabel: button, iconSystemName: 'hourglass' }, { primary: { behavior: 'close', type: 'dismiss' } });
    },
    block: async (selectionId, activity, until): Promise<BlockResult> => {
      try {
        lib.blockSelection({ activitySelectionId: selectionId }, 'momentum-session');
        configureWindow(activity, selectionId);
        await lib.startMonitoring(activity, { intervalStart: components(Date.now()), intervalEnd: components(until), repeats: false }, []);
        return { ok: true };
      } catch (e) {
        lib.stopMonitoring([activity]);
        lib.unblockSelection({ activitySelectionId: selectionId }, 'momentum-session-failed');
        return { ok: false, error: message(e) };
      }
    },
    unblock: (selectionId, activity) => {
      lib.stopMonitoring([activity]);
      lib.unblockSelection({ activitySelectionId: selectionId }, 'momentum-session-end');
      lib.cleanUpAfterActivity(activity);
    },
    reblock: (selectionId) => lib.blockSelection({ activitySelectionId: selectionId }, 'momentum-schedule'),
    activities: () => lib.getActivities().filter((a) => a.startsWith('momentum_')),
    stopActivities: (names) => {
      if (names.length === 0) return;
      lib.stopMonitoring(names);
      for (const n of names) lib.cleanUpAfterActivity(n);
    },
    shieldActive: () => lib.isShieldActive(),
    resetBlocks: () => lib.resetBlocks('momentum-reset'),
    startSchedule: async ({ activity, selectionId, start, end }): Promise<BlockResult> => {
      try {
        configureWindow(activity, selectionId);
        await lib.startMonitoring(activity, { intervalStart: start, intervalEnd: end, repeats: true }, []);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: message(e) };
      }
    },
  };
}
