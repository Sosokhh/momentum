import { todayKey } from './dates';
import type { FocusPreset, PresetKind, Exercise, ExerciseCategory, ExerciseMetric, Habit, Language, LearnColor, LearnTopic, Settings, SkiArea } from './types';

export const DEFAULT_SETTINGS: Settings = {
  language: 'ka',
  theme: 'light',
  pageBg: 'mountains',
  pageBgUri: '',
  pageBgRotate: 'off',
  pageBgOffset: 0,
  profilePhotoUri: '',
  introSeen: false,
  onboarded: false,
  setupComplete: false,
  appLock: false,
  notificationSound: true,
  showMedGuidance: true,
  focusMin: 25,
  breakMin: 5,
  focusGoalMin: 120,
  focusWeeklyGoalMin: 600,
  focusPresetsSeeded: false,
  learnTopicsSeeded: false,
  badgeCelebrations: true,
  lastPerfectDay: '',
  dailyGoalPct: 50,
  tabBar: ['index', 'training', 'meds', 'habits', 'progress'],
  tools: ['training', 'meds', 'nutrition', 'focus', 'wealth', 'social', 'trading'],
  nutritionGoals: { protein: 3, veg: 4, carbs: 3, fat: 2, water: 8 },
  seedsLocalized: '',
  legacyDraftsRemoved: false,
  prepsMigrated: false,
  focusScene: 'ocean',
  focusBgType: 'scene',
  focusBgUri: '',
  focusSound: 'ocean',
  focusVolume: 0.6,
  focusBells: true,
  focusImmersive: true,
  userName: '',
  pinHash: '',
  pinSalt: '',
  pinLength: 4,
  lockBiometric: false,
  lockedTools: [],
  badgesInitialized: false,
  socialStartDate: todayKey(),
  socialBaselineMin: 300,
  socialGoalMin: 120,
  socialReminder: '21:30',
  socialReminderEnabled: true,
  learnGoalMin: 20,
  skipReasons: [],
  skiSeasonDate: '',
  displayCurrency: 'GEL',
  hideMoney: false,
  focusTimer: { phase: 'focus', status: 'idle', endsAt: null, remainingMs: 25 * 60000, phaseStartedAt: null, plannedMin: 25, task: '' },
};

export type Bilingual = { en: string; ka: string };

const pick = (text: Bilingual, language: Language) => text[language];

