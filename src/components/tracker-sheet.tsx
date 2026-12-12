import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

import { FormColorRow, FormGroup, FormIconRow, FormInput } from '@/components/form';
import { Button, Row, Sheet, Txt, parseNum } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { deleteTracker, TRACKER_ICONS } from '@/lib/trackers';
import type { Tracker } from '@/lib/types';

export function TrackerSheet({ tracker, onClose }: { tracker: Tracker | null; onClose: () => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const stored = useStore((s) => (tracker ? s.trackers[tracker.id] : undefined));
  const [form, setForm] = useState<Tracker | null>(tracker);
  const [goal, setGoal] = useState(tracker?.goal ? String(tracker.goal) : '');
  const [step, setStep] = useState(String(tracker?.step ?? 1));
  if (!form) return null;
  const set = (patch: Partial<Tracker>) => setForm({ ...form, ...patch });
  const goalNum = goal.trim() ? parseNum(goal) : null;
  const stepNum = parseNum(step);
  const invalid = (goalNum !== null && (Number.isNaN(goalNum) || goalNum <= 0)) || stepNum === null || Number.isNaN(stepNum) || stepNum <= 0;

  const save = () => {
    if (!form.name.trim() || invalid) return;
    getState().put('trackers', { ...form, name: form.name.trim(), unit: form.unit.trim(), goal: goalNum, step: stepNum as number });
    onClose();
  };

  const remove = () => {
    const run = () => {
      deleteTracker(form.id);
      onClose();
      if (router.canGoBack()) router.back();
    };
    if (Platform.OS === 'web') return run();
    Alert.alert(t('tracker.deleteTitle'), t('tracker.deleteBody', { name: form.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <Sheet
      visible={!!tracker}
      onClose={onClose}
      title={stored ? t('tracker.edit') : t('tracker.new')}
      footer={
        <Row>
          {stored ? <Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={remove} /> : null}
          <Button flex label={t('common.save')} onPress={save} disabled={!form.name.trim() || invalid} />
        </Row>
      }
    >
      <FormGroup style={{ marginTop: 0 }}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('tracker.namePlaceholder')} />
        <FormIconRow label={t('tracker.icon')} icons={TRACKER_ICONS} value={form.icon} color={form.color} onChange={(icon) => set({ icon })} />
        <FormColorRow label={t('tracker.color')} value={form.color} onChange={(color) => set({ color })} />
      </FormGroup>
      <FormGroup>
        <FormInput label={t('tracker.unit')} value={form.unit} onChangeText={(unit) => set({ unit })} placeholder={t('tracker.unitPlaceholder')} />
        <FormInput label={t('tracker.goal')} value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="—" />
        <FormInput label={t('tracker.step')} value={step} onChangeText={setStep} keyboardType="decimal-pad" placeholder="1" />
      </FormGroup>
      {invalid ? (
        <Txt v="caption" color={c.danger} style={{ marginTop: space.sm }}>
          {t('common.invalidNumber')}
        </Txt>
      ) : null}
    </Sheet>
  );
}
