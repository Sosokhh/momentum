import * as SQLite from 'expo-sqlite';

import { COLLECTION_NAMES, type CollectionName } from './types';

const SCHEMA_VERSION = 1;

const db = SQLite.openDatabaseSync('momentum.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS docs (
    col TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (col, id)
  );
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`);
db.runSync('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)', 'schemaVersion', String(SCHEMA_VERSION));

type Raw = Record<string, Record<string, unknown>>;

export function loadDocs(): Raw {
  const out: Raw = {};
  for (const name of COLLECTION_NAMES) out[name] = {};
  const rows = db.getAllSync<{ col: string; id: string; data: string }>('SELECT col, id, data FROM docs');
  for (const row of rows) {
    if (!out[row.col]) continue;
    try {
      out[row.col][row.id] = JSON.parse(row.data);
    } catch {
      console.warn(`Skipping unreadable record ${row.col}/${row.id}`);
    }
  }
  return out;
}

export function putDoc(col: CollectionName, id: string, data: unknown) {
  db.runSync(
    'INSERT OR REPLACE INTO docs (col, id, data, updated_at) VALUES (?, ?, ?, ?)',
    col,
    id,
    JSON.stringify(data),
    Date.now(),
  );
}

export function putDocs(col: CollectionName, items: { id: string }[]) {
  db.withTransactionSync(() => {
    for (const item of items) putDoc(col, item.id, item);
  });
}

export function deleteDoc(col: CollectionName, id: string) {
  db.runSync('DELETE FROM docs WHERE col = ? AND id = ?', col, id);
}

export function deleteDocsWhere(col: CollectionName, ids: string[]) {
  db.withTransactionSync(() => {
    for (const id of ids) deleteDoc(col, id);
  });
}

export function getMeta<T>(key: string): T | null {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export function putMeta(key: string, value: unknown) {
  db.runSync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

export function replaceEverything(collections: Raw, settings: unknown) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM docs');
    db.runSync("DELETE FROM meta WHERE key != 'schemaVersion'");
    for (const name of COLLECTION_NAMES) {
      const items = collections[name] ?? {};
      for (const [id, item] of Object.entries(items)) putDoc(name, id, item);
    }
    if (settings) putMeta('settings', settings);
  });
}

export function wipeEverything() {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM docs');
    db.runSync("DELETE FROM meta WHERE key != 'schemaVersion'");
  });
}

export { SCHEMA_VERSION };
