import { createHash, randomBytes } from 'node:crypto';

export enum CryptoDigestAlgorithm {
  SHA256 = 'SHA-256',
}

export async function digestStringAsync(_algorithm: CryptoDigestAlgorithm, data: string): Promise<string> {
  return createHash('sha256').update(data).digest('hex');
}

export function getRandomBytes(count: number): Uint8Array {
  return new Uint8Array(randomBytes(count));
}
