export type DateKey = string;
export type TimeHM = string;

export type Language = 'ka' | 'en';
export type ThemePref = 'system' | 'light' | 'dark';
export type PageBg = 'none' | 'mountains' | 'waves' | 'clouds' | 'snow' | 'skiing' | 'forest' | 'stars' | 'photo';
export type PageBgRotate = 'off' | 'hour' | 'sixHours' | 'day' | 'week';

export type MedKind = 'rx' | 'otc' | 'vitamin' | 'supplement' | 'ointment' | 'drops' | 'syrup' | 'spray' | 'injection' | 'otherMed';
export type MealRelation = 'before' | 'with' | 'after' | 'any';
export type Frequency = 'daily' | 'weekdays' | 'interval';
export type NotifyModule = 'meds' | 'habits' | 'social' | 'focus';
export type MedStatus = 'draft' | 'active' | 'paused' | 'discontinued';

export interface MedSchedule {
  from: DateKey;
  fromTime: TimeHM;
  off: boolean;
  times: TimeHM[];
  windowEnds?: Record<TimeHM, TimeHM>;
  frequency: Frequency;
  weekdays: number[];
  intervalDays: number;
}

export interface Med {
  id: string;
  name: string;
  product: string;
  kind: MedKind;
  dose: string;
  unit: string;
  instructions: string;
  meal: MealRelation;
  times: TimeHM[];
  windowEnds?: Record<TimeHM, TimeHM>;
  remindAt?: TimeHM;
  onTimeMin?: number;
  frequency: Frequency;
  weekdays: number[];
  intervalDays: number;
  schedules: MedSchedule[];
  startDate: DateKey;
  endDate: DateKey;
  doctor: string;
  notes: string;
  status: MedStatus;
  confirmed: boolean;
  remindersEnabled: boolean;
  snoozeMin: number;
  seedHint: string;
  createdAt: number;
  order: number;
}

export type DoseStatus = 'taken' | 'skipped' | 'snoozed';

export interface DoseLog {
  id: string;
  medId: string;
  date: DateKey;
  time: TimeHM;
  status: DoseStatus;
  takenAt: number | null;
  snoozeUntil: number | null;
  medName: string;
  dose: string;
  unit: string;
  recordedAt: number;
  skipReason?: string;
  tz?: number;
}

export type ActivityKind =
  | 'upper'
  | 'lower'
  | 'full'
  | 'swim'
  | 'run'
  | 'walk'
  | 'cycle'
  | 'hike'
  | 'yoga'
  | 'basketball'
  | 'football'
  | 'tennis'
  | 'ski'
  | 'balance'
  | 'mobility'
  | 'recovery'
  | 'flexibility'
  | 'rest'
  | 'other';

export interface Activity {
  id: string;
  prepId?: string;
  title: string;
  kind: ActivityKind;
  weekday: number | null;
  date: DateKey | null;
  time: TimeHM;
  duration: number;
  optional: boolean;
  notes: string;
  exerciseIds: string[];
  archived: boolean;
  createdAt: number;
}

export type ActivityStatus = 'done' | 'skipped' | 'postponed';

export interface ActivityLog {
  id: string;
  activityId: string;
  date: DateKey;
  status: ActivityStatus;
  workoutId: string | null;
  at: number;
}

export type ExerciseCategory =
  | 'upper'
  | 'lower'
  | 'core'
  | 'balance'
  | 'mobility'
  | 'swimming'
  | 'conditioning'
  | 'knee';

export type ExerciseMetric = 'weight' | 'reps' | 'time' | 'distance';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  metric: ExerciseMetric;
  notes: string;
  custom: boolean;
  archived: boolean;
}

export interface WorkoutSet {
  reps: number | null;
  weight: number | null;
  seconds: number | null;
  distance: number | null;
  done: boolean;
}

export interface WorkoutExercise {
  exerciseId: string;
  name: string;
  metric: ExerciseMetric;
  sets: WorkoutSet[];
  restSec: number | null;
  notes: string;
}

export interface Workout {
  id: string;
  date: DateKey;
  activityId: string | null;
  title: string;
  kind: ActivityKind;
  durationMin: number;
  distanceM: number | null;
  notes: string;
  exercises: WorkoutExercise[];
  completed: boolean;
  createdAt: number;
}

export type HabitPeriod = 'day' | 'week' | 'month' | 'year' | 'once';
export type GoalPeriod = 'week' | 'month' | 'year';

