import * as Notifications from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';

import { addDays, at, diffDays, minutesToTime, timeToMinutes, todayKey, toKey, weekdayOf } from './dates';
import { isDailyHabit, isOnceGoal, onceDoneLog, periodProgress } from './domain';
import { dict, translate } from './i18n';
import { ANY_TIME_REMINDER, doseId, doseLabel, expectedTimes, isAnyTime, recordDose, remindable, slotLabel, windowEndOn } from './meds';
import { getState, useStore } from './store';
import type { DateKey, Habit, HabitLog, Med, TimeHM } from './types';

const OWNED_PREFIXES = ['med:', 'habit:', 'social:'];
const DOSE_CATEGORY = 'dose';
const ANDROID_CHANNEL = 'reminders';
const BOUNDED_WINDOW_DAYS = 14;
const HABIT_WINDOW_DAYS = 7;
const HABIT_INTERVAL_COUNT = 6;
const LAST_CALL_BEFORE_END_MIN = 30;
const LAST_CALL_SUFFIX = ':last';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as Record<string, unknown> | undefined;
    if (data?.kind === 'dose' && typeof data.medId === 'string' && typeof data.time === 'string') {
      const date = typeof data.date === 'string' ? data.date : toKey(new Date(notification.date));
      const log = getState().doseLogs[doseId(data.medId, date, data.time)];
      if (log && (log.status === 'taken' || log.status === 'skipped')) {
        return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false };
      }
    }
    if (data?.kind === 'ongoing') return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: true };
    const sound = getState().settings.notificationSound;
    return { shouldPlaySound: sound, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true };
  },
});

export async function getPermission(): Promise<PermissionState> {
  if (Platform.OS === 'web') return 'denied';
  const res = await Notifications.getPermissionsAsync();
  if (res.granted || res.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return res.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestPermission(): Promise<PermissionState> {
  const current = await getPermission();
  if (current !== 'undetermined') return current;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  const state: PermissionState = res.granted ? 'granted' : res.canAskAgain ? 'undetermined' : 'denied';
  if (state === 'granted') await syncNotifications();
  return state;
}

export function openSystemSettings() {
  void Linking.openSettings();
}

async function ensureChannelAndCategories() {
  const { language, notificationSound } = getState().settings;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: translate(language, 'settings.notifications'),
      importance: Notifications.AndroidImportance.HIGH,
      sound: notificationSound ? 'default' : null,
    });
  }
  await Notifications.setNotificationCategoryAsync(DOSE_CATEGORY, [
    { identifier: 'TAKE', buttonTitle: translate(language, 'meds.markTaken'), options: { opensAppToForeground: true } },
    { identifier: 'SNOOZE', buttonTitle: translate(language, 'meds.snooze'), options: { opensAppToForeground: true } },
    { identifier: 'SKIP', buttonTitle: translate(language, 'meds.markSkipped'), options: { opensAppToForeground: true, isDestructive: true } },
  ]);
}

function expoWeekday(ourWeekday: number) {
  return ((ourWeekday + 1) % 7) + 1;
}

function hm(time: TimeHM) {
  const [hour, minute] = time.split(':').map(Number);
  return { hour, minute };
}

function doseContent(med: Med, time: TimeHM, date?: DateKey): Notifications.NotificationContentInput {
  const { language, notificationSound } = getState().settings;
  const d = dict(language);
  const meal = med.meal === 'any' ? '' : d.meds.meals[med.meal];
  return {
    title: doseLabel(med.dose, med.unit) ? translate(language, 'meds.notificationTitle', { name: med.name, dose: doseLabel(med.dose, med.unit) }) : med.name,
    body: [translate(language, 'meds.notificationBody', { time: slotLabel(time, med.windowEnds?.[time], d.meds.dayParts), meal }).trim(), med.instructions].filter(Boolean).join('\n'),
    data: { kind: 'dose', medId: med.id, time, ...(date ? { date } : {}), url: '/meds' },
    categoryIdentifier: DOSE_CATEGORY,
    sound: notificationSound ? 'default' : undefined,
  };
}

