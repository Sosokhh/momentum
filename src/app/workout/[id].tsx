import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable } from 'react-native';

import { TextInput } from '@/components/text';
import { ExercisePicker } from '@/components/exercise-picker';
import { FormDateRow, FormGroup, FormInput, FormPicker, FormRow } from '@/components/form';
import { Button, Card, DayLockedNote, IconButton, Row, Screen, Section, Txt, parseNum, tap, type IconName } from '@/components/ui';
import { firstEditableDay, isEditableDay, todayKey } from '@/lib/dates';
import { ACTIVITY_ICONS, lastSetsFor, newWorkout, personalRecord, setActivityStatus, WORKOUT_KINDS } from '@/lib/domain';
import { deleteWorkout } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { radius, space, useTheme } from '@/lib/theme';
import type { ActivityKind, ExerciseMetric, Workout, WorkoutExercise, WorkoutSet } from '@/lib/types';

function NumInput({ value, onChange, placeholder, width = 64 }: { value: number | null; onChange: (v: number | null) => void; placeholder: string; width?: number }) {
  const { c } = useTheme();
  const [text, setText] = useState(value === null ? '' : String(value));
  const n = parseNum(text);
  const invalid = Number.isNaN(n) || (n !== null && n < 0);
  return (
    <TextInput
      value={text}
      onChangeText={(v) => {
        setText(v);
        const parsed = parseNum(v);
        if (parsed === null) onChange(null);
        else if (!Number.isNaN(parsed) && parsed >= 0) onChange(parsed);
      }}
      placeholder={placeholder}
      placeholderTextColor={c.textFaint}
      keyboardType="decimal-pad"
      style={{
        width,
        minHeight: 40,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: invalid ? c.danger : c.border,
        backgroundColor: c.surface,
        color: c.text,
        textAlign: 'center',
        fontSize: 16,
        fontVariant: ['tabular-nums'],
      }}
    />
  );
}

function setSummary(metric: ExerciseMetric, s: WorkoutSet, units: { kg: string; s: string; m: string }) {
  if (metric === 'weight') return `${s.weight ?? '–'}${units.kg} × ${s.reps ?? '–'}`;
  if (metric === 'reps') return `${s.reps ?? '–'}`;
  if (metric === 'time') return `${s.seconds ?? '–'}${units.s}`;
  return `${s.distance ?? '–'}${units.m}`;
}