const EXERCISES: { id: string; name: Bilingual; category: ExerciseCategory; metric: ExerciseMetric }[] = [
  { id: 'ex-bench', name: { en: 'Barbell bench press', ka: 'შტანგის წოლით წნევა' }, category: 'upper', metric: 'weight' },
  { id: 'ex-ohp', name: { en: 'Overhead press', ka: 'თავზემოთ წნევა' }, category: 'upper', metric: 'weight' },
  { id: 'ex-pullup', name: { en: 'Pull-up', ka: 'მიზიდვა ტურნიკზე' }, category: 'upper', metric: 'reps' },
  { id: 'ex-row', name: { en: 'Bent-over dumbbell row', ka: 'ჰანტელის მიზიდვა დახრილად' }, category: 'upper', metric: 'weight' },
  { id: 'ex-pushup', name: { en: 'Push-up', ka: 'აზიდვა' }, category: 'upper', metric: 'reps' },
  { id: 'ex-latpull', name: { en: 'Lat pulldown', ka: 'ზედა ბლოკის მიზიდვა' }, category: 'upper', metric: 'weight' },
  { id: 'ex-squat', name: { en: 'Barbell squat', ka: 'ჩაჯდომა შტანგით' }, category: 'lower', metric: 'weight' },
  { id: 'ex-goblet', name: { en: 'Goblet squat', ka: 'გობლეტ ჩაჯდომა' }, category: 'lower', metric: 'weight' },
  { id: 'ex-rdl', name: { en: 'Romanian deadlift', ka: 'რუმინული ამწევი' }, category: 'lower', metric: 'weight' },
  { id: 'ex-hipthrust', name: { en: 'Hip thrust', ka: 'მენჯის აწევა (hip thrust)' }, category: 'lower', metric: 'weight' },
  { id: 'ex-stepup', name: { en: 'Step-up', ka: 'საფეხურზე ასვლა' }, category: 'lower', metric: 'weight' },
  { id: 'ex-calf', name: { en: 'Calf raise', ka: 'წვივის აწევა' }, category: 'lower', metric: 'weight' },
  { id: 'ex-plank', name: { en: 'Plank', ka: 'პლანკა' }, category: 'core', metric: 'time' },
  { id: 'ex-sideplank', name: { en: 'Side plank', ka: 'გვერდითი პლანკა' }, category: 'core', metric: 'time' },
  { id: 'ex-deadbug', name: { en: 'Dead bug', ka: 'Dead bug' }, category: 'core', metric: 'reps' },
  { id: 'ex-pallof', name: { en: 'Pallof press', ka: 'პალოფის წნევა' }, category: 'core', metric: 'reps' },
  { id: 'ex-singleleg', name: { en: 'Single-leg stand', ka: 'ცალ ფეხზე დგომა' }, category: 'balance', metric: 'time' },
  { id: 'ex-slrdl', name: { en: 'Single-leg Romanian deadlift', ka: 'ცალფეხა რუმინული ამწევი' }, category: 'balance', metric: 'weight' },
  { id: 'ex-balancepad', name: { en: 'Balance pad hold', ka: 'ბალანსი რბილ ზედაპირზე' }, category: 'balance', metric: 'time' },
  { id: 'ex-hipflexor', name: { en: 'Hip flexor stretch', ka: 'მენჯის მომხრელის გაჭიმვა' }, category: 'mobility', metric: 'time' },
  { id: 'ex-hamstring', name: { en: 'Hamstring stretch', ka: 'უკანა ზედაპირის გაჭიმვა' }, category: 'mobility', metric: 'time' },
  { id: 'ex-ankle', name: { en: 'Ankle mobility', ka: 'კოჭის მობილობა' }, category: 'mobility', metric: 'reps' },
  { id: 'ex-thoracic', name: { en: 'Thoracic rotation', ka: 'გულმკერდის როტაცია' }, category: 'mobility', metric: 'reps' },
  { id: 'ex-freestyle', name: { en: 'Freestyle swim', ka: 'კროლი' }, category: 'swimming', metric: 'distance' },
  { id: 'ex-breast', name: { en: 'Breaststroke', ka: 'ბრასი' }, category: 'swimming', metric: 'distance' },
  { id: 'ex-back', name: { en: 'Backstroke', ka: 'ზურგზე ცურვა' }, category: 'swimming', metric: 'distance' },
  { id: 'ex-shuffle', name: { en: 'Lateral shuffle', ka: 'გვერდითი გადაადგილება' }, category: 'conditioning', metric: 'time' },
  { id: 'ex-rope', name: { en: 'Jump rope', ka: 'სახტუნაო თოკი' }, category: 'conditioning', metric: 'time' },
  { id: 'ex-intervals', name: { en: 'Interval run', ka: 'ინტერვალური სირბილი' }, category: 'conditioning', metric: 'time' },
];

export function seedExercises(language: Language): Exercise[] {
  return EXERCISES.map((e) => ({ id: e.id, name: pick(e.name, language), category: e.category, metric: e.metric, notes: '', custom: false, archived: false }));
}