function needsBoundedWindow(med: Med): boolean {
  const today = todayKey();
  const horizon = addDays(today, BOUNDED_WINDOW_DAYS);
  return med.frequency === 'interval' || (!!med.startDate && med.startDate > today) || (!!med.endDate && med.endDate <= horizon);
}

interface Planned {
  identifier: string;
  content: Notifications.NotificationContentInput;
  trigger: Notifications.NotificationTriggerInput;
}

export function lastCallTime(start: TimeHM, end: TimeHM): TimeHM {
  const from = timeToMinutes(start);
  const to = timeToMinutes(end);
  return minutesToTime(Math.max(from + (to - from) / 2, to - LAST_CALL_BEFORE_END_MIN));
}

function planLastCalls(med: Med): Planned[] {
  const out: Planned[] = [];
  const { doseLogs, settings } = getState();
  const today = todayKey();
  for (let i = 0; i <= BOUNDED_WINDOW_DAYS; i++) {
    const date = addDays(today, i);
    for (const time of expectedTimes(med, date)) {
      const end = windowEndOn(med, date, time);
      if (!end) continue;
      const anyTime = isAnyTime(time, end);
      const when = at(date, anyTime ? (med.remindAt ?? ANY_TIME_REMINDER) : lastCallTime(time, end));
      if (when.getTime() <= Date.now()) continue;
      const log = doseLogs[doseId(med.id, date, time)];
      if (log && log.status !== 'snoozed') continue;
      out.push({
        identifier: `med:${med.id}:${date}:${time}${LAST_CALL_SUFFIX}`,
        content: { ...doseContent(med, time, date), body: anyTime ? translate(settings.language, 'meds.notificationAnyTimeBody') : translate(settings.language, 'meds.notificationLastCallBody', { time: end }) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: ANDROID_CHANNEL },
      });
    }
  }
  return out;
}

function planMed(med: Med): Planned[] {
  const out: Planned[] = [];
  const channelId = ANDROID_CHANNEL;
  if (needsBoundedWindow(med)) {
    const today = todayKey();
    const logs = getState().doseLogs;
    for (let i = 0; i <= BOUNDED_WINDOW_DAYS; i++) {
      const date = addDays(today, i);
      for (const time of expectedTimes(med, date)) {
        if (isAnyTime(time, windowEndOn(med, date, time))) continue;
        const when = at(date, time);
        if (when.getTime() <= Date.now()) continue;
        const log = logs[doseId(med.id, date, time)];
        if (log && log.status !== 'snoozed') continue;
        out.push({
          identifier: `med:${med.id}:${date}:${time}`,
          content: doseContent(med, time, date),
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId },
        });
      }
    }
    return out;
  }
  for (const time of med.times) {
    if (isAnyTime(time, med.windowEnds?.[time])) continue;
    if (med.frequency === 'daily') {
      out.push({
        identifier: `med:${med.id}:daily:${time}`,
        content: doseContent(med, time),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(time), channelId },
      });
    } else {
      for (const wd of med.weekdays) {
        out.push({
          identifier: `med:${med.id}:w${wd}:${time}`,
          content: doseContent(med, time),
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: expoWeekday(wd), ...hm(time), channelId },
        });
      }
    }
  }
  return out;
}

function isPeriodGoal(habit: Habit) {
  return !isDailyHabit(habit) && !isOnceGoal(habit);
}

