import assert from 'node:assert/strict';

import { todayKey } from '@/lib/dates';
import { getState } from '@/lib/store';

const s = getState();
assert.equal(s.meds['seed-euthyrox'].status, 'active');
assert.equal(s.meds['seed-euthyrox'].dose, '50');
assert.equal(s.meds['seed-iron'].schedules.length >= 2, true);
assert.equal(s.doseLogs[`seed-euthyrox|${todayKey()}|07:00`].status, 'taken');
assert.equal(Object.values(s.doseLogs).filter((l) => l.medId === 'seed-iron' && l.status === 'taken').length, 10);
assert.equal(Object.values(s.focusSessions).length, 1);
assert.equal(Object.values(s.meds).length, 5);
console.log('PASS data survives an app restart (fresh process, same database)');
