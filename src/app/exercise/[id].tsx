import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { CATEGORIES } from '@/components/exercise-picker';
import { LineChart } from '@/components/charts';
import { Button, Card, ChipGroup, Empty, Field, ListRow, Screen, Section, Txt } from '@/components/ui';
import { personalRecord } from '@/lib/domain';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space } from '@/lib/theme';
import type { Exercise, ExerciseCategory, ExerciseMetric } from '@/lib/types';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtDate, fmtShortDate } = useI18n();
  const exercises = useStore((s) => s.exercises);
  const workouts = useStore((s) => s.workouts);
  const existing = exercises[id];
  const [form, setForm] = useState<Exercise | undefined>(existing);
  const history = useMemo(() => {
    const out: { workoutId: string; date: string; sets: string }[] = [];
    for (const w of Object.values(workouts)) {
      for (const ex of w.exercises) {
        if (ex.exerciseId !== id) continue;
        const done = ex.sets.filter((s) => s.done);
        if (done.length === 0) continue;
        const sets = done
          .map((s) => (ex.metric === 'weight' ? `${s.weight ?? '–'}×${s.reps ?? '–'}` : ex.metric === 'reps' ? `${s.reps}` : ex.metric === 'time' ? `${s.seconds}${t('common.secShort')}` : `${s.distance}${t('common.meters')}`))
          .join(', ');
        out.push({ workoutId: w.id, date: w.date, sets });
      }
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [workouts, id, t]);
  const series = useMemo(() => {
    if (!existing) return [];
    const byDate: Record<string, number> = {};
    for (const w of Object.values(workouts)) {
      for (const ex of w.exercises) {
        if (ex.exerciseId !== id) continue;
        for (const s of ex.sets) {
          if (!s.done) continue;
          const v = existing.metric === 'weight' ? s.weight : existing.metric === 'reps' ? s.reps : existing.metric === 'time' ? s.seconds : s.distance;
          if (v !== null) byDate[w.date] = Math.max(byDate[w.date] ?? 0, v);
        }
      }
    }
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({ label: fmtShortDate(date), value }));
  }, [workouts, id, existing, fmtShortDate]);

  if (!existing || !form) {
    return (
      <Screen back title={t('training.library')}>
        <Txt v="dim">{t('common.empty')}</Txt>
      </Screen>
    );
  }
  const pr = personalRecord(workouts, existing);
  const set = (patch: Partial<Exercise>) => setForm({ ...form, ...patch });

  return (
    <Screen
      back
      title={existing.name}
      footer={
        <Button
          label={t('common.save')}
          onPress={() => {
            if (!form.name.trim()) return;
            getState().put('exercises', { ...form, name: form.name.trim() });
            router.back();
          }}
        />
      }
    >
      <Card style={{ gap: space.xs }}>
        <Txt v="label">{t('training.pr')}</Txt>
        <Txt v="h1">{pr ? `${pr.value}${existing.metric === 'weight' ? ` ${t('common.kg')} × ${pr.reps ?? '–'}` : ''}` : '—'}</Txt>
        {pr ? <Txt v="caption">{fmtDate(pr.date)}</Txt> : <Txt v="caption">{t('training.noPr')}</Txt>}
      </Card>

      {series.length > 1 ? (
        <Section title={t('progress.strength')}>
          <Card>
            <LineChart points={series} />
          </Card>
        </Section>
      ) : null}

      <Section title={t('training.exerciseHistory')}>
        <Card list>
          {history.length === 0 ? <Empty text={t('training.noEntries')} /> : null}
          {history.slice(0, 20).map((h, i) => (
            <ListRow key={`${h.workoutId}${i}`} title={fmtDate(h.date)} subtitle={h.sets} last={i === Math.min(history.length, 20) - 1} onPress={() => router.push(`/workout/${h.workoutId}`)} />
          ))}
        </Card>
      </Section>

      <Section title={t('common.edit')}>
        <Field label={t('common.name')} value={form.name} onChangeText={(name) => set({ name })} error={!form.name.trim() ? t('common.required') : null} />
        <ChipGroup<ExerciseCategory> value={form.category} onChange={(category) => set({ category })} options={CATEGORIES.map((k) => ({ value: k, label: d.training.categories[k] }))} />
        <Txt v="dim" style={{ marginVertical: space.sm }}>
          {t('training.fields.metric')}
        </Txt>
        <ChipGroup<ExerciseMetric> value={form.metric} onChange={(metric) => set({ metric })} options={(['weight', 'reps', 'time', 'distance'] as ExerciseMetric[]).map((k) => ({ value: k, label: d.training.metrics[k] }))} />
        <Field label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline style={{ marginTop: space.md }} />
        <Button
          kind="danger"
          label={t('common.archive')}
          onPress={() =>
            Alert.alert(t('common.archive'), existing.name, [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.archive'),
                onPress: () => {
                  getState().put('exercises', { ...existing, archived: true });
                  router.back();
                },
              },
            ])
          }
        />
      </Section>
    </Screen>
  );
}