export interface Habit {
  id: string;
  name: string;
  icon: string;
  period?: HabitPeriod;
  timesPerPeriod?: number;
  dueDate?: DateKey;
  target: number | null;
  unit: string;
  reminder: TimeHM;
  reminderDays?: number[];
  reminderEvery?: number;
  notes: string;
  archived: boolean;
  order: number;
  createdAt: number;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: DateKey;
  value: number;
  done: boolean;
  note: string;
}

export type FocusMode = 'pomodoro' | 'deep';

export interface FocusSession {
  id: string;
  date: DateKey;
  startedAt: number;
  minutes: number;
  task: string;
  completed: boolean;
  plannedMin?: number;
  endedAt?: number;
  mode?: FocusMode;
  presetId?: string | null;
  taskId?: string | null;
  habitId?: string | null;
  topicId?: string | null;
  blocked?: boolean;
  tz?: number;
}

export type PresetKind = 'deep' | 'quick' | 'study' | 'gym' | 'custom';

export interface FocusPreset {
  id: string;
  kind: PresetKind;
  name: string;
  minutes: number;
  breakMin: number;
  mode: FocusMode;
  selectionId: string | null;
  habitId: string | null;
  order: number;
  createdAt: number;
}

export interface BlockSelection {
  id: string;
  name: string;
  apps: number;
  categories: number;
  domains: number;
  createdAt: number;
  updatedAt: number;
}

export interface BlockSchedule {
  id: string;
  name: string;
  weekdays: number[];
  start: TimeHM;
  end: TimeHM;
  selectionId: string | null;
  enabled: boolean;
  createdAt: number;
}

export interface EarnedBadge {
  id: string;
  earnedAt: number;
  seen: boolean;
}

export interface ActiveBlock {
  selectionId: string;
  activity: string;
  appliedAt: number;
  until: number;
}

export interface DayTask {
  id: string;
  date: DateKey;
  title: string;
  top: boolean;
  done: boolean;
  time: TimeHM;
  createdAt: number;
}

export interface SocialLog {
  id: string;
  date: DateKey;
  minutes: number;
  pickups: number | null;
  reflection: string;
}

export type LearnColor = 'learn' | 'info' | 'ski' | 'accent' | 'focus' | 'wealth' | 'training' | 'social';

export interface LearnTopic {
  id: string;
  name: string;
  icon: string;
  color: LearnColor;
  weeklyGoalMin: number;
  journal: boolean;
  order: number;
  createdAt: number;
}

export type UrgeTrigger = 'stress' | 'boredom' | 'lonely' | 'tired' | 'lateNight' | 'anxious' | 'other';

export type RecoveryKind = 'smoking' | 'skinPicking' | 'nailBiting' | 'adult' | 'alcohol' | 'socialMedia' | 'gambling' | 'sugar';

export interface RecoveryPerDay {
  money?: number;
  minutes?: number;
  count?: number;
  unit?: string;
  unitPrice?: number;
}

export interface Recovery {
  id: string;
  name: string;
  icon: string;
  color: LearnColor;
  startedAt: number;
  reasons: string[];
  alternatives: string[];
  customTriggers?: string[];
  perDay?: RecoveryPerDay;
  kind?: RecoveryKind;
  order: number;
  createdAt: number;
}

export interface UrgeLog {
  id: string;
  recoveryId: string;
  at: number;
  date: DateKey;
  relapse: boolean;
  intensity: number;
  triggers: string[];
  note: string;
  createdAt: number;
  tz?: number;
}

export interface Tracker {
  id: string;
  name: string;
  icon: string;
  color: LearnColor;
  unit: string;
  goal: number | null;
  step: number;
  order: number;
  archived: boolean;
  createdAt: number;
}