export const HABIT_SUGGESTIONS: { id: string; name: Bilingual; icon: string; target: number | null; unit: Bilingual }[] = [
  { id: 'hb-water', name: { en: 'Drink enough water', ka: 'საკმარისი წყლის დალევა' }, icon: 'water-outline', target: 8, unit: { en: 'glasses', ka: 'ჭიქა' } },
  { id: 'hb-sleep', name: { en: 'Keep a regular sleep schedule', ka: 'ძილის სტაბილური რეჟიმი' }, icon: 'moon-outline', target: null, unit: { en: '', ka: '' } },
  { id: 'hb-training', name: { en: 'Follow my workout plan', ka: 'ვარჯიშის ან აღდგენის გეგმის შესრულება' }, icon: 'barbell-outline', target: null, unit: { en: '', ka: '' } },
  { id: 'hb-focus', name: { en: 'Do my planned focus sessions', ka: 'დაგეგმილი ფოკუს-სესიების შესრულება' }, icon: 'timer-outline', target: 4, unit: { en: 'sessions', ka: 'სესია' } },
  { id: 'hb-learn', name: { en: 'Learn something useful', ka: 'რაიმე სასარგებლოს სწავლა' }, icon: 'book-outline', target: 20, unit: { en: 'min', ka: 'წთ' } },
  { id: 'hb-social', name: { en: 'Limit social media', ka: 'სოციალური მედიის ზედმეტი მოხმარების შეზღუდვა' }, icon: 'phone-portrait-outline', target: null, unit: { en: '', ka: '' } },
  { id: 'hb-walk', name: { en: 'Walk 8,000 steps', ka: '8 000 ნაბიჯის გავლა' }, icon: 'walk-outline', target: null, unit: { en: '', ka: '' } },
  { id: 'hb-read', name: { en: 'Read before bed', ka: 'კითხვა დაძინებამდე' }, icon: 'library-outline', target: 10, unit: { en: 'pages', ka: 'გვერდი' } },
  { id: 'hb-meditate', name: { en: 'Meditate', ka: 'მედიტაცია' }, icon: 'leaf-outline', target: 10, unit: { en: 'min', ka: 'წთ' } },
  { id: 'hb-review', name: { en: 'Review my day before sleep', ka: 'დღის მიმოხილვა დაძინებამდე' }, icon: 'journal-outline', target: null, unit: { en: '', ka: '' } },
];

export function habitFromSuggestion(id: string, language: Language, order: number): Habit | null {
  const s = HABIT_SUGGESTIONS.find((h) => h.id === id);
  if (!s) return null;
  return { id: s.id, name: pick(s.name, language), icon: s.icon, target: s.target, unit: pick(s.unit, language), reminder: '', notes: '', archived: false, order, createdAt: Date.now() + order };
}

export const SKI_GOAL_SUGGESTIONS: { id: string; area: SkiArea; title: Bilingual; unit: Bilingual }[] = [
  { id: 'ski-bal-left', area: 'balance', title: { en: 'Single-leg stand, left', ka: 'ცალ ფეხზე დგომა — მარცხენა' }, unit: { en: 'sec', ka: 'წმ' } },
  { id: 'ski-bal-right', area: 'balance', title: { en: 'Single-leg stand, right', ka: 'ცალ ფეხზე დგომა — მარჯვენა' }, unit: { en: 'sec', ka: 'წმ' } },
  { id: 'ski-str-goblet', area: 'strength', title: { en: 'Goblet squat working weight', ka: 'გობლეტ ჩაჯდომა — სამუშაო წონა' }, unit: { en: 'kg', ka: 'კგ' } },
  { id: 'ski-end-swim', area: 'endurance', title: { en: 'Continuous swim', ka: 'უწყვეტი ცურვა' }, unit: { en: 'min', ka: 'წთ' } },
  { id: 'ski-mob-routine', area: 'mobility', title: { en: 'Mobility work per week', ka: 'მობილობის ვარჯიში კვირაში' }, unit: { en: 'min', ka: 'წთ' } },
  { id: 'ski-cond-sessions', area: 'conditioning', title: { en: 'Conditioning sessions per week', ka: 'კონდიციური სესიები კვირაში' }, unit: { en: 'sessions', ka: 'სესია' } },
];

export const TRADING_TOPIC_ID = 'lt-trading';

