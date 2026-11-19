import * as Notifications from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';

import { addDays, at, diffDays, minutesToTime, timeOf, timeToMinutes, todayKey, toKey, weekdayOf } from './dates';
import { isDailyHabit, isOnceGoal, onceDoneLog, periodProgress } from './domain';
import { dict, translate } from './i18n';
import { ANY_TIME_REMINDER, doseId, doseLabel, expectedTimes, isAnyTime, recordDose, remindable, slotLabel, windowEndOn } from './meds';
import { toolEnabled } from './nav';
import { getState, useStore } from './store';
import type { DateKey, Habit, HabitLog, Med, NotifyModule, TimeHM } from './types';

const GROUP_PREFIX = 'group:';
const OWNED_PREFIXES = ['med:', 'habit:', 'social:', GROUP_PREFIX];
const DOSE_CATEGORY = 'dose';
const DOSE_GROUP_CATEGORY = 'doseGroup';
const GROUP_DAYS = 7;
const ANDROID_CHANNEL = 'reminders';
const BOUNDED_WINDOW_DAYS = 14;
const HABIT_WINDOW_DAYS = 7;
const HABIT_INTERVAL_COUNT = 6;
const LAST_CALL_BEFORE_END_MIN = 30;
const LAST_CALL_SUFFIX = ':last';
const AFTER_EARLY_DAYS = 7;

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export const NOTIFY_MODULES: NotifyModule[] = ['meds', 'habits', 'social', 'focus'];

