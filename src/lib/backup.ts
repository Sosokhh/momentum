import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { SCHEMA_VERSION } from './db';
import { todayKey } from './dates';
import { DEFAULT_SETTINGS } from './seed';
import { getState } from './store';
import { COLLECTION_NAMES, type CollectionState, type Settings } from './types';

export const BACKUP_FORMAT = 'momentum-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  schemaVersion: number;
  exportedAt: string;
  settings: Settings;
  collections: { [K in keyof CollectionState]: CollectionState[K][string][] };
}

export function buildBackup(): BackupFile {
  const s = getState();
  const collections = Object.fromEntries(COLLECTION_NAMES.map((name) => [name, Object.values(s[name])])) as BackupFile['collections'];
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: s.settings,
    collections,
  };
}

export async function exportBackup(): Promise<void> {
  const file = new File(Paths.cache, `momentum-backup-${todayKey()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(buildBackup(), null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Momentum backup' });
  }
}

export function parseBackup(text: string): { collections: CollectionState; settings: Settings } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Partial<BackupFile>;
  if (b.format !== BACKUP_FORMAT || typeof b.version !== 'number' || b.version > BACKUP_VERSION) return null;
  if (!b.collections || typeof b.collections !== 'object') return null;
  const collections = {} as Record<string, Record<string, unknown>>;
  for (const name of COLLECTION_NAMES) {
    const list = (b.collections as Record<string, unknown>)[name] ?? [];
    if (!Array.isArray(list)) return null;
    collections[name] = {};
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') return null;
      collections[name][(item as { id: string }).id] = item;
    }
  }
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(b.settings && typeof b.settings === 'object' ? b.settings : {}),
    focusTimer: DEFAULT_SETTINGS.focusTimer,
    lastOpenedAt: Date.now(),
    introSeen: true,
    onboarded: true,
  };
  return { collections: collections as unknown as CollectionState, settings };
}

export async function pickBackup(): Promise<{ collections: CollectionState; settings: Settings } | 'canceled' | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return 'canceled';
  const text = await new File(res.assets[0].uri).text();
  return parseBackup(text);
}