export const TOPIC_SUGGESTIONS: { id: string; name: Bilingual; icon: string; color: LearnColor; weeklyGoalMin: number; journal: boolean }[] = [
  { id: 'lt-english', name: { en: 'English', ka: 'ინგლისური' }, icon: 'language', color: 'info', weeklyGoalMin: 150, journal: false },
  { id: 'lt-coding', name: { en: 'Programming', ka: 'პროგრამირება' }, icon: 'code-slash', color: 'learn', weeklyGoalMin: 180, journal: false },
  { id: 'lt-reading', name: { en: 'Reading', ka: 'კითხვა' }, icon: 'book', color: 'focus', weeklyGoalMin: 120, journal: false },
  { id: TRADING_TOPIC_ID, name: { en: 'Trading', ka: 'ტრეიდინგი' }, icon: 'trending-up', color: 'wealth', weeklyGoalMin: 120, journal: true },
];

export function topicFromSuggestion(id: string, language: Language, order: number): LearnTopic | null {
  const s = TOPIC_SUGGESTIONS.find((x) => x.id === id);
  if (!s) return null;
  return { id: s.id, name: pick(s.name, language), icon: s.icon, color: s.color, weeklyGoalMin: s.weeklyGoalMin, journal: s.journal, order, createdAt: Date.now() + order };
}

export function seedLearnTopics(language: Language): LearnTopic[] {
  return TOPIC_SUGGESTIONS.map((s, i) => topicFromSuggestion(s.id, language, i)!).sort((a, b) => Number(b.journal) - Number(a.journal) || a.order - b.order);
}

const PRESETS: { kind: PresetKind; name: Bilingual; minutes: number; mode: FocusPreset['mode']; habitId: string | null }[] = [
  { kind: 'deep', name: { en: 'Deep work', ka: 'ღრმა მუშაობა' }, minutes: 60, mode: 'deep', habitId: 'hb-focus' },
  { kind: 'quick', name: { en: 'Quick focus', ka: 'სწრაფი ფოკუსი' }, minutes: 25, mode: 'pomodoro', habitId: 'hb-focus' },
  { kind: 'study', name: { en: 'Study', ka: 'სწავლა' }, minutes: 45, mode: 'pomodoro', habitId: 'hb-learn' },
  { kind: 'gym', name: { en: 'Gym', ka: 'დარბაზი' }, minutes: 90, mode: 'deep', habitId: 'hb-training' },
  { kind: 'custom', name: { en: 'My session', ka: 'ჩემი' }, minutes: 30, mode: 'pomodoro', habitId: null },
];

export function seedFocusPresets(language: Language): FocusPreset[] {
  const now = Date.now();
  return PRESETS.map((p, order) => ({
    id: `preset-${p.kind}`,
    kind: p.kind,
    name: pick(p.name, language),
    minutes: p.minutes,
    breakMin: p.mode === 'pomodoro' ? 5 : 0,
    mode: p.mode,
    selectionId: null,
    habitId: p.habitId,
    order,
    createdAt: now,
  }));
}

const LEGACY_ACTIVITIES: Record<string, Bilingual> = {
  'act-mon-upper': { en: 'Upper body strength', ka: 'ზედა ტანის ძალისმიერი' },
  'act-mon-bball': { en: 'Basketball', ka: 'კალათბურთი' },
  'act-tue-swim': { en: 'Swim and recovery', ka: 'ცურვა და აღდგენა' },
  'act-wed-lower': { en: 'Lower body strength', ka: 'ქვედა ტანის ძალისმიერი' },
  'act-wed-balance': { en: 'Balance and knee conditioning', ka: 'ბალანსი და მუხლის კონდიცირება' },
  'act-thu-swim': { en: 'Swim and mobility', ka: 'ცურვა და მობილობა' },
  'act-fri-full': { en: 'Full body strength', ka: 'სრული სხეულის ძალისმიერი' },
  'act-sat-light': { en: 'Light swim, balance or flexibility', ka: 'მსუბუქი ცურვა, ბალანსი ან მოქნილობა' },
  'act-sun-rest': { en: 'Rest and plan the week', ka: 'დასვენება და კვირის დაგეგმვა' },
};

