import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { FormColorRow, FormDateRow, FormGroup, FormIconRow, FormInput, FormPicker, FormSwitch } from '@/components/form';
import { Button, ChipGroup, DayLockedNote, Row, Sheet, Txt, type IconName } from '@/components/ui';
import { firstEditableDay, isEditableDay, todayKey, uid } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { LEARN_ICONS, LEARN_PRESETS, topicColors } from '@/lib/learn';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { LearnSession, LearnTopic } from '@/lib/types';

export function TopicBadge({ topic, size = 44, bg }: { topic: Pick<LearnTopic, 'icon' | 'color'>; size?: number; bg?: string }) {
  const { c } = useTheme();
  const { fg, soft } = topicColors(c, topic.color);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? soft }}>
      <Ionicons name={topic.icon as IconName} size={size * 0.5} color={fg} />
    </View>
  );
}

export function TopicSheet({ topic, onClose }: { topic: LearnTopic | null; onClose: () => void }) {
  const { t, d, fmtMin } = useI18n();
  const stored = useStore((s) => (topic ? s.learnTopics[topic.id] : undefined));
  const [form, setForm] = useState<LearnTopic | null>(topic);
  if (!form) return null;
  const goalOptions = [...new Set([30, 60, 90, 120, 150, 180, 240, 300, 420, 600, form.weeklyGoalMin])].sort((a, b) => a - b).map((n) => ({ value: n, label: fmtMin(n) }));
  const set = (patch: Partial<LearnTopic>) => setForm({ ...form, ...patch });

  const save = () => {
    if (!form.name.trim()) return;
    getState().put('learnTopics', { ...form, name: form.name.trim() });
    onClose();
  };

  const remove = () => {
    const run = () => {
      const s = getState();
      s.remove('resources', ...Object.values(s.resources).filter((r) => r.topicId === form.id).map((r) => r.id));
      s.remove('concepts', ...Object.values(s.concepts).filter((k) => k.topicId === form.id).map((k) => k.id));
      s.remove('learnTopics', form.id);
      onClose();
      router.replace('/learning');
    };
    const body = t('learning.deleteTopicBody', { name: form.name });
    if (Platform.OS === 'web') return run();
    Alert.alert(t('learning.deleteTopic'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <Sheet
      visible={!!topic}
      onClose={onClose}
      title={stored ? t('learning.editTopic') : t('learning.addTopic')}
      footer={
        <Row>
          {stored ? <Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={remove} /> : null}
          <Button flex label={t('common.save')} onPress={save} disabled={!form.name.trim()} />
        </Row>
      }
    >
      {!stored ? (
        <View style={{ gap: space.sm, marginBottom: space.lg }}>
          <Txt v="label">{t('learning.quickStart')}</Txt>
          <ChipGroup<string>
            value=""
            onChange={(key) => {
              const p = LEARN_PRESETS.find((x) => x.key === key);
              if (p) set({ name: d.learning.presets[p.key], icon: p.icon, color: p.color });
            }}
            options={LEARN_PRESETS.map((p) => ({ value: p.key, label: d.learning.presets[p.key] }))}
          />
        </View>
      ) : null}
      <FormGroup style={{ marginTop: 0 }} footer={t('learning.journalHint')}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('learning.namePlaceholder')} />
        <FormIconRow label={t('learning.icon')} icons={LEARN_ICONS} value={form.icon} color={form.color} onChange={(icon) => set({ icon })} />
        <FormColorRow label={t('learning.color')} value={form.color} onChange={(color) => set({ color })} />
        <FormPicker<number> label={t('learning.weeklyGoal')} value={form.weeklyGoalMin} onChange={(weeklyGoalMin) => set({ weeklyGoalMin })} options={goalOptions} />
        <FormSwitch label={t('learning.journal')} value={form.journal} onChange={(journal) => set({ journal })} />
      </FormGroup>
    </Sheet>
  );
}

export function newTopic(order: number): LearnTopic {
  return { id: uid(), name: '', icon: 'book', color: 'learn', weeklyGoalMin: 120, journal: false, order, createdAt: Date.now() };
}

export function SessionSheet({ session, onClose }: { session: LearnSession | null; onClose: () => void }) {
  const { t } = useI18n();
  const stored = useStore((s) => (session ? s.learnSessions[session.id] : undefined));
  const [form, setForm] = useState<LearnSession | null>(session);
  if (!form) return null;
  const locked = !!stored && !isEditableDay(stored.date);
  const save = () => {
    if (form.minutes < 1 || locked) return;
    getState().put('learnSessions', { ...form, topic: form.topic.trim(), notes: form.notes.trim() });
    onClose();
  };
  return (
    <Sheet
      visible={!!session}
      onClose={onClose}
      title={stored ? t('learning.editSession') : t('learning.logSession')}
      footer={
        locked ? (
          <DayLockedNote />
        ) : (
          <Row>
            {stored ? (
              <Button
                kind="danger"
                icon="trash-outline"
                label={t('common.delete')}
                onPress={() => {
                  getState().remove('learnSessions', form.id);
                  onClose();
                }}
              />
            ) : null}
            <Button flex label={t('common.save')} onPress={save} disabled={form.minutes < 1} />
          </Row>
        )
      }
    >
      <FormGroup style={{ marginTop: 0 }}>
        <FormInput
          label={t('learning.minutes')}
          value={form.minutes ? String(form.minutes) : ''}
          onChangeText={(v) => setForm({ ...form, minutes: Math.max(0, Math.round(Number(v.replace(',', '.')) || 0)) })}
          keyboardType="number-pad"
          placeholder="0"
        />
        <FormDateRow label={t('common.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} min={locked ? undefined : firstEditableDay()} max={todayKey()} />
        <FormInput value={form.topic} onChangeText={(topic) => setForm({ ...form, topic })} placeholder={t('learning.whatStudied')} />
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => setForm({ ...form, notes })} multiline />
      </FormGroup>
    </Sheet>
  );
}
