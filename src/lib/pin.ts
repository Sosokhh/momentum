import * as Crypto from 'expo-crypto';

import { getState } from './store';

export const PIN_MIN = 4;
export const PIN_MAX = 6;
export const MAX_TRIES = 5;
export const COOLDOWN_MS = 30000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export function validPin(pin: string): boolean {
  return /^\d+$/.test(pin) && pin.length >= PIN_MIN && pin.length <= PIN_MAX;
}

export async function setPin(pin: string): Promise<void> {
  if (!validPin(pin)) throw new Error('invalid pin');
  const salt = toHex(Crypto.getRandomBytes(16));
  const pinHash = await hashPin(pin, salt);
  getState().updateSettings({ pinHash, pinSalt: salt, pinLength: pin.length, appLock: true });
}

export async function checkPin(pin: string): Promise<boolean> {
  const { pinHash, pinSalt } = getState().settings;
  if (!pinHash) return false;
  return (await hashPin(pin, pinSalt)) === pinHash;
}

export function clearPin(): void {
  getState().updateSettings({ pinHash: '', pinSalt: '', pinLength: 4, appLock: false, lockBiometric: false, lockedTools: [] });
}

export function hasPin(): boolean {
  return getState().settings.pinHash !== '';
}
