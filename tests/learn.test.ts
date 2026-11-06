import assert from 'node:assert/strict';

import { putDocs, putMeta } from '@/lib/db';
import { DEFAULT_SETTINGS, TRADING_TOPIC_ID } from '@/lib/seed';

async function main() {
  putMeta('settings', { ...DEFAULT_SETTINGS, language: 'en', onboarded: true, focusPresetsSeeded: true, learnTopicsSeeded: false });
  putDocs('learnSessions', [{ id: 'old-session', date: '2026-10-01', minutes: 40, topic: 'Candles', notes: '', createdAt: 1 }]);
  putDocs('resources', [{ id: 'old-resource', title: 'Trading book', url: '', notes: '', done: false, createdAt: 1 }]);
  putDocs('concepts', [{ id: 'old-concept', title: 'Risk/reward', notes: '', understood: false, createdAt: 1 }]);
  const med = { product: '', kind: 'supplement', dose: '', instructions: '', meal: 'any', times: [], frequency: 'daily', weekdays: [], intervalDays: 2, schedules: [], startDate: '', endDate: '', doctor: '', notes: '', remindersEnabled: true, snoozeMin: 15, createdAt: 1, order: 0 };
  putDocs('meds', [
    { ...med, id: 'seed-iron', name: 'Iron', unit: 'mg', status: 'draft', confirmed: false, seedHint: 'iron' },
    { ...med, id: 'seed-euthyrox', name: 'Euthyrox', unit: 'mcg', dose: '50', times: ['07:00'], status: 'active', confirmed: true, seedHint: 'euthyrox' },
  ]);

  const { getState } = await import('@/lib/store');
  const { saveLearnSession } = await import('@/lib/domain');
  const s = getState();

  const names = Object.values(s.learnTopics).map((t) => t.name);
  assert.deepEqual(names.sort(), ['English', 'Programming', 'Reading', 'Trading']);
  assert.equal(s.learnTopics[TRADING_TOPIC_ID].journal, true);
  assert.equal(s.learnSessions['old-session'].topicId, TRADING_TOPIC_ID);
  assert.equal(s.resources['old-resource'].topicId, TRADING_TOPIC_ID);
  assert.equal(s.concepts['old-concept'].topicId, TRADING_TOPIC_ID);
  assert.equal(s.settings.learnTopicsSeeded, true);
  console.log('PASS existing learning data moves into the Trading topic and starter topics are added');

  assert.equal(s.meds['seed-iron'], undefined);
  assert.equal(s.meds['seed-euthyrox'].status, 'active');
  assert.equal(s.settings.legacyDraftsRemoved, true);
  console.log('PASS old pre-filled medication drafts are removed, confirmed ones are kept');

  saveLearnSession('lt-english', 25, 'Past tense', '');
  const saved = Object.values(getState().learnSessions).find((x) => x.topic === 'Past tense');
  assert.equal(saved?.topicId, 'lt-english');
  assert.equal(saved?.minutes, 25);
  console.log('PASS a study session is saved under its topic');

  const { habitFromSuggestion } = await import('@/lib/seed');
  getState().put('habits', habitFromSuggestion('hb-water', 'en', 0)!, { ...habitFromSuggestion('hb-sleep', 'en', 1)!, name: 'Bed by 23:00' });
  getState().updateSettings({ language: 'ka' });
  assert.equal(getState().habits['hb-water'].name, 'საკმარისი წყლის დალევა');
  assert.equal(getState().habits['hb-water'].unit, 'ჭიქა');
  assert.equal(getState().habits['hb-sleep'].name, 'Bed by 23:00');
  assert.equal(getState().learnTopics['lt-english'].name, 'ინგლისური');
  getState().updateSettings({ language: 'en' });
  assert.equal(getState().habits['hb-water'].name, 'Drink enough water');
  console.log('PASS switching language translates untouched starter items and keeps renamed ones');
}

void main().catch((e) => {
  console.error(`FAIL ${(e as Error).message}`);
  process.exitCode = 1;
});