export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ id: string; activityId?: string; date?: string }>();
  const { t, d } = useI18n();
  const { c } = useTheme();
  const workouts = useStore((s) => s.workouts);
  const exercises = useStore((s) => s.exercises);
  const activities = useStore((s) => s.activities);
  const existing = params.id !== 'new' ? workouts[params.id] : undefined;
  const [form, setForm] = useState<Workout>(() => {
    if (existing) return existing;
    const activity = params.activityId ? (activities[params.activityId] ?? null) : null;
    return newWorkout(params.date ?? todayKey(), activity, exercises, workouts);
  });
  const [picking, setPicking] = useState(false);
  const [kindChosen, setKindChosen] = useState(!!existing || !!params.activityId);
  const set = (patch: Partial<Workout>) => setForm((f) => ({ ...f, ...patch }));
  const units = { kg: t('common.kg'), s: t('common.secShort'), m: t('common.meters') };

  if (params.id !== 'new' && !existing) {
    return (
      <Screen back title={t('training.workoutTitle')}>
        <Txt v="dim">{t('common.empty')}</Txt>
      </Screen>
    );
  }

  const updateExercise = (i: number, patch: Partial<WorkoutExercise>) =>
    setForm((f) => ({ ...f, exercises: f.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));
  const updateSet = (i: number, si: number, patch: Partial<WorkoutSet>) =>
    setForm((f) => ({
      ...f,
      exercises: f.exercises.map((e, j) => (j === i ? { ...e, sets: e.sets.map((s, k) => (k === si ? { ...s, ...patch } : s)) } : e)),
    }));

  const persist = (completed: boolean) => {
    const workout: Workout = { ...form, completed, title: form.title.trim() || d.training.kinds[form.kind] };
    getState().put('workouts', workout);
    if (workout.activityId && completed) {
      const activity = getState().activities[workout.activityId];
      if (activity) setActivityStatus(activity, workout.date, 'done', workout.id);
    }
    router.back();
  };

  const remove = () =>
    Alert.alert(t('training.deleteWorkout'), t('common.deleteConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteWorkout(form.id);
          router.back();
        },
      },
    ]);

  const locked = !!existing && !isEditableDay(existing.date);
  const durationOptions = [...new Set([0, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, form.durationMin])].sort((a, b) => a - b).map((n) => ({ value: n, label: `${n} ${t('common.minShort')}` }));

  return (
    <Screen
      back
      title={form.title || t('training.workoutTitle')}
      right={existing && !locked ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} label={t('training.deleteWorkout')} /> : null}
      footer={
        locked ? (
          <DayLockedNote />
        ) : (
          <Row>
            <Button flex kind="secondary" label={t('common.save')} onPress={() => persist(form.completed)} />
            <Button flex icon="checkmark" label={t('training.complete')} onPress={() => persist(true)} />
          </Row>
        )
      }
    >
      <FormGroup style={{ marginTop: 0 }} footer={form.kind === 'swim' ? t('training.swimNote') : undefined}>
        <FormInput value={form.title} onChangeText={(title) => set({ title })} placeholder={kindChosen ? d.training.kinds[form.kind] : t('common.name')} />
        <FormPicker<ActivityKind> label={t('training.fields.kind')} value={kindChosen ? form.kind : ('' as ActivityKind)} placeholder={t('training.chooseType')} onChange={(kind) => { setKindChosen(true); set({ kind }); }} options={WORKOUT_KINDS.map((k) => ({ value: k, label: d.training.kinds[k], icon: ACTIVITY_ICONS[k] as IconName }))} />
        <FormDateRow label={t('common.date')} value={form.date} onChange={(date) => set({ date })} min={firstEditableDay()} max={todayKey()} />
        <FormPicker<number> label={t('training.fields.duration')} value={form.durationMin} onChange={(durationMin) => set({ durationMin })} options={durationOptions} />
        {form.kind === 'swim' ? (
          <FormInput
            label={t('training.fields.distance')}
            value={form.distanceM === null ? '' : String(form.distanceM)}
            onChangeText={(v) => {
              const n = parseNum(v);
              set({ distanceM: n === null || Number.isNaN(n) ? null : n });
            }}
            keyboardType="decimal-pad"
            placeholder="0 m"
          />
        ) : null}
      </FormGroup>

      <Txt v="caption" style={{ marginTop: space.lg }}>
        {t('training.noLoadChange')}
      </Txt>

      {form.exercises.map((ex, i) => {
        const lib = exercises[ex.exerciseId];
        const last = lastSetsFor(workouts, ex.exerciseId, form.id);
        const pr = lib ? personalRecord(workouts, lib) : null;
        return (
          <Section key={`${ex.exerciseId}${i}`} title={ex.name} action={<IconButton icon="close" label={t('common.remove')} size={18} color={c.textFaint} onPress={() => setForm((f) => ({ ...f, exercises: f.exercises.filter((_, j) => j !== i) }))} />}>
            <Card style={{ gap: space.sm }}>
              {last ? <Txt v="caption">{t('training.lastTime', { value: last.sets.filter((s) => s.done).map((s) => setSummary(ex.metric, s, units)).join(', ') })}</Txt> : null}
              {pr ? (
                <Txt v="caption" color={c.accent}>
                  {t('training.pr')}: {setSummary(ex.metric, { reps: pr.reps, weight: pr.value, seconds: pr.value, distance: pr.value, done: true }, units)}
                </Txt>
              ) : null}
              {ex.sets.map((s, si) => (
                <Row key={si} style={{ justifyContent: 'space-between' }}>
                  <Txt v="dim" style={{ width: 24 }}>
                    {si + 1}
                  </Txt>
                  <Row style={{ flex: 1 }}>
                    {ex.metric === 'weight' ? (
                      <>
                        <NumInput value={s.weight} onChange={(weight) => updateSet(i, si, { weight })} placeholder={t('common.kg')} />
                        <Txt v="dim">×</Txt>
                        <NumInput value={s.reps} onChange={(reps) => updateSet(i, si, { reps })} placeholder={t('common.reps')} />
                      </>
                    ) : null}
                    {ex.metric === 'reps' ? <NumInput value={s.reps} onChange={(reps) => updateSet(i, si, { reps })} placeholder={t('common.reps')} width={90} /> : null}
                    {ex.metric === 'time' ? <NumInput value={s.seconds} onChange={(seconds) => updateSet(i, si, { seconds })} placeholder={t('common.secShort')} width={90} /> : null}
                    {ex.metric === 'distance' ? <NumInput value={s.distance} onChange={(distance) => updateSet(i, si, { distance })} placeholder={t('common.meters')} width={90} /> : null}
                  </Row>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: s.done }}
                    hitSlop={6}
                    onPress={() => {
                      tap();
                      updateSet(i, si, { done: !s.done });
                    }}
                  >
                    <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={30} color={s.done ? c.success : c.textFaint} />
                  </Pressable>
                  <IconButton icon="remove-circle-outline" label={t('common.remove')} size={20} color={c.textFaint} onPress={() => updateExercise(i, { sets: ex.sets.filter((_, k) => k !== si) })} />
                </Row>
              ))}
              <Row>
                <Button
                  small
                  kind="secondary"
                  icon="add"
                  label={t('training.addSet')}
                  onPress={() => {
                    const prev = ex.sets[ex.sets.length - 1];
                    updateExercise(i, { sets: [...ex.sets, prev ? { ...prev, done: false } : { reps: null, weight: null, seconds: null, distance: null, done: false }] });
                  }}
                />
              </Row>
              <Row>
                <Txt v="caption" style={{ flex: 1 }}>
                  {t('training.fields.rest')}
                </Txt>
                <NumInput value={ex.restSec} onChange={(restSec) => updateExercise(i, { restSec })} placeholder="90" />
              </Row>
              <FormGroup style={{ marginTop: 0 }}>
                <FormInput value={ex.notes} onChangeText={(notes) => updateExercise(i, { notes })} placeholder={t('common.note')} />
              </FormGroup>
            </Card>
          </Section>
        );
      })}

      <FormGroup>
        <FormRow label={`+ ${t('training.fields.addExercise')}`} color={c.accent} chevron={false} onPress={() => setPicking(true)} />
      </FormGroup>

      <FormGroup>
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
      </FormGroup>

      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(e) => {
          const last = lastSetsFor(workouts, e.id);
          const sets = last ? last.sets.filter((s) => s.done).map((s) => ({ ...s, done: false })) : [{ reps: null, weight: null, seconds: null, distance: null, done: false }];
          setForm((f) => ({ ...f, exercises: [...f.exercises, { exerciseId: e.id, name: e.name, metric: e.metric, sets, restSec: last?.restSec ?? null, notes: '' }] }));
        }}
      />
    </Screen>
  );
}
