import { create } from 'zustand';

import { deleteDocsWhere, getMeta, loadDocs, putDocs, putMeta, replaceEverything, wipeEverything } from './db';
import { migrateToPreps } from './prep';
import { stampLegacyTimeZones } from './timezones';
import { DEFAULT_SETTINGS, LOCALIZED, relocalize, seedExercises, seedFocusPresets, seedLearnTopics, TRADING_TOPIC_ID } from './seed';
import { COLLECTION_NAMES, type CollectionName, type Collections, type CollectionState, type Language, type Settings } from './types';

export interface AppState extends CollectionState {
  settings: Settings;
  put: <K extends CollectionName>(col: K, ...items: Collections[K][]) => void;
  remove: <K extends CollectionName>(col: K, ...ids: string[]) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (collections: CollectionState, settings: Settings) => void;
  wipe: () => void;
}

function byId<T extends { id: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

function freshSeed(language: Language = DEFAULT_SETTINGS.language): { collections: CollectionState; settings: Settings } {
  const collections = Object.fromEntries(COLLECTION_NAMES.map((n) => [n, {}])) as unknown as CollectionState;
  collections.exercises = byId(seedExercises(language));
  collections.focusPresets = byId(seedFocusPresets(language));
  return { collections, settings: { ...DEFAULT_SETTINGS, language, focusPresetsSeeded: true, learnTopicsSeeded: true, seedsLocalized: language, legacyDraftsRemoved: true } };
}

function localizeSeeds(collections: CollectionState, language: Language): Partial<CollectionState> {
  const changes: Partial<CollectionState> = {};
  for (const col of Object.keys(LOCALIZED) as CollectionName[]) {
    const changed = relocalize(col, Object.values(collections[col]) as never[], language) as { id: string }[];
    if (changed.length === 0) continue;
    putDocs(col, changed);
    (changes as Record<string, unknown>)[col] = { ...collections[col], ...byId(changed) };
  }
  return changes;
}

function hydrate(): { collections: CollectionState; settings: Settings } {
  const stored = getMeta<Partial<Settings>>('settings');
  if (!stored) {
    const seed = freshSeed();
    replaceEverything(seed.collections as never, seed.settings);
    return seed;
  }
  const collections = loadDocs() as unknown as CollectionState;
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  if (!settings.focusPresetsSeeded) {
    const presets = seedFocusPresets(settings.language);
    putDocs('focusPresets', presets);
    collections.focusPresets = { ...collections.focusPresets, ...byId(presets) };
    settings.focusPresetsSeeded = true;
    putMeta('settings', settings);
  }
  if (!settings.learnTopicsSeeded) {
    const topics = seedLearnTopics(settings.language);
    putDocs('learnTopics', topics);
    collections.learnTopics = { ...collections.learnTopics, ...byId(topics) };
    for (const col of ['learnSessions', 'resources', 'concepts'] as const) {
      const moved = Object.values(collections[col])
        .filter((item) => !item.topicId)
        .map((item) => ({ ...item, topicId: TRADING_TOPIC_ID }));
      if (moved.length === 0) continue;
      putDocs(col, moved);
      collections[col] = { ...collections[col], ...byId(moved) };
    }
    settings.learnTopicsSeeded = true;
    putMeta('settings', settings);
  }
  if (!settings.legacyDraftsRemoved) {
    const drafts = Object.values(collections.meds).filter((m) => m.id.startsWith('seed-') && m.status === 'draft' && !m.confirmed);
    if (drafts.length > 0) {
      deleteDocsWhere('meds', drafts.map((m) => m.id));
      const meds = { ...collections.meds };
      for (const m of drafts) delete meds[m.id];
      collections.meds = meds;
    }
    settings.legacyDraftsRemoved = true;
    putMeta('settings', settings);
  }
  const moved = migrateToPreps(collections.skiGoals, collections.preps, settings);
  if (moved) {
    putDocs('preps', moved.preps);
    putDocs('skiGoals', moved.goals);
    collections.preps = { ...collections.preps, ...byId(moved.preps) };
    collections.skiGoals = { ...collections.skiGoals, ...byId(moved.goals) };
  }
  if (!settings.prepsMigrated) {
    settings.prepsMigrated = true;
    putMeta('settings', settings);
  }
  if (!settings.tzStamped) {
    const stamped = stampLegacyTimeZones(collections);
    putDocs('doseLogs', stamped.doseLogs);
    putDocs('urgeLogs', stamped.urgeLogs);
    putDocs('focusSessions', stamped.focusSessions);
    putDocs('reminders', stamped.reminders);
    collections.doseLogs = { ...collections.doseLogs, ...byId(stamped.doseLogs) };
    collections.urgeLogs = { ...collections.urgeLogs, ...byId(stamped.urgeLogs) };
    collections.focusSessions = { ...collections.focusSessions, ...byId(stamped.focusSessions) };
    collections.reminders = { ...collections.reminders, ...byId(stamped.reminders) };
    settings.tzStamped = true;
    putMeta('settings', settings);
  }
  if (settings.seedsLocalized !== settings.language) {
    Object.assign(collections, localizeSeeds(collections, settings.language));
    settings.seedsLocalized = settings.language;
    putMeta('settings', settings);
  }
  return { collections, settings };
}

const initial = hydrate();

export const useStore = create<AppState>()((set, get) => ({
  ...initial.collections,
  settings: initial.settings,
  put: (col, ...items) => {
    if (items.length === 0) return;
    putDocs(col, items);
    set({ [col]: { ...get()[col], ...byId(items) } } as Partial<AppState>);
  },
  remove: (col, ...ids) => {
    if (ids.length === 0) return;
    deleteDocsWhere(col, ids);
    const next = { ...get()[col] } as Record<string, unknown>;
    for (const id of ids) delete next[id];
    set({ [col]: next } as Partial<AppState>);
  },
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    const relocalized = settings.language !== settings.seedsLocalized ? localizeSeeds(get(), settings.language) : {};
    if (settings.language !== settings.seedsLocalized) settings.seedsLocalized = settings.language;
    putMeta('settings', settings);
    set({ ...relocalized, settings } as Partial<AppState>);
  },
  replaceAll: (restored, settings) => {
    const moved = migrateToPreps(restored.skiGoals, restored.preps, settings);
    const collections = moved ? { ...restored, preps: { ...restored.preps, ...byId(moved.preps) }, skiGoals: { ...restored.skiGoals, ...byId(moved.goals) } } : restored;
    settings = { ...settings, prepsMigrated: true };
    replaceEverything(collections as never, settings);
    set({ ...collections, settings });
  },
  wipe: () => {
    wipeEverything();
    const seed = freshSeed(get().settings.language);
    seed.settings.theme = get().settings.theme;
    replaceEverything(seed.collections as never, seed.settings);
    set({ ...seed.collections, settings: seed.settings });
  },
}));

export const getState = () => useStore.getState();

export function values<T>(record: Record<string, T>): T[] {
  return Object.values(record);
}
