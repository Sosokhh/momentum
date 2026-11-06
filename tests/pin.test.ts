import assert from 'node:assert/strict';

import { checkPin, clearPin, hasPin, setPin, validPin } from '@/lib/pin';
import { getState } from '@/lib/store';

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

async function main() {
  await test('PIN is stored salted and hashed, never in plain text, and checks correctly', async () => {
    assert.equal(validPin('12'), false);
    assert.equal(validPin('12a4'), false);
    assert.equal(validPin('1234567'), false);
    await setPin('2580');
    const s = getState().settings;
    assert.equal(hasPin(), true);
    assert.equal(s.appLock, true);
    assert.equal(s.pinLength, 4);
    assert.notEqual(s.pinHash, '2580');
    assert.ok(!JSON.stringify(s).includes('2580'));
    assert.equal(s.pinSalt.length, 32);
    assert.equal(await checkPin('2580'), true);
    assert.equal(await checkPin('0000'), false);
  });

  await test('the same PIN set twice gets a different salt and hash', async () => {
    const before = getState().settings.pinHash;
    await setPin('2580');
    assert.notEqual(getState().settings.pinHash, before);
    assert.equal(await checkPin('2580'), true);
  });

  await test('turning the PIN off clears the lock and Face ID', async () => {
    getState().updateSettings({ lockBiometric: true });
    clearPin();
    const s = getState().settings;
    assert.equal(hasPin(), false);
    assert.equal(s.appLock, false);
    assert.equal(s.lockBiometric, false);
    assert.equal(await checkPin('2580'), false);
  });

  console.log(results.join('\n'));
}

void main();
