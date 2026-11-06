import { useMemo, useState } from 'react';

import { Chip, Field, ListRow, Row, Sheet } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Exercise, ExerciseCategory } from '@/lib/types';

export const CATEGORIES: ExerciseCategory[] = ['upper', 'lower', 'core', 'balance', 'knee', 'mobility', 'swimming', 'conditioning'];

export function ExercisePicker({ visible, onClose, onPick, exclude = [] }: { visible: boolean; onClose: () => void; onPick: (e: Exercise) => void; exclude?: string[] }) {
  const { t, d } = useI18n();
  const exercises = useStore((s) => s.exercises);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<ExerciseCategory | null>(null);
  const list = useMemo(
    () =>
      Object.values(exercises)
        .filter((e) => !e.archived && !exclude.includes(e.id) && (!cat || e.category === cat) && e.name.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [exercises, exclude, cat, query],
  );
  return (
    <Sheet visible={visible} onClose={onClose} title={t('training.fields.addExercise')}>
      <Field value={query} onChangeText={setQuery} placeholder={t('common.select')} />
      <Row wrap style={{ marginBottom: 8 }}>
        <Chip label={t('meds.filterAll')} selected={!cat} onPress={() => setCat(null)} />
        {CATEGORIES.map((k) => (
          <Chip key={k} label={d.training.categories[k]} selected={cat === k} onPress={() => setCat(k)} />
        ))}
      </Row>
      {list.map((e, i) => (
        <ListRow
          key={e.id}
          title={e.name}
          subtitle={`${d.training.categories[e.category]} · ${d.training.metrics[e.metric]}`}
          last={i === list.length - 1}
          onPress={() => {
            onPick(e);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
