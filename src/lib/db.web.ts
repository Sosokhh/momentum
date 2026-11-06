import { COLLECTION_NAMES, type CollectionName } from './types';

const SCHEMA_VERSION = 1;
const PREFIX = 'momentum:';

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(PREFIX + key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) globalThis.localStorage?.removeItem(PREFIX + key);
    else globalThis.localStorage?.setItem(PREFIX + key, value);
  } catch {
    return;
  }
}

type Raw = Record<string, Record<string, unknown>>;

function loadCol(col: string): Record<string, unknown> {
  const text = read(`docs:${col}`);
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export function loadDocs(): Raw {
  return Object.fromEntries(COLLECTION_NAMES.map((n) => [n, loadCol(n)]));
}

export function putDoc(col: CollectionName, id: string, data: unknown) {
  const all = loadCol(col);
  all[id] = data;
  write(`docs:${col}`, JSON.stringify(all));
}

export function putDocs(col: CollectionName, items: { id: string }[]) {
  const all = loadCol(col);
  for (const item of items) all[item.id] = item;
  write(`docs:${col}`, JSON.stringify(all));
}

export function deleteDoc(col: CollectionName, id: string) {
  deleteDocsWhere(col, [id]);
}

export function deleteDocsWhere(col: CollectionName, ids: string[]) {
  const all = loadCol(col);
  for (const id of ids) delete all[id];
  write(`docs:${col}`, JSON.stringify(all));
}

export function getMeta<T>(key: string): T | null {
  const text = read(`meta:${key}`);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function putMeta(key: string, value: unknown) {
  write(`meta:${key}`, JSON.stringify(value));
}

export function replaceEverything(collections: Raw, settings: unknown) {
  wipeEverything();
  for (const name of COLLECTION_NAMES) write(`docs:${name}`, JSON.stringify(collections[name] ?? {}));
  if (settings) putMeta('settings', settings);
}

export function wipeEverything() {
  for (const name of COLLECTION_NAMES) write(`docs:${name}`, null);
  write('meta:settings', null);
}

export { SCHEMA_VERSION };