function planHabit(habit: Habit, logs: Record<string, HabitLog>): Omit<Planned, 'content'>[] {
  const days = isOnceGoal(habit) ? [] : (habit.reminderDays ?? []);
  if (isPeriodGoal(habit)) {
    const out: Omit<Planned, 'content'>[] = [];
    const today = todayKey();
    for (let i = 0; i <= HABIT_WINDOW_DAYS; i++) {
      const date = addDays(today, i);
      if (days.length > 0 && !days.includes(weekdayOf(date))) continue;
      const when = at(date, habit.reminder);
      if (when.getTime() <= Date.now() || periodProgress(habit, logs, date).met) continue;
      out.push({ identifier: `habit:${habit.id}:${date}`, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: ANDROID_CHANNEL } });
    }
    return out;
  }
  const every = isOnceGoal(habit) ? (habit.reminderEvery ?? 1) : 1;
  if (every > 1) {
    const out: Omit<Planned, 'content'>[] = [];
    const start = toKey(new Date(habit.createdAt));
    let date = todayKey();
    date = addDays(date, (every - (((diffDays(start, date) % every) + every) % every)) % every);
    while (out.length < HABIT_INTERVAL_COUNT) {
      const when = at(date, habit.reminder);
      if (when.getTime() > Date.now()) out.push({ identifier: `habit:${habit.id}:${date}`, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: ANDROID_CHANNEL } });
      date = addDays(date, every);
    }
    return out;
  }
  if (days.length === 0) return [{ identifier: `habit:${habit.id}`, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(habit.reminder), channelId: ANDROID_CHANNEL } }];
  return days.map((wd) => ({
    identifier: `habit:${habit.id}:w${wd}`,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: expoWeekday(wd), ...hm(habit.reminder), channelId: ANDROID_CHANNEL },
  }));
}

function planAll(): Planned[] {
  const state = getState();
  const { language, notificationSound, socialReminderEnabled, socialReminder } = state.settings;
  const sound = notificationSound ? 'default' : undefined;
  const planned: Planned[] = [];
  for (const med of Object.values(state.meds)) if (remindable(med)) planned.push(...planMed(med), ...planLastCalls(med));
  for (const habit of Object.values(state.habits)) {
    if (habit.archived || !habit.reminder || (isOnceGoal(habit) && onceDoneLog(habit, state.habitLogs))) continue;
    const content = { title: translate(language, 'habits.notificationTitle'), body: habit.name, data: { kind: 'habit', habitId: habit.id, url: '/habits' }, sound };
    planned.push(...planHabit(habit, state.habitLogs).map((p) => ({ ...p, content })));
  }
  if (socialReminderEnabled && socialReminder) {
    planned.push({
      identifier: 'social:log',
      content: { title: translate(language, 'social.notifTitle'), body: translate(language, 'social.notifBody'), data: { kind: 'social', url: '/social' }, sound },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(socialReminder), channelId: ANDROID_CHANNEL },
    });
  }
  return planned;
}

let running: Promise<number> | null = null;
let rerun = false;

export function syncNotifications(): Promise<number> {
  if (running) {
    rerun = true;
    return running;
  }
  running = (async () => {
    let count = 0;
    do {
      rerun = false;
      count = await syncOnce();
    } while (rerun);
    return count;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  try {
    if ((await getPermission()) !== 'granted') return 0;
    await ensureChannelAndCategories();
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of existing) {
      if (OWNED_PREFIXES.some((p) => n.identifier.startsWith(p))) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
    const isLastCall = (p: Planned) => (p.identifier.endsWith(LAST_CALL_SUFFIX) ? 1 : 0);
    const planned = planAll().sort((a, b) => isLastCall(a) - isLastCall(b)).slice(0, 60);
    for (const p of planned) {
      await Notifications.scheduleNotificationAsync({ identifier: p.identifier, content: p.content, trigger: p.trigger });
    }
    return planned.length;
  } catch (e) {
    console.warn('Notification sync failed', e);
    return 0;
  }
}

export async function scheduledCount(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.length;
}

export async function snoozeDose(med: Med, date: DateKey, time: TimeHM, minutes = med.snoozeMin || 15) {
  const until = Date.now() + minutes * 60000;
  recordDose(med, date, time, 'snoozed', { snoozeUntil: until });
  if ((await getPermission()) !== 'granted') return until;
  const { language } = getState().settings;
  const content = doseContent(med, time, date);
  content.body = translate(language, 'meds.notificationSnoozeBody', { time });
  const identifier = `snooze:${doseId(med.id, date, time)}`;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(until), channelId: ANDROID_CHANNEL },
  });
  return until;
}

export async function cancelSnooze(medId: string, date: DateKey, time: TimeHM) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(`snooze:${doseId(medId, date, time)}`).catch(() => undefined);
}

