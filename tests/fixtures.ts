import { habitFromSuggestion, HABIT_SUGGESTIONS } from '@/lib/seed';
import { getState } from '@/lib/store';
import type { Med, MedKind } from '@/lib/types';

function draftMed(id: string, name: string, kind: MedKind, unit: string, seedHint: string, order: number, meal: Med['meal'] = 'any'): Med {
  return {
    id,
    name,
    product: '',
    kind,
    dose: '',
    unit,
    instructions: '',
    meal,
    times: [],
    frequency: 'daily',
    weekdays: [],
    intervalDays: 2,
    schedules: [],
    startDate: '',
    endDate: '',
    doctor: '',
    notes: '',
    status: 'draft',
    confirmed: false,
    remindersEnabled: true,
    snoozeMin: 15,
    seedHint,
    createdAt: Date.now() + order,
    order,
  };
}

export function addSampleData() {
  const s = getState();
  s.put(
    'meds',
    draftMed('seed-euthyrox', 'Euthyrox (levothyroxine)', 'rx', 'mcg', 'euthyrox', 0, 'before'),
    draftMed('seed-iron', 'Iron', 'supplement', 'mg', 'iron', 1),
    draftMed('seed-vitd', 'Vitamin D', 'vitamin', 'IU', 'vitd', 2),
    draftMed('seed-vitb', 'Vitamin B', 'vitamin', 'mg', 'vitb', 3),
    draftMed('seed-creatine', 'Creatine monohydrate', 'supplement', 'g', 'creatine', 4),
  );
  s.put('habits', ...HABIT_SUGGESTIONS.map((h, i) => habitFromSuggestion(h.id, 'en', i)!));
}
