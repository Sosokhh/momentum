import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { CATEGORIES } from '@/components/exercise-picker';
import { Banner, Button, Card, ChipGroup, Field, IconButton, ListRow, Screen, Section, Sheet, Txt } from '@/components/ui';
import { uid } from '@/lib/dates';
import { personalRecord } from '@/lib/domain';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space } from '@/lib/theme';
import type { ExerciseCategory, ExerciseMetric } from '@/lib/types';

export default function Library() {
  const { t, d } = useI18n();
  const exercises = useStore((s) => s.exercises);
  const workouts = useStore((s) => s.workouts);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('knee');
  const [metric, setMetric] = useState<ExerciseMetric>('reps');
  const [tried, setTried] = useState(false);
  const list = useMemo(
    () => Object.values(exercises).filter((e) => !e.archived && e.name.toLowerCase().includes(query.trim().toLowerCase())),
    [exercises, query],
  );

  const add = () => {
    setTried(true);
    if (!name.trim()) return;
    getState().put('exercises', { id: uid(), name: name.trim(), category, metric, notes: '', custom: true, archived: false });
    setName('');
    setTried(false);
    setAdding(false);
  };

  return (
    <Screen back title={t('training.library')} right={<IconButton icon="add" filled onPress={() => setAdding(true)} label={t('training.newExercise')} />}>
      <Field value={query} onChangeText={setQuery} placeholder={t('common.select')} />
      {CATEGORIES.map((cat) => {
        const items = list.filter((e) => e.category === cat).sort((a, b) => a.name.localeCompare(b.name));
        if (items.length === 0 && cat !== 'knee') return null;
        return (
          <Section key={cat} title={d.training.categories[cat]}>
            {cat === 'knee' ? <Banner text={t('training.kneeNote')} /> : null}
            {items.length > 0 ? (
              <Card list style={{ marginTop: cat === 'knee' ? space.sm : 0 }}>
                {items.map((e, i) => {
                  const pr = personalRecord(workouts, e);
                  return (
                    <ListRow
                      key={e.id}
                      title={e.name}
                      subtitle={[d.training.metrics[e.metric], pr ? `${t('training.best')}: ${pr.value}` : null].filter(Boolean).join(' · ')}
                      last={i === items.length - 1}
                      onPress={() => router.push(`/exercise/${e.id}`)}
                    />
                  );
                })}
              </Card>
            ) : (
              <Button
                small
                kind="secondary"
                icon="add"
                label={t('training.newExercise')}
                onPress={() => {
                  setCategory('knee');
                  setAdding(true);
                }}
                style={{ alignSelf: 'flex-start', marginTop: space.sm }}
              />
            )}
          </Section>
        );
      })}

      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('training.newExercise')} footer={<Button label={t('common.save')} onPress={add} />}>
        <Field label={t('common.name')} value={name} onChangeText={setName} error={tried && !name.trim() ? t('common.required') : null} />
        <Txt v="dim" style={{ marginBottom: space.sm }}>
          {t('training.fields.category')}
        </Txt>
        <ChipGroup<ExerciseCategory> value={category} onChange={setCategory} options={CATEGORIES.map((k) => ({ value: k, label: d.training.categories[k] }))} />
        <Txt v="dim" style={{ marginVertical: space.sm }}>
          {t('training.fields.metric')}
        </Txt>
        <ChipGroup<ExerciseMetric> value={metric} onChange={setMetric} options={(['weight', 'reps', 'time', 'distance'] as ExerciseMetric[]).map((k) => ({ value: k, label: d.training.metrics[k] }))} />
      </Sheet>
    </Screen>
  );
}
