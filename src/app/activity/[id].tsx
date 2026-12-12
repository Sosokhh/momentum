import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ExercisePicker } from '@/components/exercise-picker';
import { FormDateRow, FormGroup, FormInput, FormPicker, FormRow, FormSwitch, FormTimeRow } from '@/components/form';
import { Button, IconButton, Row, Screen, Txt, type IconName } from '@/components/ui';
import { ACTIVITY_ICONS, WORKOUT_KINDS } from '@/lib/domain';
import { todayKey, uid } from '@/lib/dates';
import { deleteActivity } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { sortPreps } from '@/lib/prep';
import { getState, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Activity, ActivityKind } from '@/lib/types';

const KINDS: ActivityKind[] = [...WORKOUT_KINDS.slice(0, -1), 'rest', 'other'];

export default function ActivityEditor() {
  const params = useLocalSearchParams<{ id: string; weekday?: string }>();
  const { t, d } = useI18n();
  const { c } = useTheme();
  const activities = useStore((s) => s.activities);
  const exercises = useStore((s) => s.exercises);
  const preps = useStore((s) => s.preps);
  const existing = params.id !== 'new' ? activities[params.id] : undefined;
  const [form, setForm] = useState<Activity>(
    () =>
      existing ?? {
        id: uid(),
        title: '',
        kind: 'other',
        weekday: params.weekday !== undefined ? Number(params.weekday) : 0,
        date: null,
        time: '',
        duration: 45,
        optional: false,
        notes: '',
        exerciseIds: [],
        archived: false,
        createdAt: Date.now(),
      },
  );
  const [picking, setPicking] = useState(false);
  const [kindChosen, setKindChosen] = useState(!!existing);
  const set = (patch: Partial<Activity>) => setForm((f) => ({ ...f, ...patch }));
  const repeat = form.date === null;
  const prepOptions = [{ value: '', label: t('training.prepNone') }, ...sortPreps(Object.values(preps), todayKey()).map((p) => ({ value: p.id, label: p.name }))];
  const durationOptions = [...new Set([10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, form.duration])].sort((a, b) => a - b).map((n) => ({ value: n, label: `${n} ${t('common.minShort')}` }));

  if (params.id !== 'new' && !existing) {
    return (
      <Screen back title={t('training.editActivity')}>
        <Txt v="dim">{t('common.empty')}</Txt>
      </Screen>
    );
  }

  const save = () => {
    const title = form.title.trim() || d.training.kinds[form.kind];
    getState().put('activities', { ...form, title });
    router.back();
  };

  const remove = () =>
    Alert.alert(t('common.deleteConfirmTitle'), t('common.deleteConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteActivity(form.id);
          router.back();
        },
      },
    ]);

  return (
    <Screen
      back
      title={existing ? t('training.editActivity') : t('training.newActivity')}
      right={existing ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} label={t('common.delete')} /> : null}
      footer={<Button label={t('common.save')} onPress={save} />}
    >
      <FormGroup style={{ marginTop: 0 }}>
        <FormInput value={form.title} onChangeText={(title) => set({ title })} placeholder={kindChosen ? d.training.kinds[form.kind] : t('common.name')} />
        <FormPicker<ActivityKind> label={t('training.fields.kind')} value={kindChosen ? form.kind : ('' as ActivityKind)} placeholder={t('training.chooseType')} onChange={(kind) => { setKindChosen(true); set({ kind }); }} options={KINDS.map((k) => ({ value: k, label: d.training.kinds[k], icon: ACTIVITY_ICONS[k] as IconName }))} />
      </FormGroup>

      {prepOptions.length > 1 ? (
        <FormGroup title={t('training.prepTitle')}>
          <FormPicker<string> label={t('training.prepFor')} value={form.prepId ?? ''} onChange={(prepId) => set({ prepId: prepId || undefined })} options={prepOptions} />
        </FormGroup>
      ) : null}

      <FormGroup title={t('training.fields.day')}>
        <FormPicker<'weekly' | 'once'>
          label={t('meds.repeat')}
          value={repeat ? 'weekly' : 'once'}
          onChange={(v) => set(v === 'weekly' ? { date: null, weekday: form.weekday ?? 0 } : { date: todayKey(), weekday: null })}
          options={[
            { value: 'weekly', label: t('training.fields.repeatWeekly') },
            { value: 'once', label: t('training.fields.oneOffDate') },
          ]}
        />
        {repeat ? (
          <FormPicker<number> label={t('training.fields.day')} value={form.weekday ?? 0} onChange={(weekday) => set({ weekday })} options={d.weekdays.map((w, i) => ({ value: i, label: w }))} />
        ) : (
          <FormDateRow label={t('common.date')} value={form.date ?? todayKey()} onChange={(date) => set({ date })} />
        )}
        <FormTimeRow label={t('training.fields.time')} value={form.time} onChange={(time) => set({ time })} onClear={() => set({ time: '' })} />
        <FormPicker<number> label={t('training.fields.duration')} value={form.duration} onChange={(duration) => set({ duration })} options={durationOptions} />
        <FormSwitch label={t('training.fields.optional')} value={form.optional} onChange={(optional) => set({ optional })} />
      </FormGroup>

      <FormGroup title={t('training.fields.exercises')}>
        {form.exerciseIds.map((eid, i) => (
          <FormRow
            key={eid}
            label={exercises[eid]?.name ?? '—'}
            right={
              <Row gap={0}>
                {i > 0 ? <IconButton icon="arrow-up" label={t('common.moveUp')} size={18} color={c.textDim} onPress={() => set({ exerciseIds: form.exerciseIds.map((x, j) => (j === i - 1 ? eid : j === i ? form.exerciseIds[i - 1] : x)) })} /> : null}
                <IconButton icon="close" label={t('common.remove')} size={18} color={c.textFaint} onPress={() => set({ exerciseIds: form.exerciseIds.filter((x) => x !== eid) })} />
              </Row>
            }
          />
        ))}
        <FormRow label={`+ ${t('training.fields.addExercise')}`} color={c.accent} chevron={false} onPress={() => setPicking(true)} />
      </FormGroup>

      <FormGroup>
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
      </FormGroup>

      <ExercisePicker visible={picking} onClose={() => setPicking(false)} exclude={form.exerciseIds} onPick={(e) => set({ exerciseIds: [...form.exerciseIds, e.id] })} />
    </Screen>
  );
}
