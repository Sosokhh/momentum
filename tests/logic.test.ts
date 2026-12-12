import assert from 'node:assert/strict';

import * as N from 'expo-notifications';

import { buildBackup, parseBackup } from '@/lib/backup';
import { addDays, asRecorded, at, timeOf, todayKey, tzOffset, weekdayOf } from '@/lib/dates';
import { habitStreak, setHabit, socialTargetFor } from '@/lib/domain';
import { reconcileFocus, startFocus } from '@/lib/focus';
import { takenLocal, activate, adherence, clearDose, dayPartOf, doseLabel, doseTiming, applyEdit, canActivate, doseState, dosesForDate, expectedTimes, forgetSkipReason, pause, rememberSkipReason, slotLabel, recordDose, resume, separationWarnings } from '@/lib/meds';
import { localizeMedUnit } from '@/lib/seed';
import { LEGACY_PREP_ID, migrateToPreps, prepSessions, sortPreps } from '@/lib/prep';
import { handleResponse, lastCallTime, snoozeDose, syncNotifications } from '@/lib/notifications';
import { activeReminders, blankReminder, deleteReminder, homeReminders, remindLocal, remindTime, saveReminder, toggleReminder, whenOptions } from '@/lib/reminders';
import { legacyTz, stampLegacyTimeZones } from '@/lib/timezones';
import { getState } from '@/lib/store';

import { addSampleData } from './fixtures';
import type { Med } from '@/lib/types';

