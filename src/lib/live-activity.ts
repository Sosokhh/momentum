export interface FocusActivityState {
  title: string;
  subtitle: string;
  start: number;
  end: number;
  paused: boolean;
  remaining: string;
  isBreak: boolean;
}

export function syncFocusActivity(_state: FocusActivityState | null): void {}