export async function scheduleOneOff(identifier: string, title: string, body: string, when: Date, url?: string) {
  if (Platform.OS === 'web' || (await getPermission()) !== 'granted') return;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
  if (when.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, data: url ? { url } : {}, sound: getState().settings.notificationSound ? 'default' : undefined },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: ANDROID_CHANNEL },
  });
}

export async function cancelOneOff(identifier: string) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
}

export async function showOngoing(identifier: string, title: string, body: string, url?: string) {
  if (Platform.OS === 'web' || (await getPermission()) !== 'granted') return;
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, data: { kind: 'ongoing', ...(url ? { url } : {}) }, sticky: true, autoDismiss: false, interruptionLevel: 'passive' },
    trigger: null,
  });
}

export async function clearOngoing(identifier: string) {
  if (Platform.OS === 'web') return;
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
}

export async function sendTest() {
  const { language } = getState().settings;
  await scheduleOneOff('test', translate(language, 'settings.testTitle'), translate(language, 'settings.testBody'), new Date(Date.now() + 5000));
}

const handled = new Set<string>();

export async function handleResponse(response: Notifications.NotificationResponse): Promise<string | null> {
  const req = response.notification.request;
  const key = `${req.identifier}@${response.notification.date}@${response.actionIdentifier}`;
  if (handled.has(key)) return null;
  handled.add(key);
  const data = (req.content.data ?? {}) as Record<string, unknown>;
  const url = typeof data.url === 'string' ? data.url : null;
  if (data.kind !== 'dose' || typeof data.medId !== 'string' || typeof data.time !== 'string') return url;
  const med = getState().meds[data.medId];
  if (!med) return url;
  const date = typeof data.date === 'string' ? data.date : toKey(new Date(response.notification.date));
  const time = data.time;
  if (response.actionIdentifier === 'TAKE') {
    await cancelSnooze(med.id, date, time);
    recordDose(med, date, time, 'taken');
  } else if (response.actionIdentifier === 'SKIP') {
    await cancelSnooze(med.id, date, time);
    recordDose(med, date, time, 'skipped');
  } else if (response.actionIdentifier === 'SNOOZE') {
    await snoozeDose(med, date, time);
  }
  return url;
}

export function startNotificationSync() {
  void syncNotifications();
  let last = { meds: getState().meds, habits: getState().habits, doseLogs: getState().doseLogs, habitLogs: getState().habitLogs, settings: getState().settings };
  const unsubStore = useStore.subscribe((s) => {
    const settingsChanged =
      s.settings.language !== last.settings.language ||
      s.settings.notificationSound !== last.settings.notificationSound ||
      s.settings.socialReminder !== last.settings.socialReminder ||
      s.settings.socialReminderEnabled !== last.settings.socialReminderEnabled;
    const logsMatter =
      (s.doseLogs !== last.doseLogs && Object.values(s.meds).some((m) => m.windowEnds)) ||
      (s.habitLogs !== last.habitLogs && Object.values(s.habits).some((h) => (isOnceGoal(h) || isPeriodGoal(h)) && !!h.reminder));
    last.doseLogs = s.doseLogs;
    last.habitLogs = s.habitLogs;
    if (s.meds !== last.meds || s.habits !== last.habits || settingsChanged || logsMatter) {
      last = { meds: s.meds, habits: s.habits, doseLogs: s.doseLogs, habitLogs: s.habitLogs, settings: s.settings };
      void syncNotifications();
    } else {
      last.settings = s.settings;
    }
  });
  const sub = AppState.addEventListener('change', (status) => {
    if (status === 'active') void syncNotifications();
  });
  return () => {
    unsubStore();
    sub.remove();
  };
}

export async function markDose(med: Med, date: DateKey, time: TimeHM, status: 'taken' | 'skipped', takenAt?: number, skipReason?: string) {
  recordDose(med, date, time, status, { takenAt, skipReason });
  await cancelSnooze(med.id, date, time);
  await cancelOneOff(`med:${med.id}:${date}:${time}`);
}
