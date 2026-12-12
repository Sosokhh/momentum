export const SchedulableTriggerInputTypes = { DAILY: 'daily', WEEKLY: 'weekly', DATE: 'date', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar' } as const;
export enum AndroidImportance { HIGH = 5 }
export enum IosAuthorizationStatus { PROVISIONAL = 3 }
export type NotificationContentInput = Record<string, unknown>;
export type NotificationTriggerInput = Record<string, unknown>;
export type NotificationResponse = { actionIdentifier: string; notification: { date: number; request: { identifier: string; content: { data: Record<string, unknown> } } } };
export type Notification = NotificationResponse['notification'];

export const scheduled = new Map<string, { content: Record<string, unknown>; trigger: Record<string, unknown> }>();
export const log: string[] = [];
export let handler: unknown = null;
export const permission = { granted: true };

export function setNotificationHandler(h: unknown) {
  handler = h;
}
export async function getPermissionsAsync() {
  return { granted: permission.granted, canAskAgain: !permission.granted, ios: { status: permission.granted ? 2 : 0 } };
}
export async function requestPermissionsAsync() {
  return getPermissionsAsync();
}
export async function setNotificationChannelAsync() {}
export async function setNotificationCategoryAsync() {}
export async function getAllScheduledNotificationsAsync() {
  return [...scheduled.entries()].map(([identifier, v]) => ({ identifier, ...v }));
}
export async function cancelScheduledNotificationAsync(id: string) {
  log.push(`cancel:${id}`);
  scheduled.delete(id);
}
export async function scheduleNotificationAsync(req: { identifier: string; content: Record<string, unknown>; trigger: Record<string, unknown> | null }) {
  if (req.trigger === null) {
    presented.add(req.identifier);
    presentedBody.set(req.identifier, String(req.content.body ?? ''));
    return req.identifier;
  }
  if (scheduled.has(req.identifier)) throw new Error(`duplicate identifier ${req.identifier}`);
  log.push(`schedule:${req.identifier}`);
  scheduled.set(req.identifier, { content: req.content, trigger: req.trigger });
  return req.identifier;
}

export const presented = new Set<string>();
export const presentedBody = new Map<string, string>();
export async function getPresentedNotificationsAsync() {
  return [...presented].map((identifier) => ({ request: { identifier, content: { body: presentedBody.get(identifier) ?? '' } } }));
}
export async function dismissNotificationAsync(id: string) {
  presented.delete(id);
}