export function notifyFor(module: NotifyModule): boolean {
  const { mutedNotifications, tools } = getState().settings;
  return toolEnabled(module, tools) && !(mutedNotifications ?? []).includes(module);
}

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
    if (data?.kind === 'doseGroup' && allRecorded(groupDoses(data), notification.date)) {
      return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false };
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
  await Notifications.setNotificationCategoryAsync(DOSE_GROUP_CATEGORY, [
    { identifier: 'TAKE_ALL', buttonTitle: translate(language, 'meds.markAllTaken'), options: { opensAppToForeground: true } },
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

function isRecorded(medId: string, date: DateKey, time: TimeHM): boolean {
  const log = getState().doseLogs[doseId(medId, date, time)];
  return !!log && log.status !== 'snoozed';
}

function recordedEarly(med: Med, time: TimeHM): boolean {
  const today = todayKey();
  return at(today, time).getTime() > Date.now() && expectedTimes(med, today).includes(time) && isRecorded(med.id, today, time);
}

function datedDoses(med: Med, time: TimeHM, days: number): Planned[] {
  const out: Planned[] = [];
  for (let i = 1; i <= days; i++) {
    const date = addDays(todayKey(), i);
    if (!expectedTimes(med, date).includes(time) || isRecorded(med.id, date, time)) continue;
    out.push({
      identifier: `med:${med.id}:${date}:${time}`,
      content: doseContent(med, time, date),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at(date, time), channelId: ANDROID_CHANNEL },
    });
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
    if (recordedEarly(med, time)) {
      out.push(...datedDoses(med, time, AFTER_EARLY_DAYS));
      continue;
    }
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
  if (notifyFor('meds')) for (const med of Object.values(state.meds)) if (remindable(med)) planned.push(...planMed(med), ...planLastCalls(med));
  if (notifyFor('habits')) for (const habit of Object.values(state.habits)) {
    if (habit.archived || !habit.reminder || (isOnceGoal(habit) && onceDoneLog(habit, state.habitLogs))) continue;
    const content = { title: translate(language, 'habits.notificationTitle'), body: habit.name, data: { kind: 'habit', habitId: habit.id, url: '/habits' }, sound };
    planned.push(...planHabit(habit, state.habitLogs).map((p) => ({ ...p, content })));
  }
  if (socialReminderEnabled && socialReminder && notifyFor('social')) {
    planned.push({
      identifier: 'social:log',
      content: { title: translate(language, 'social.notifTitle'), body: translate(language, 'social.notifBody'), data: { kind: 'social', url: '/social' }, sound },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(socialReminder), channelId: ANDROID_CHANNEL },
    });
  }
  return planned;
}

interface DoseRef {
  medId: string;
  time: TimeHM;
  date?: DateKey;
}

interface TriggerInfo {
  time: TimeHM;
  daily: boolean;
  weekday?: number;
  date?: DateKey;
}

interface Member {
  planned: Planned;
  info: TriggerInfo;
}

function pad2(n: number | undefined) {
  return String(n ?? 0).padStart(2, '0');
}

function triggerInfo(trigger: Notifications.NotificationTriggerInput): TriggerInfo | null {
  const t = trigger as { type?: string; hour?: number; minute?: number; weekday?: number; date?: Date | number };
  const time = `${pad2(t.hour)}:${pad2(t.minute)}`;
  if (t.type === Notifications.SchedulableTriggerInputTypes.DAILY) return { time, daily: true };
  if (t.type === Notifications.SchedulableTriggerInputTypes.WEEKLY) return { time, daily: false, weekday: t.weekday };
  if (t.type !== Notifications.SchedulableTriggerInputTypes.DATE || t.date === undefined) return null;
  const when = new Date(t.date);
  return { time: timeOf(when), daily: false, date: toKey(when) };
}

function firesOn(info: TriggerInfo, date: DateKey): boolean {
  if (info.daily) return true;
  if (info.weekday !== undefined) return info.weekday === expoWeekday(weekdayOf(date));
  return info.date === date;
}

function triggerTag(info: TriggerInfo): string {
  if (info.daily) return `daily:${info.time}`;
  if (info.weekday !== undefined) return `w${info.weekday}:${info.time}`;
  return `${info.date}:${info.time}`;
}

function sharesTrigger(members: Member[]): boolean {
  const tag = triggerTag(members[0].info);
  return members.every((m) => triggerTag(m.info) === tag);
}

function dataOf(p: Planned): Record<string, unknown> {
  return (p.content.data ?? {}) as Record<string, unknown>;
}

function doseRef(p: Planned): DoseRef | null {
  const data = dataOf(p);
  if (data.kind !== 'dose' || typeof data.medId !== 'string' || typeof data.time !== 'string') return null;
  return { medId: data.medId, time: data.time, ...(typeof data.date === 'string' ? { date: data.date } : {}) };
}

function groupDoses(data: Record<string, unknown>): DoseRef[] {
  return Array.isArray(data.doses) ? (data.doses as DoseRef[]) : [];
}

function allRecorded(doses: DoseRef[], firedAt: number): boolean {
  const fallback = toKey(new Date(firedAt));
  return doses.length > 0 && doses.every((x) => isRecorded(x.medId, x.date ?? fallback, x.time));
}

function isLastCallPlan(p: Planned): boolean {
  return p.identifier.endsWith(LAST_CALL_SUFFIX);
}

function lineOf(p: Planned): string {
  return String((dataOf(p).kind === 'habit' ? p.content.body : p.content.title) ?? '');
}

function groupUrl(items: Planned[]): string {
  const urls = new Set(items.map((p) => dataOf(p).url));
  const [only] = [...urls];
  return urls.size === 1 && typeof only === 'string' ? only : '/';
}

function groupData(items: Planned[], doses: DoseRef[]): Record<string, unknown> {
  return doses.length === items.length ? { kind: 'doseGroup', doses, url: '/meds' } : { kind: 'group', url: groupUrl(items) };
}

function combine(items: Planned[], trigger: Notifications.NotificationTriggerInput, tag: string): Planned {
  const { language, notificationSound } = getState().settings;
  const doses = items.map(doseRef).filter((x): x is DoseRef => x !== null);
  const onlyDoses = doses.length === items.length;
  const count = items.length;
  return {
    identifier: `${GROUP_PREFIX}${tag}${items.every(isLastCallPlan) ? LAST_CALL_SUFFIX : ''}`,
    content: {
      title: translate(language, onlyDoses ? 'meds.notificationGroupTitle' : 'settings.notificationGroupTitle', { count }),
      body: items.map(lineOf).join('\n'),
      data: groupData(items, doses),
      ...(onlyDoses ? { categoryIdentifier: DOSE_GROUP_CATEGORY } : {}),
      sound: notificationSound ? 'default' : undefined,
    },
    trigger,
  };
}

function dueOn(members: Member[], date: DateKey): Planned[] {
  return members
    .filter((m) => firesOn(m.info, date))
    .map((m) => m.planned)
    .filter((p) => {
      const dose = doseRef(p);
      return !dose || !isRecorded(dose.medId, date, dose.time);
    });
}

function onDate(p: Planned, date: DateKey, trigger: Notifications.NotificationTriggerInput): Planned {
  const dated = triggerInfo(p.trigger)?.date !== undefined;
  return { ...p, identifier: dated ? p.identifier : `${p.identifier}@${date}`, trigger };
}

function groupByDay(time: TimeHM, members: Member[]): Planned[] {
  const out: Planned[] = [];
  const today = todayKey();
  for (let i = 0; i <= GROUP_DAYS; i++) {
    const date = addDays(today, i);
    const when = at(date, time);
    const due = when.getTime() > Date.now() ? dueOn(members, date) : [];
    if (due.length === 0) continue;
    const trigger = { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: ANDROID_CHANNEL } as const;
    out.push(due.length === 1 ? onDate(due[0], date, trigger) : combine(due, trigger, `${date}:${time}`));
  }
  const horizon = addDays(today, GROUP_DAYS);
  return [...out, ...members.filter((m) => m.info.date !== undefined && m.info.date > horizon).map((m) => m.planned)];
}

function collides(members: Member[]): boolean {
  const today = todayKey();
  for (let i = 0; i <= BOUNDED_WINDOW_DAYS; i++) {
    const date = addDays(today, i);
    if (members.filter((m) => firesOn(m.info, date)).length > 1) return true;
  }
  return false;
}

function groupMembers(time: TimeHM, members: Member[]): Planned[] {
  if (members.length === 1 || !collides(members)) return members.map((m) => m.planned);
  if (sharesTrigger(members)) return [combine(members.map((m) => m.planned), members[0].planned.trigger, triggerTag(members[0].info))];
  return groupByDay(time, members);
}

export function groupSameTime(planned: Planned[]): Planned[] {
  const loose: Planned[] = [];
  const byTime = new Map<TimeHM, Member[]>();
  for (const p of planned) {
    const info = triggerInfo(p.trigger);
    if (!info) {
      loose.push(p);
      continue;
    }
    byTime.set(info.time, [...(byTime.get(info.time) ?? []), { planned: p, info }]);
  }
  return [...loose, ...[...byTime].flatMap(([time, members]) => groupMembers(time, members))];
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
    const isLastCall = (p: Planned) => (isLastCallPlan(p) ? 1 : 0);
    const planned = groupSameTime(planAll()).sort((a, b) => isLastCall(a) - isLastCall(b)).slice(0, 60);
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
  if (!notifyFor('meds') || (await getPermission()) !== 'granted') return until;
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
  if (data.kind === 'doseGroup' && response.actionIdentifier === 'TAKE_ALL') {
    await takeAll(groupDoses(data), response.notification.date);
    return url;
  }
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

async function takeAll(doses: DoseRef[], firedAt: number) {
  const fallback = toKey(new Date(firedAt));
  for (const dose of doses) {
    const med = getState().meds[dose.medId];
    const date = dose.date ?? fallback;
    if (!med || isRecorded(med.id, date, dose.time)) continue;
    await cancelSnooze(med.id, date, dose.time);
    recordDose(med, date, dose.time, 'taken');
  }
}

export function startNotificationSync() {
  void syncNotifications();
  let last = { meds: getState().meds, habits: getState().habits, doseLogs: getState().doseLogs, habitLogs: getState().habitLogs, settings: getState().settings };
  const unsubStore = useStore.subscribe((s) => {
    const settingsChanged =
      s.settings.language !== last.settings.language ||
      s.settings.notificationSound !== last.settings.notificationSound ||
      s.settings.mutedNotifications !== last.settings.mutedNotifications ||
      s.settings.tools !== last.settings.tools ||
      s.settings.socialReminder !== last.settings.socialReminder ||
      s.settings.socialReminderEnabled !== last.settings.socialReminderEnabled;
    const logsMatter =
      (s.doseLogs !== last.doseLogs && Object.keys(s.meds).length > 0) ||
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
