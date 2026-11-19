import assert from 'node:assert/strict';

import { buildBackup, parseBackup } from '@/lib/backup';
import { at, todayKey } from '@/lib/dates';
import { kindFromName, savingFields, savings, cleanDays, addCustomTrigger, intensityLevel, nextMilestone, peakBucket, bestStreakMs, blankRecovery, bucketCounts, deleteRecovery, logsFor, logUrge, resistedCount, splitDuration, startFrom, streakStart, triggerCounts } from '@/lib/recovery';
import { getState } from '@/lib/store';

const DAY = 86400000;

async function main() {
  const now = Date.now();
  const rec = { ...blankRecovery(0), name: 'Test', startedAt: now - 20 * DAY };
  getState().put('recoveries', rec);

  logUrge(rec, { relapse: false, intensity: 7, triggers: ['stress', 'lateNight'], note: ' after work ', at: now - 15 * DAY });
  logUrge(rec, { relapse: true, intensity: 9, triggers: ['stress'], note: '', at: now - 12 * DAY });
  logUrge(rec, { relapse: false, intensity: 4, triggers: ['boredom'], note: '', at: now - 2 * DAY });
  const logs = logsFor(getState().urgeLogs, rec.id);

  assert.equal(logs.length, 3);
  assert.equal(logs[0].at, now - 2 * DAY);
  assert.equal(logs[2].note, 'after work');
  assert.equal(streakStart(rec, logs), now - 12 * DAY);
  assert.equal(splitDuration(now - streakStart(rec, logs)).days, 12);
  assert.equal(splitDuration(bestStreakMs(rec, logs, now)).days, 12);
  assert.equal(resistedCount(logs), 2);
  assert.deepEqual(triggerCounts(logs)[0], { trigger: 'stress', count: 2 });
  assert.equal(Object.values(bucketCounts(logs)).reduce((a, b) => a + b, 0), 3);
  console.log('PASS a slip restarts the streak, keeps the best one and counts triggers');

  const longer = { ...rec, startedAt: now - 40 * DAY };
  assert.equal(splitDuration(bestStreakMs(longer, logs, now)).days, 28);
  const earlier = { ...rec, startedAt: now - 10 * DAY };
  assert.equal(streakStart(earlier, logs), now - 10 * DAY);
  console.log('PASS slips before the start date are ignored');

  assert.equal(startFrom(todayKey(), now), now);
  assert.equal(startFrom('2026-01-05', now), at('2026-01-05', '00:00').getTime());
  console.log('PASS a past start date counts from that midnight, today counts from now');

  const parsed = parseBackup(JSON.stringify(buildBackup()));
  assert.ok(parsed);
  assert.equal(Object.keys(parsed!.collections.urgeLogs).length, 3);
  assert.ok(parsed!.collections.recoveries[rec.id]);
  console.log('PASS recovery data is part of the backup');

  assert.equal(addCustomTrigger(getState().recoveries[rec.id], ' Mirror '), 'Mirror');
  assert.equal(addCustomTrigger(getState().recoveries[rec.id], 'mirror'), 'Mirror');
  assert.equal(addCustomTrigger(getState().recoveries[rec.id], '  '), null);
  assert.deepEqual(getState().recoveries[rec.id].customTriggers, ['Mirror']);
  logUrge(getState().recoveries[rec.id], { relapse: false, intensity: 3, triggers: ['Mirror', 'boredom'], note: '' });
  assert.equal(triggerCounts(logsFor(getState().urgeLogs, rec.id)).find((x) => x.trigger === 'Mirror')?.count, 1);
  console.log('PASS your own triggers are saved once and counted with the built-in ones');

  assert.deepEqual(nextMilestone(0), { from: 0, to: 1 });
  assert.deepEqual(nextMilestone(8), { from: 7, to: 14 });
  assert.deepEqual(nextMilestone(30), { from: 30, to: 60 });
  assert.deepEqual(nextMilestone(400), { from: 365, to: 730 });
  assert.equal(intensityLevel(2), 'mild');
  assert.equal(intensityLevel(6), 'medium');
  assert.equal(intensityLevel(9), 'strong');
  assert.equal(peakBucket([]), null);
  console.log('PASS milestones, strength levels and the busiest time of day');

  const all = logsFor(getState().urgeLogs, rec.id);
  assert.equal(cleanDays(rec, all, now), 19);
  assert.deepEqual(savings({ ...rec, perDay: { money: 8, count: 15, unit: 'cigarettes' } }, all, now), { money: 152, minutes: 0, count: 285 });
  assert.deepEqual(savings({ ...rec, perDay: { minutes: 30 } }, all, now), { money: 0, minutes: 570, count: 0 });
  assert.deepEqual(savings(rec, all, now), { money: 0, minutes: 0, count: 0 });
  console.log('PASS savings count every clean day and skip slip days');

  const names = [{ smoking: 'სიგარეტი', skinPicking: 'სახის წვალება', nailBiting: 'ფრჩხილების კვნეტა', adult: 'ზრდასრულთა კონტენტი', alcohol: 'ალკოჰოლი', socialMedia: 'სოციალური ქსელები', gambling: 'აზარტული თამაშები', sugar: 'შაქარი' }, { smoking: 'Smoking', skinPicking: 'Skin picking', nailBiting: 'Nail biting', adult: 'Adult content', alcohol: 'Alcohol', socialMedia: 'Social media', gambling: 'Gambling', sugar: 'Sugar' }];
  assert.equal(kindFromName('სიგარეტი (test)', names), 'smoking');
  assert.equal(kindFromName('Skin picking', names), 'skinPicking');
  assert.equal(kindFromName('Coffee', names), undefined);
  assert.deepEqual(savingFields('skinPicking'), ['minutes']);
  assert.deepEqual(savingFields(undefined), ['money', 'minutes', 'count']);
  assert.deepEqual(savings({ ...rec, perDay: { count: 15, unitPrice: 0.4 } }, all, now), { money: 19 * 6, minutes: 0, count: 285 });
  console.log('PASS habit kinds are detected by name and smoking money comes from the price per cigarette');

  deleteRecovery(rec.id);
  assert.equal(getState().recoveries[rec.id], undefined);
  assert.equal(Object.keys(getState().urgeLogs).length, 0);
  console.log('PASS deleting an item removes its records');
}

void main().catch((e) => {
  console.error(`FAIL ${(e as Error).message}`);
  process.exitCode = 1;
});