export interface TrackerLog {
  id: string;
  trackerId: string;
  date: DateKey;
  value: number;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodGroup = 'protein' | 'veg' | 'carbs' | 'fat';
export type MealRating = 1 | 2 | 3;
export type NutritionGoals = Record<FoodGroup | 'water', number>;

export interface FoodItem {
  id: string;
  name: string;
  barcode: string;
  grams: number;
  kcal: number;
}

export interface Meal {
  id: string;
  date: DateKey;
  slot: MealSlot;
  time: TimeHM;
  portions: Record<FoodGroup, number>;
  rating: MealRating | null;
  kcal: number | null;
  note: string;
  foods?: FoodItem[];
  createdAt: number;
}

export interface WaterLog {
  id: string;
  date: DateKey;
  glasses: number;
}

export interface LearnSession {
  id: string;
  topicId?: string;
  date: DateKey;
  minutes: number;
  topic: string;
  notes: string;
  createdAt: number;
}

export interface Resource {
  id: string;
  topicId?: string;
  title: string;
  url: string;
  notes: string;
  done: boolean;
  createdAt: number;
}

export interface Concept {
  id: string;
  topicId?: string;
  title: string;
  notes: string;
  understood: boolean;
  createdAt: number;
}

export interface PaperTrade {
  id: string;
  date: DateKey;
  symbol: string;
  side: 'long' | 'short';
  entry: number | null;
  exit: number | null;
  size: number | null;
  rationale: string;
  lessons: string;
  createdAt: number;
}

export type SkiArea = 'strength' | 'balance' | 'endurance' | 'mobility' | 'conditioning';

export interface Preparation {
  id: string;
  name: string;
  date: DateKey;
  createdAt: number;
}

export interface SkiGoal {
  id: string;
  prepId?: string;
  area: SkiArea;
  title: string;
  unit: string;
  target: number | null;
  higherIsBetter: boolean;
  createdAt: number;
}

export interface SkiEntry {
  id: string;
  goalId: string;
  date: DateKey;
  value: number;
  note: string;
}

export interface FocusTimer {
  phase: 'focus' | 'break';
  status: 'idle' | 'running' | 'paused';
  endsAt: number | null;
  remainingMs: number;
  phaseStartedAt: number | null;
  plannedMin: number;
  task: string;
  mode?: FocusMode;
  breakMin?: number;
  presetId?: string | null;
  taskId?: string | null;
  habitId?: string | null;
  selectionId?: string | null;
  topicId?: string | null;
  block?: ActiveBlock | null;
  blockNotice?: 'revoked' | 'failed' | 'tooShort' | null;
}

export type Currency = 'GEL' | 'USD' | 'EUR';
export const CURRENCIES: Currency[] = ['GEL', 'USD', 'EUR'];

export type AccountKind = 'asset' | 'liability';
export type AssetCategory = 'cash' | 'bank' | 'savings' | 'investment' | 'otherAsset';
export type LiabilityCategory = 'loan' | 'credit' | 'otherDebt';
export const ASSET_CATEGORIES: AssetCategory[] = ['cash', 'bank', 'savings', 'investment', 'otherAsset'];
export const LIABILITY_CATEGORIES: LiabilityCategory[] = ['loan', 'credit', 'otherDebt'];

export interface Account {
  id: string;
  kind: AccountKind;
  category: string;
  name: string;
  currency: Currency;
  notes: string;
  archived: boolean;
  order: number;
  createdAt: number;
}

export interface BalanceEntry {
  id: string;
  accountId: string;
  date: DateKey;
  amount: number;
  note: string;
  createdAt: number;
}

export type TxnKind = 'income' | 'expense' | 'transfer';

export interface Txn {
  id: string;
  kind: TxnKind;
  date: DateKey;
  amount: number;
  currency: Currency;
  accountId: string | null;
  toAccountId: string | null;
  toAmount: number | null;
  category: string;
  note: string;
  billId: string | null;
  createdAt: number;
}

export interface FxRate {
  id: string;
  date: DateKey;
  currency: Exclude<Currency, 'GEL'>;
  gel: number;
  note: string;
  createdAt: number;
}

export type GoalKind = 'emergency' | 'travel' | 'car' | 'electronics' | 'longTerm' | 'other';
export const GOAL_KINDS: GoalKind[] = ['emergency', 'travel', 'car', 'electronics', 'longTerm', 'other'];

export interface SavingsGoal {
  id: string;
  name: string;
  kind: GoalKind;
  target: number;
  currency: Currency;
  targetDate: DateKey | '';
  monthly: number | null;
  accountId: string | null;
  notes: string;
  archived: boolean;
  order: number;
  createdAt: number;
}

export interface GoalEntry {
  id: string;
  goalId: string;
  date: DateKey;
  amount: number;
  note: string;
  createdAt: number;
}

export type Cadence = 'weekly' | 'monthly' | 'yearly';

export interface Bill {
  id: string;
  name: string;
  kind: 'bill' | 'subscription';
  amount: number;
  currency: Currency;
  cadence: Cadence;
  nextDate: DateKey;
  accountId: string | null;
  active: boolean;
  notes: string;
  createdAt: number;
}

export interface MonthReview {
  id: string;
  month: string;
  note: string;
  savedAt: number;
  currency: Currency;
  netWorth: number | null;
  assets: number | null;
  liabilities: number | null;
  staleAccounts: string[];
  missingRates: Currency[];
  rates: { currency: Currency; gel: number; date: DateKey }[];
}

export interface Settings {
  language: Language;
  theme: ThemePref;
  pageBg: PageBg;
  pageBgUri: string;
  pageBgRotate: PageBgRotate;
  pageBgOffset: number;
  profilePhotoUri: string;
  introSeen: boolean;
  onboarded: boolean;
  setupComplete: boolean;
  appLock: boolean;
  notificationSound: boolean;
  mutedNotifications?: NotifyModule[];
  showMedGuidance: boolean;
  focusMin: number;
  breakMin: number;
  focusGoalMin: number;
  focusWeeklyGoalMin: number;
  focusPresetsSeeded: boolean;
  learnTopicsSeeded: boolean;
  badgeCelebrations: boolean;
  lastPerfectDay: DateKey | '';
  dailyGoalPct: number;
  tabBar: string[];
  tools: string[];
  nutritionGoals: NutritionGoals;
  seedsLocalized: Language | '';
  legacyDraftsRemoved: boolean;
  prepsMigrated: boolean;
  tzStamped?: boolean;
  focusScene: 'ocean' | 'forest' | 'night' | 'sunset';
  focusBgType: 'scene' | 'image' | 'video';
  focusBgUri: string;
  focusSound: 'none' | 'rain' | 'ocean' | 'brown';
  focusVolume: number;
  focusBells: boolean;
  focusImmersive: boolean;
  userName: string;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  lockBiometric: boolean;
  lockedTools: string[];
  badgesInitialized: boolean;
  socialStartDate: DateKey;
  lastOpenedAt?: number;
  socialBaselineMin: number;
  socialGoalMin: number;
  socialReminder: TimeHM;
  socialReminderEnabled: boolean;
  learnGoalMin: number;
  learnSummary?: 'ring' | 'week' | 'topics';
  skipReasons: string[];
  skiSeasonDate: DateKey;
  displayCurrency: Currency;
  hideMoney: boolean;
  focusTimer: FocusTimer;
}

export interface Collections {
  meds: Med;
  doseLogs: DoseLog;
  activities: Activity;
  activityLogs: ActivityLog;
  workouts: Workout;
  exercises: Exercise;
  habits: Habit;
  habitLogs: HabitLog;
  focusSessions: FocusSession;
  tasks: DayTask;
  socialLogs: SocialLog;
  learnTopics: LearnTopic;
  learnSessions: LearnSession;
  trackers: Tracker;
  trackerLogs: TrackerLog;
  meals: Meal;
  waterLogs: WaterLog;
  resources: Resource;
  concepts: Concept;
  trades: PaperTrade;
  preps: Preparation;
  skiGoals: SkiGoal;
  skiEntries: SkiEntry;
  accounts: Account;
  balances: BalanceEntry;
  txns: Txn;
  fxRates: FxRate;
  goals: SavingsGoal;
  goalEntries: GoalEntry;
  bills: Bill;
  reviews: MonthReview;
  focusPresets: FocusPreset;
  blockSelections: BlockSelection;
  blockSchedules: BlockSchedule;
  badges: EarnedBadge;
  recoveries: Recovery;
  urgeLogs: UrgeLog;
  reminders: Reminder;
}

export type CollectionName = keyof Collections;

export const COLLECTION_NAMES: CollectionName[] = [
  'meds',
  'doseLogs',
  'activities',
  'activityLogs',
  'workouts',
  'exercises',
  'habits',
  'habitLogs',
  'focusSessions',
  'tasks',
  'socialLogs',
  'learnTopics',
  'learnSessions',
  'trackers',
  'trackerLogs',
  'meals',
  'waterLogs',
  'resources',
  'concepts',
  'trades',
  'preps',
  'skiGoals',
  'skiEntries',
  'accounts',
  'balances',
  'txns',
  'fxRates',
  'goals',
  'goalEntries',
  'bills',
  'reviews',
  'focusPresets',
  'blockSelections',
  'blockSchedules',
  'badges',
  'recoveries',
  'urgeLogs',
  'reminders',
];

export type CollectionState = { [K in CollectionName]: Record<string, Collections[K]> };

export interface Reminder {
  id: string;
  text: string;
  remindAt: number | null;
  doneAt: number | null;
  pinned?: boolean;
  createdAt: number;
  tz?: number;
}