const results: string[] = [];
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}\n     ${(e as Error).message.split('\n').join('\n     ')}`);
    process.exitCode = 1;
  }
}
const today = todayKey();
const medIds = () => [...N.scheduled.keys()].filter((k) => k.startsWith('med:'));
const hoursFromNow = (h: number) => timeOf(new Date(Date.now() + h * 3600000));

async function main() {
  await test('a new install starts empty: no medications, training plan or habits, only the libraries', () => {
    const st = getState();
    assert.equal(Object.keys(st.meds).length, 0);
    assert.equal(Object.keys(st.activities).length, 0);
    assert.equal(Object.keys(st.habits).length, 0);
    assert.equal(Object.keys(st.learnTopics).length, 0);
    assert.ok(Object.keys(st.exercises).length > 20);
    assert.equal(Object.keys(st.focusPresets).length, 5);
    addSampleData();
    for (const m of Object.values(getState().meds)) {
      assert.equal(m.status, 'draft');
      assert.equal(canActivate(m), false);
    }
  });

  await test('drafts never produce doses or reminders', async () => {
    await syncNotifications();
    assert.equal(medIds().length, 0);
    assert.ok([...N.scheduled.keys()].some((k) => k.startsWith('social:log@')));
    assert.equal(dosesForDate(getState().meds, getState().doseLogs, today).length, 0);
  });

  let euthyrox: Med;
  await test('activating needs a name and a time; then schedules one DAILY reminder', async () => {
    const draft = { ...getState().meds['seed-euthyrox'], dose: '50', times: ['07:00'] };
    assert.equal(canActivate(draft), true);
    euthyrox = activate(draft);
    getState().put('meds', euthyrox);
    assert.equal(euthyrox.status, 'active');
    assert.equal(euthyrox.startDate, today);
    assert.equal(euthyrox.schedules.length, 1);
    await syncNotifications();
    assert.deepEqual(medIds(), ['med:seed-euthyrox:daily:07:00']);
    const trig = N.scheduled.get('med:seed-euthyrox:daily:07:00')!.trigger;
    assert.equal(trig.type, 'daily');
    assert.equal(trig.hour, 7);
    assert.equal(trig.minute, 0);
  });

  await test('re-syncing is idempotent: no duplicate reminders', async () => {
    const before = [...N.scheduled.keys()].sort();
    await syncNotifications();
    await Promise.all([syncNotifications(), syncNotifications(), syncNotifications()]);
    assert.deepEqual([...N.scheduled.keys()].sort(), before);
  });

  await test('doses before the activation moment today are not expected; tomorrow they are', () => {
    const med = activate({ ...getState().meds['seed-vitd'], dose: '1000', times: [hoursFromNow(-1), hoursFromNow(1)].sort() });
    const todays = expectedTimes(med, today);
    assert.equal(todays.length, hoursFromNow(-1) < hoursFromNow(1) ? 1 : 2);
    assert.equal(expectedTimes(med, addDays(today, 1)).length, 2);
  });

  await test('a past dose without a record is "unrecorded", never assumed missed', () => {
    assert.equal(doseState(null, addDays(today, -1), '08:00'), 'unrecorded');
    assert.equal(doseState(null, addDays(today, 1), '08:00'), 'upcoming');
  });

  await test('a time range stays due until its end, then becomes unrecorded', () => {
    const on = (time: string) => at(today, time).getTime();
    assert.equal(doseState(null, today, '13:00', on('12:59'), '15:00'), 'upcoming');
    assert.equal(doseState(null, today, '13:00', on('13:00'), '15:00'), 'due');
    assert.equal(doseState(null, today, '13:00', on('15:00'), '15:00'), 'due');
    assert.equal(doseState(null, today, '13:00', on('15:01'), '15:00'), 'unrecorded');
    assert.equal(doseState(null, today, '13:00', on('14:30'), '13:30'), 'unrecorded');
  });

  await test('a time range is kept in the schedule, needs an end after its start, and old days keep theirs', () => {
    const base = { ...getState().meds['seed-vitd'], dose: '1000', times: ['13:00'] };
    assert.equal(canActivate({ ...base, windowEnds: { '13:00': '12:00' } }), false);
    assert.equal(canActivate({ ...base, windowEnds: { '13:00': '15:00' } }), true);
    const med = activate({ ...base, windowEnds: { '13:00': '15:00' } });
    const tomorrow = addDays(today, 1);
    assert.equal(dosesForDate({ [med.id]: med }, {}, tomorrow)[0].until, '15:00');
    assert.equal(slotLabel('13:00', '15:00'), '13:00–15:00');
    const edited = applyEdit({ ...med, windowEnds: { '13:00': '16:00' } });
    assert.notEqual(edited.schedules, med.schedules);
    assert.equal(dosesForDate({ [edited.id]: edited }, {}, tomorrow)[0].until, '16:00');
  });

  await test('a snoozed dose never becomes due before its time starts', () => {
    const on = (time: string) => at(today, time).getTime();
    const log = { status: 'snoozed' as const, snoozeUntil: on('17:15') } as never;
    assert.equal(doseState(log, today, '20:00', on('17:00')), 'snoozed');
    assert.equal(doseState(log, today, '20:00', on('17:30')), 'upcoming');
    assert.equal(doseState(log, today, '20:00', on('20:00')), 'due');
    assert.equal(doseState(log, today, '13:00', on('20:00')), 'due');
    assert.equal(doseState(log, addDays(today, 1), '13:00', on('20:00')), 'upcoming');
  });

  await test('a time range added while it is open still counts today; one already over does not', () => {
    const med = { ...getState().meds['seed-vitd'], id: 'open-range', confirmed: true, startDate: today, endDate: '', times: ['08:00', '17:00'], windowEnds: { '08:00': '12:00', '17:00': '22:00' } };
    const version = { from: today, fromTime: '20:30', off: false, times: med.times, windowEnds: med.windowEnds, frequency: 'daily' as const, weekdays: [], intervalDays: 2 };
    assert.deepEqual(expectedTimes({ ...med, schedules: [version] }, today), ['17:00']);
    assert.deepEqual(expectedTimes({ ...med, schedules: [version] }, addDays(today, 1)), ['08:00', '17:00']);
  });

  await test('a part of day is a named range and needs no exact time', () => {
    const names = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', anyTime: 'Any time', or: 'or' };
    assert.equal(slotLabel('08:00', '12:00', names), 'Morning');
    assert.equal(slotLabel('17:00', '23:59', names), 'Evening or Night');
    assert.equal(slotLabel('12:00', '23:59', names), 'Afternoon–Night');
    assert.equal(slotLabel('17:00', '23:59'), '17:00–23:59');
    assert.equal(slotLabel('08:00', '12:00'), '08:00–12:00');
    assert.equal(slotLabel('08:00', '11:00', names), '08:00–11:00');
    assert.equal(slotLabel('08:00', null, names), '08:00');
    const on = (time: string) => at(today, time).getTime();
    assert.equal(doseState(null, today, '22:00', on('23:30'), '23:59'), 'due');
    const base = { ...getState().meds['seed-vitd'], dose: '1', times: ['08:00', '17:00'], windowEnds: { '08:00': '12:00', '17:00': '22:00' } };
    assert.equal(canActivate(base), true);
    assert.equal(dayPartOf('17:00', '22:00'), 'evening');
  });

  await test('a dose is optional: no amount shows no leftover unit', () => {
    const base = { ...getState().meds['seed-vitd'], dose: '', unit: 'mg', times: ['21:00'] };
    assert.equal(canActivate(base), true);
    assert.equal(canActivate({ ...base, name: '  ' }), false);
    assert.equal(canActivate({ ...base, times: [] }), false);
    assert.equal(doseLabel('', 'mg', 'en'), '');
    assert.equal(doseLabel('50', 'mg', 'en'), '50 mg');
    assert.equal(doseLabel('50', 'mg', 'ka'), '50 მგ');
    assert.equal(doseLabel('1', 'potion', 'ka'), '1 potion');
  });

  await test('recording a dose stores actual time and a snapshot of name/dose', () => {
    const takenAt = Date.now() - 5 * 60000;
    const log = recordDose(euthyrox, today, '07:00', 'taken', { takenAt });
    assert.equal(log.takenAt, takenAt);
    assert.equal(log.dose, '50');
    assert.equal(getState().doseLogs[`seed-euthyrox|${today}|07:00`].status, 'taken');
  });

  await test('a dose is early or late only beyond 30 minutes, and a time range counts as on time until it ends', () => {
    const time = (hm: string) => at(today, hm).getTime();
    assert.deepEqual(doseTiming(today, '08:00', null, time('08:25')), { kind: 'onTime', minutes: 0 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('07:31')), { kind: 'onTime', minutes: 0 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('09:25')), { kind: 'late', minutes: 85 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('06:45')), { kind: 'early', minutes: 75 });
    assert.deepEqual(doseTiming(today, '09:00', '11:00', time('11:20')), { kind: 'onTime', minutes: 0 });
    assert.deepEqual(doseTiming(today, '09:00', '11:00', time('12:10')), { kind: 'late', minutes: 70 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('08:25'), 10), { kind: 'late', minutes: 25 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('09:25'), 90), { kind: 'onTime', minutes: 0 });
    assert.deepEqual(doseTiming(today, '08:00', null, time('07:59'), 0), { kind: 'early', minutes: 1 });
  });

  await test('a skipped dose keeps its reason, and typed reasons are saved newest first without duplicates', () => {
    const log = recordDose(euthyrox, today, '07:00', 'skipped', { skipReason: '  Left it at work ' });
    assert.equal(log.skipReason, 'Left it at work');
    assert.equal(recordDose(euthyrox, today, '07:00', 'taken', { skipReason: 'ignored' }).skipReason, undefined);
    assert.equal(recordDose(euthyrox, today, '07:00', 'skipped').skipReason, undefined);
    getState().updateSettings({ skipReasons: [] });
    rememberSkipReason('Left it at work');
    rememberSkipReason('Ran out');
    rememberSkipReason('left it at work');
    rememberSkipReason('   ');
    assert.deepEqual(getState().settings.skipReasons, ['left it at work', 'Ran out']);
    forgetSkipReason('Ran out');
    assert.deepEqual(getState().settings.skipReasons, ['left it at work']);
    clearDose(euthyrox, today, '07:00');
  });

  await test('editing a schedule keeps past history on the old times', () => {
    const tenDaysAgo = addDays(today, -10);
    const med: Med = {
      ...getState().meds['seed-iron'],
      name: 'Iron',
      dose: '100',
      times: ['13:00'],
      confirmed: true,
      status: 'active',
      startDate: tenDaysAgo,
      schedules: [{ from: tenDaysAgo, fromTime: '00:00', off: false, times: ['13:00'], frequency: 'daily', weekdays: [], intervalDays: 1 }],
    };
    getState().put('meds', med);
    for (let i = 1; i <= 10; i++) recordDose(med, addDays(today, -i), '13:00', 'taken');
    const before = adherence(getState().meds, getState().doseLogs, tenDaysAgo, addDays(today, -1), med.id);
    const edited = applyEdit({ ...med, times: ['15:00'] });
    getState().put('meds', edited);
    assert.equal(edited.schedules.length, 2);
    assert.deepEqual(expectedTimes(edited, addDays(today, -3)), ['13:00']);
    assert.deepEqual(expectedTimes(edited, addDays(today, 1)), ['15:00']);
    const after = adherence(getState().meds, getState().doseLogs, tenDaysAgo, addDays(today, -1), med.id);
    assert.deepEqual(after, before);
    assert.equal(after.taken, 10);
  });

  await test('iron within 4h of levothyroxine produces an informational warning only', () => {
    const iron = { ...getState().meds['seed-iron'], times: ['09:00'] };
    const warnings = separationWarnings([euthyrox, iron]);
    assert.equal(warnings.length, 1);
    assert.deepEqual(getState().meds['seed-iron'].times, ['15:00']);
  });

  await test('pausing stops future doses and reminders but keeps history; resuming restores them', async () => {
    const paused = pause(getState().meds['seed-iron']);
    getState().put('meds', paused);
    assert.deepEqual(expectedTimes(paused, addDays(today, 1)), []);
    assert.deepEqual(expectedTimes(paused, addDays(today, -3)), ['13:00']);
    await syncNotifications();
    assert.ok(!medIds().some((k) => k.includes('seed-iron')));
    const resumed = resume(paused);
    getState().put('meds', resumed);
    await syncNotifications();
    assert.ok(medIds().includes('med:seed-iron:daily:15:00'));
  });

  await test('weekday schedules map to iOS weekday numbers (Sunday = 1)', async () => {
    const med = activate({ ...getState().meds['seed-vitb'], dose: '1', times: ['09:30'], frequency: 'weekdays', weekdays: [0, 6] });
    getState().put('meds', med);
    await syncNotifications();
    assert.equal(N.scheduled.get('med:seed-vitb:w0:09:30')!.trigger.weekday, 2);
    assert.equal(N.scheduled.get('med:seed-vitb:w6:09:30')!.trigger.weekday, 1);
    assert.equal(expectedTimes(med, addDays(today, (7 - weekdayOf(today) + 2) % 7 || 7)).length, 0);
  });

  await test('every-N-days schedules use dated reminders only on matching days', async () => {
    const med = activate({ ...getState().meds['seed-creatine'], dose: '3', times: ['23:59'], frequency: 'interval', intervalDays: 3, startDate: today });
    getState().put('meds', med);
    await syncNotifications();
    const ids = medIds().filter((k) => k.includes('seed-creatine'));
    assert.ok(ids.length >= 4 && ids.length <= 6, `got ${ids.length}`);
    for (const id of ids) {
      const date = id.split(':')[2];
      assert.equal((Date.parse(date) - Date.parse(today)) / 86400000 % 3, 0);
      assert.equal(N.scheduled.get(id)!.trigger.type, 'date');
    }
  });

  await test('notification "Taken" action records the dose for the delivered date', async () => {
    const delivered = new Date();
    delivered.setHours(7, 0, 5, 0);
    getState().remove('doseLogs', `seed-euthyrox|${today}|07:00`);
    await handleResponse({
      actionIdentifier: 'TAKE',
      notification: { date: delivered.getTime(), request: { identifier: 'med:seed-euthyrox:daily:07:00', content: { data: { kind: 'dose', medId: 'seed-euthyrox', time: '07:00' } } } },
    });
    assert.equal(getState().doseLogs[`seed-euthyrox|${today}|07:00`].status, 'taken');
  });

  await test('snooze schedules a one-off reminder that survives a full re-sync', async () => {
    const until = await snoozeDose(getState().meds['seed-iron'], today, '15:00', 10);
    assert.ok(until > Date.now());
    assert.equal(getState().doseLogs[`seed-iron|${today}|15:00`].status, 'snoozed');
    await syncNotifications();
    assert.ok(N.scheduled.has(`snooze:seed-iron|${today}|15:00`));
  });

  await test('habit streaks and social reduction targets', () => {
    const h = getState().habits['hb-sleep'];
    getState().put('habits', { ...h, createdAt: Date.now() - 10 * 86400000 });
    for (let i = 1; i <= 3; i++) setHabit(h, addDays(today, -i), { done: true });
    assert.equal(habitStreak(getState().habits['hb-sleep'], getState().habitLogs, today).current, 3);
    const s = { ...getState().settings, socialStartDate: today, socialBaselineMin: 300, socialGoalMin: 120 };
    assert.equal(socialTargetFor(s, today).target, 255);
    assert.equal(socialTargetFor(s, addDays(today, 21)).target, 120);
    assert.equal(socialTargetFor(s, addDays(today, 29)).target, 120);
    assert.equal(socialTargetFor(s, addDays(today, 29)).day, 30);
  });

  await test('focus session that ended while the app was closed is logged once', () => {
    startFocus('report');
    const timer = getState().settings.focusTimer;
    getState().updateSettings({ focusTimer: { ...timer, endsAt: Date.now() - 1000, phaseStartedAt: Date.now() - 25 * 60000 } });
    assert.equal(reconcileFocus(), 'focus');
    assert.equal(reconcileFocus(), null);
    const sessions = Object.values(getState().focusSessions);
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].minutes, 25);
    assert.equal(sessions[0].task, 'report');
    assert.equal(getState().settings.focusTimer.phase, 'break');
  });

  await test('backup round-trips and rejects foreign files', () => {
    const backup = buildBackup();
    const parsed = parseBackup(JSON.stringify(backup));
    assert.ok(parsed);
    assert.deepEqual(Object.keys(parsed!.collections.doseLogs).sort(), Object.keys(getState().doseLogs).sort());
    assert.equal(parseBackup('{"hello":1}'), null);
    assert.equal(parseBackup('not json'), null);
    assert.equal(parseBackup(JSON.stringify({ ...backup, collections: { meds: [{ name: 'no id' }] } })), null);
  });

  await test('a time range adds a last reminder that disappears once the dose is recorded', async () => {
    assert.equal(lastCallTime('13:00', '15:00'), '14:30');
    assert.equal(lastCallTime('13:00', '13:40'), '13:20');
    const med = activate({ ...getState().meds['seed-vitd'], id: 'range-med', dose: '1000', times: ['13:00'], windowEnds: { '13:00': '15:00' }, frequency: 'daily', endDate: '', remindersEnabled: true });
    getState().put('meds', med);
    const tomorrow = addDays(today, 1);
    const id = `med:range-med:${tomorrow}:13:00:last`;
    await syncNotifications();
    assert.ok(N.scheduled.has('med:range-med:daily:13:00'));
    assert.ok(N.scheduled.has(id));
    const fires = new Date(N.scheduled.get(id)!.trigger.date);
    assert.equal(`${fires.getHours()}:${fires.getMinutes()}`, '14:30');
    assert.ok(String(N.scheduled.get(id)!.content.body).includes('15:00'));
    recordDose(med, tomorrow, '13:00', 'taken');
    await syncNotifications();
    assert.equal(N.scheduled.has(id), false);
    clearDose(med, tomorrow, '13:00');
    await syncNotifications();
    assert.ok(N.scheduled.has(id));
    getState().remove('meds', 'range-med');
    await syncNotifications();
    assert.equal(N.scheduled.has(id), false);
  });

  await test('a dose marked before its time gets no reminder today, and the daily one returns afterwards', async () => {
    const time = hoursFromNow(1);
    if (time < timeOf(new Date())) return;
    const med = activate({ ...getState().meds['seed-vitd'], id: 'early-med', dose: '1', times: [time], frequency: 'daily', endDate: '', remindersEnabled: true });
    getState().put('meds', med);
    await syncNotifications();
    assert.ok(N.scheduled.has(`med:early-med:daily:${time}`));
    recordDose(med, today, time, 'taken', { takenAt: Date.now() });
    await syncNotifications();
    const ids = medIds().filter((k) => k.startsWith('med:early-med:'));
    assert.equal(ids.includes(`med:early-med:daily:${time}`), false);
    assert.equal(ids.some((k) => k.includes(today)), false);
    assert.ok(ids.includes(`med:early-med:${addDays(today, 1)}:${time}`));
    assert.equal(ids.length, 7);
    clearDose(med, today, time);
    await syncNotifications();
    assert.ok(N.scheduled.has(`med:early-med:daily:${time}`));
    getState().remove('meds', 'early-med');
    await syncNotifications();
  });

  await test('muting a module removes its reminders and unmuting brings them back', async () => {
    const med = activate({ ...getState().meds['seed-vitd'], id: 'mute-med', dose: '1', times: ['13:00'], frequency: 'daily', endDate: '', remindersEnabled: true });
    getState().put('meds', med);
    await syncNotifications();
    assert.ok(N.scheduled.has('med:mute-med:daily:13:00'));
    getState().updateSettings({ mutedNotifications: ['meds'] });
    await syncNotifications();
    assert.deepEqual(medIds(), []);
    getState().updateSettings({ mutedNotifications: [] });
    await syncNotifications();
    assert.ok(N.scheduled.has('med:mute-med:daily:13:00'));
    getState().remove('meds', 'mute-med');
    await syncNotifications();
  });

  await test('an any-time dose has one reminder at its own time and no start-of-day one', async () => {
    const med = activate({ ...getState().meds['seed-vitd'], id: 'any-med', dose: '1', times: ['00:00'], windowEnds: { '00:00': '23:59' }, remindAt: '21:15', frequency: 'daily', endDate: '', remindersEnabled: true });
    getState().put('meds', med);
    const tomorrow = addDays(today, 1);
    const id = `med:any-med:${tomorrow}:00:00:last`;
    await syncNotifications();
    assert.deepEqual(medIds().filter((k) => k.startsWith('med:any-med:') && !k.endsWith(':last')), []);
    const fires = new Date(N.scheduled.get(id)!.trigger.date);
    assert.equal(`${fires.getHours()}:${fires.getMinutes()}`, '21:15');
    assert.equal(slotLabel('00:00', '23:59', { morning: 'm', afternoon: 'a', evening: 'e', night: 'n', anyTime: 'any' }), 'any');
    assert.equal(doseTiming(today, '00:00', '23:59', at(today, '23:50').getTime()).kind, 'onTime');
    recordDose(med, tomorrow, '00:00', 'taken');
    await syncNotifications();
    assert.equal(N.scheduled.has(id), false);
    getState().remove('meds', 'any-med');
    await syncNotifications();
  });

  await test('habit reminders stop after three idle days and leave one paused notice', async () => {
    getState().put('habits', { ...getState().habits['hb-sleep'], id: 'idle-h', name: 'Idle', reminder: '05:43', reminderDays: [], archived: false });
    await syncNotifications();
    const cutoff = Date.now() + 3 * 86400000;
    const habitFires = [...N.scheduled]
      .filter(([k]) => k.startsWith('habit:idle-h'))
      .map(([, n]) => new Date(n.trigger.date).getTime());
    assert.ok(habitFires.length >= 2);
    assert.ok(habitFires.every((ms) => ms > Date.now() && ms <= cutoff));
    const notice = N.scheduled.get('idle:paused')!;
    assert.ok(new Date(notice.trigger.date).getTime() > cutoff);
    assert.equal((notice.content.data as { kind: string }).kind, 'idle');
    assert.ok(N.scheduled.has('med:seed-euthyrox:daily:07:00'));
    getState().remove('habits', 'idle-h');
  });

  await test('a sync while the app stays closed counts idle days from the last open, not from now', async () => {
    getState().put('habits', { ...getState().habits['hb-sleep'], id: 'idle-h', name: 'Idle', reminder: '05:43', reminderDays: [], archived: false });
    const opened = Date.now() - 2 * 86400000;
    getState().updateSettings({ lastOpenedAt: opened });
    await syncNotifications();
    const cutoff = opened + 3 * 86400000;
    const habitFires = [...N.scheduled]
      .filter(([k]) => k.startsWith('habit:idle-h'))
      .map(([, n]) => new Date(n.trigger.date).getTime());
    assert.ok(habitFires.every((ms) => ms <= cutoff));
    assert.ok(new Date(N.scheduled.get('idle:paused')!.trigger.date).getTime() > cutoff);
    getState().updateSettings({ lastOpenedAt: Date.now() - 4 * 86400000 });
    await syncNotifications();
    assert.equal([...N.scheduled.keys()].filter((k) => k.startsWith('habit:idle-h') || k.startsWith('idle:')).length, 0);
    assert.ok(N.scheduled.has('med:seed-euthyrox:daily:07:00'));
    getState().updateSettings({ lastOpenedAt: undefined });
    getState().remove('habits', 'idle-h');
  });

  await test('reminders due at the same minute arrive as one notification', async () => {
    const base = { ...getState().meds['seed-vitd'], frequency: 'daily' as const, endDate: '', remindersEnabled: true, windowEnds: {} };
    const a = activate({ ...base, id: 'grp-a', name: 'Alpha', dose: '1', times: ['05:41'] });
    const b = activate({ ...base, id: 'grp-b', name: 'Beta', dose: '2', times: ['05:41'] });
    getState().put('meds', a);
    getState().put('meds', b);
    getState().put('habits', { ...getState().habits['hb-sleep'], id: 'grp-h', name: 'Gamma', reminder: '05:41', reminderDays: [], archived: false });
    await syncNotifications();
    const ids = [...N.scheduled.keys()].filter((k) => k.includes('05:41') || k.startsWith('habit:grp-h'));
    assert.ok(ids.every((k) => k.startsWith('group:')));
    const group = N.scheduled.get(`group:${addDays(today, 1)}:05:41`)!;
    assert.equal(group.trigger.type, 'date');
    assert.ok(String(group.content.title).includes('3'));
    assert.deepEqual(String(group.content.body).split('\n').sort(), ['Alpha — 1 ' + localizeMedUnit(a.unit, getState().settings.language), 'Beta — 2 ' + localizeMedUnit(b.unit, getState().settings.language), 'Gamma'].map((x) => x.trim()).sort());

    getState().remove('habits', 'grp-h');
    await syncNotifications();
    const meds = N.scheduled.get('group:daily:05:41')!;
    assert.equal((meds.content.data as { kind: string }).kind, 'doseGroup');
    assert.equal(meds.content.categoryIdentifier, 'doseGroup');
    const tomorrow = addDays(today, 1);
    await handleResponse({
      actionIdentifier: 'TAKE_ALL',
      notification: { date: at(tomorrow, '05:41').getTime(), request: { identifier: 'group:daily:05:41', content: { data: meds.content.data as Record<string, unknown> } } },
    });
    assert.equal(getState().doseLogs[`grp-a|${tomorrow}|05:41`].status, 'taken');
    assert.equal(getState().doseLogs[`grp-b|${tomorrow}|05:41`].status, 'taken');
    getState().remove('doseLogs', `grp-a|${tomorrow}|05:41`, `grp-b|${tomorrow}|05:41`);

    const weekday = activate({ ...base, id: 'grp-w', name: 'Weekly', dose: '1', times: ['05:41'], frequency: 'weekdays', weekdays: [weekdayOf(tomorrow)] });
    getState().put('meds', weekday);
    await syncNotifications();
    const tomorrowGroup = N.scheduled.get(`group:${tomorrow}:05:41`)!;
    assert.ok(String(tomorrowGroup.content.body).includes('Weekly'));
    assert.ok(String(tomorrowGroup.content.title).includes('3'));
    const dayAfter = N.scheduled.get(`group:${addDays(today, 2)}:05:41`)!;
    assert.equal(String(dayAfter.content.body).includes('Weekly'), false);
    assert.equal(N.scheduled.has('group:daily:05:41'), false);

    getState().remove('meds', 'grp-a', 'grp-b', 'grp-w');
    await syncNotifications();
    assert.equal([...N.scheduled.keys()].some((k) => k.startsWith('group:')), false);
  });

  await test('home reminders stay until done, and a timed one gets its own notification', async () => {
    const now = at(today, '22:30').getTime();
    assert.deepEqual(whenOptions(now, null), ['none', 'tomorrowMorning', 'custom']);
    assert.ok(whenOptions(at(today, '10:00').getTime(), 5).includes('keep'));
    assert.equal(remindTime('tomorrowMorning', now, '07:00', null), at(addDays(today, 1), '09:00').getTime());
    assert.equal(remindTime('custom', now, '07:00', null), at(addDays(today, 1), '07:00').getTime());
    assert.equal(remindTime('custom', now, '23:15', null), at(today, '23:15').getTime());
    assert.equal(remindTime('keep', now, '07:00', 123), 123);
    assert.equal(remindTime('none', now, '07:00', 123), null);

    assert.equal(saveReminder(blankReminder(), '   ', null), null);
    const plain = saveReminder(blankReminder(), ' Buy flowers ', null)!;
    const later = Date.now() + 3 * 3600000;
    const timed = saveReminder(blankReminder(), 'Call the plumber', later)!;
    assert.equal(plain.text, 'Buy flowers');
    assert.deepEqual(activeReminders(getState().reminders).map((r) => r.id), [timed.id, plain.id]);
    await syncNotifications();
    assert.equal(N.scheduled.has(`reminder:${plain.id}`), false);
    const note = [...N.scheduled.entries()].find(([k, v]) => k.startsWith('reminder:') || String(v.content.body).includes('Call the plumber'))!;
    assert.ok(String(note[1].content.body).includes('Call the plumber'));

    await handleResponse({
      actionIdentifier: 'DONE',
      notification: { date: later, request: { identifier: `reminder:${timed.id}`, content: { data: { kind: 'reminder', reminderId: timed.id } } } },
    });
    assert.notEqual(getState().reminders[timed.id].doneAt, null);
    assert.deepEqual(activeReminders(getState().reminders).map((r) => r.id), [plain.id]);
    assert.deepEqual(homeReminders(getState().reminders, Date.now()).map((r) => r.id), [timed.id, plain.id]);
    assert.deepEqual(homeReminders(getState().reminders, Date.now() + 2 * 86400000).map((r) => r.id), [plain.id]);
    toggleReminder(plain.id);
    toggleReminder(plain.id);
    assert.equal(getState().reminders[plain.id].doneAt, null);
    await syncNotifications();
    assert.equal([...N.scheduled.keys()].some((k) => k.startsWith('reminder:')), false);

    deleteReminder(plain.id);
    deleteReminder(timed.id);
    assert.equal(activeReminders(getState().reminders).length, 0);
  });

  await test('a lock-screen reminder stays presented, comes back if cleared, and leaves when done', async () => {
    const pin = saveReminder(blankReminder(), 'Water the plants', null, true)!;
    const id = `pin:${pin.id}`;
    await syncNotifications();
    assert.ok(N.presented.has(id));
    assert.equal(N.presentedBody.get(id), 'Water the plants');
    await N.dismissNotificationAsync(id);
    await syncNotifications();
    assert.ok(N.presented.has(id));
    saveReminder(getState().reminders[pin.id], 'Water the big plants', null, true);
    await syncNotifications();
    assert.equal(N.presentedBody.get(id), 'Water the big plants');
    toggleReminder(pin.id);
    await syncNotifications();
    assert.equal(N.presented.has(id), false);
    const plain = saveReminder(blankReminder(), 'Not pinned', null)!;
    await syncNotifications();
    assert.equal(N.presented.has(`pin:${plain.id}`), false);
    deleteReminder(pin.id);
    deleteReminder(plain.id);
  });

  await test('times keep the time zone they were recorded in, so travel does not shift them', async () => {
    const ahead = tzOffset() + 120;
    const wall = at(today, '07:05').getTime();
    const log = { ...recordDose(getState().meds['seed-euthyrox'], today, '06:10', 'taken', { takenAt: wall - 120 * 60000 }), tz: ahead };
    assert.equal(timeOf(takenLocal(log)!), '07:05');
    assert.equal(doseTiming(today, '07:00', null, takenLocal(log)!).kind, 'onTime');
    assert.equal(recordDose(getState().meds['seed-euthyrox'], today, '06:10', 'taken').tz, tzOffset());
    getState().remove('doseLogs', log.id);
    assert.equal(asRecorded(wall, undefined), wall);

    assert.equal(legacyTz(Date.UTC(2026, 10, 25, 21, 59)), 240);
    assert.equal(legacyTz(Date.UTC(2026, 10, 25, 22, 0)), 120);
    const stamped = stampLegacyTimeZones({
      doseLogs: { a: { id: 'a', medId: 'm', date: '2026-11-20', time: '09:00', status: 'taken', takenAt: Date.UTC(2026, 10, 20, 5), snoozeUntil: null, medName: '', dose: '', unit: '', recordedAt: 0 }, b: { id: 'b', medId: 'm', date: '2026-11-27', time: '09:00', status: 'taken', takenAt: Date.UTC(2026, 10, 27, 7), snoozeUntil: null, medName: '', dose: '', unit: '', recordedAt: 0, tz: 60 } },
      urgeLogs: {},
      focusSessions: {},
      reminders: { r: { id: 'r', text: 'x', remindAt: null, doneAt: null, createdAt: Date.UTC(2026, 10, 26, 8) } },
    });
    assert.deepEqual(stamped.doseLogs.map((l) => [l.id, l.tz]), [['a', 240]]);
    assert.deepEqual(stamped.reminders.map((r) => r.tz), [120]);

    const reminder = { ...blankReminder(), text: 'Pharmacy', remindAt: wall - 120 * 60000, tz: ahead };
    assert.equal(timeOf(remindLocal(reminder)!), '07:05');
    const kept = saveReminder(reminder, 'Pharmacy!', reminder.remindAt)!;
    assert.equal(kept.tz, ahead);
    const moved = saveReminder(kept, 'Pharmacy!', wall + 3600000)!;
    assert.equal(moved.tz, tzOffset(wall + 3600000));
    deleteReminder(moved.id);
  });

  await test('old ski goals and the season date move into one preparation, without touching entries', () => {
    const settings = { ...getState().settings, language: 'en' as const, skiSeasonDate: '2026-12-20', prepsMigrated: false };
    const goal = { id: 'ski-bal-left', area: 'balance' as const, title: 'Stand', unit: 's', target: 60, higherIsBetter: true, createdAt: 1 };
    const moved = migrateToPreps({ [goal.id]: goal }, {}, settings)!;
    assert.deepEqual(moved.preps.map((p) => [p.id, p.name, p.date]), [[LEGACY_PREP_ID, 'Ski season', '2026-12-20']]);
    assert.deepEqual(moved.goals, [{ ...goal, prepId: LEGACY_PREP_ID }]);
    const preps = { [LEGACY_PREP_ID]: moved.preps[0] };
    const done = { ...settings, prepsMigrated: true };
    assert.equal(migrateToPreps({ [goal.id]: moved.goals[0] }, preps, done), null);
    assert.equal(migrateToPreps({}, {}, done), null);
    assert.equal(migrateToPreps({}, {}, { ...settings, skiSeasonDate: '' }), null);
    assert.equal(migrateToPreps({}, {}, settings)!.preps.length, 1);
    const late = migrateToPreps({ [goal.id]: goal }, preps, done)!;
    assert.equal(late.preps.length, 0);
    assert.equal(late.goals[0].prepId, LEGACY_PREP_ID);
  });

  await test('preparations sort upcoming first, then undated, then finished', () => {
    const p = (id: string, date: string) => ({ id, name: id, date, createdAt: 1 });
    const sorted = sortPreps([p('old', addDays(today, -5)), p('none', ''), p('far', addDays(today, 30)), p('near', addDays(today, 2))], today);
    assert.deepEqual(sorted.map((x) => x.id), ['near', 'far', 'none', 'old']);
  });

  await test('a preparation counts done activity days this week and in total, linked activities only', () => {
    const base = { title: 'Board', kind: 'balance' as const, weekday: 0, date: null, time: '', duration: 10, optional: false, notes: '', exerciseIds: [], archived: false, createdAt: 1 };
    const activities = { a: { ...base, id: 'a', prepId: 'p' }, b: { ...base, id: 'b' }, gone: { ...base, id: 'gone', prepId: 'p', archived: true } };
    const log = (activityId: string, date: string, status: 'done' | 'skipped' = 'done') => ({ id: `${activityId}|${date}`, activityId, date, status, workoutId: null, at: 1 });
    const logs = Object.fromEntries(
      [log('a', today), log('a', addDays(today, -30)), log('a', addDays(today, -31), 'skipped'), log('b', today), log('gone', addDays(today, -40))].map((l) => [l.id, l]),
    );
    assert.deepEqual(prepSessions(activities, logs, 'p', today), { week: 1, total: 3, linked: 1 });
    assert.deepEqual(prepSessions(activities, logs, 'other', today), { week: 0, total: 0, linked: 0 });
  });

  console.log(results.join('\n'));
}

void main();