const LEGACY_MEDS: Record<string, Bilingual> = {
  'seed-euthyrox': { en: 'Euthyrox (levothyroxine)', ka: 'Euthyrox (ლევოთიროქსინი)' },
  'seed-iron': { en: 'Iron', ka: 'რკინა' },
  'seed-vitd': { en: 'Vitamin D', ka: 'ვიტამინი D' },
  'seed-vitb': { en: 'Vitamin B', ka: 'ვიტამინი B' },
  'seed-creatine': { en: 'Creatine monohydrate', ka: 'კრეატინ მონოჰიდრატი' },
};

export const MED_UNITS: Bilingual[] = [
  { en: 'mg', ka: 'მგ' },
  { en: 'mcg', ka: 'მკგ' },
  { en: 'g', ka: 'გ' },
  { en: 'IU', ka: 'სე' },
  { en: 'tablet', ka: 'აბი' },
  { en: 'capsule', ka: 'კაფს.' },
  { en: 'ml', ka: 'მლ' },
  { en: 'drop', ka: 'წვეთი' },
  { en: 'application', ka: 'წასმა' },
  { en: 'spray', ka: 'შესხურება' },
];

export function localizeMedUnit(unit: string, language: Language): string {
  const match = MED_UNITS.find((u) => u.en === unit || u.ka === unit);
  return match ? match[language] : unit;
}

type Named = { id: string };
export type LocalizedField<T> = { field: keyof T; texts: Record<string, Bilingual> };

const byId = <T extends { id: string }>(list: T[], key: (item: T) => Bilingual) => Object.fromEntries(list.map((x) => [x.id, key(x)]));

export const LOCALIZED: Record<string, LocalizedField<Named & Record<string, unknown>>[]> = {
  habits: [
    { field: 'name', texts: byId(HABIT_SUGGESTIONS, (h) => h.name) },
    { field: 'unit', texts: byId(HABIT_SUGGESTIONS, (h) => h.unit) },
  ],
  exercises: [{ field: 'name', texts: byId(EXERCISES, (e) => e.name) }],
  skiGoals: [
    { field: 'title', texts: byId(SKI_GOAL_SUGGESTIONS, (g) => g.title) },
    { field: 'unit', texts: byId(SKI_GOAL_SUGGESTIONS, (g) => g.unit) },
  ],
  learnTopics: [{ field: 'name', texts: byId(TOPIC_SUGGESTIONS, (t) => t.name) }],
  focusPresets: [{ field: 'name', texts: Object.fromEntries(PRESETS.map((p) => [`preset-${p.kind}`, p.name])) }],
  activities: [{ field: 'title', texts: LEGACY_ACTIVITIES }],
  meds: [
    { field: 'name', texts: LEGACY_MEDS },
    {
      field: 'unit',
      texts: {
        'seed-euthyrox': MED_UNITS[1],
        'seed-iron': MED_UNITS[0],
        'seed-vitd': MED_UNITS[3],
        'seed-vitb': MED_UNITS[0],
        'seed-creatine': MED_UNITS[2],
      },
    },
  ],
};

export function relocalize<T extends Named & Record<string, unknown>>(collection: string, items: T[], language: Language): T[] {
  const fields = LOCALIZED[collection];
  if (!fields) return [];
  const other: Language = language === 'en' ? 'ka' : 'en';
  const changed: T[] = [];
  for (const item of items) {
    let next = item;
    for (const { field, texts } of fields) {
      const text = texts[item.id];
      if (text && item[field as string] === text[other] && text[other] !== text[language]) next = { ...next, [field]: text[language] };
    }
    if (next !== item) changed.push(next);
  }
  return changed;
}
