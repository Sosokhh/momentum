import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BlockChoice } from '@/components/focus-start';
import { Button, Card, ChipGroup, Field, IconBadge, IconButton, Row, Screen, Segmented, Sheet, Stepper, Txt, SheetPresence } from '@/components/ui';
import { uid } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { FocusMode, FocusPreset } from '@/lib/types';

function PresetSheet({ initial, onClose }: { initial: FocusPreset; onClose: () => void }) {
  const { t, d } = useI18n();
  const habits = useStore((s) => s.habits);
  const exists = !!getState().focusPresets[initial.id];
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<FocusPreset>) => setForm((f) => ({ ...f, ...patch }));
  const activeHabits = Object.values(habits).filter((h) => !h.archived).sort((a, b) => a.order - b.order);
  const removable = exists && initial.kind === 'custom';

  return (
    <Sheet
      visible
      onClose={onClose}
      title={exists ? t('focus.presetEdit') : t('focus.presetNew')}
      footer={
        <Row>
          {removable ? (
            <Button
              kind="danger"
              icon="trash-outline"
              label={t('common.delete')}
              onPress={() => {
                getState().remove('focusPresets', form.id);
                onClose();
              }}
            />
          ) : null}
          <Button
            flex
            label={t('common.save')}
            onPress={() => {
              getState().put('focusPresets', { ...form, name: form.name.trim() || d.focus.presetKinds[form.kind], breakMin: form.mode === 'deep' ? 0 : form.breakMin || 5 });
              onClose();
            }}
          />
        </Row>
      }
    >
      <View style={{ gap: space.lg }}>
        <Field label={t('focus.presetName')} value={form.name} onChangeText={(name) => set({ name })} style={{ marginBottom: 0 }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt>{t('focus.duration')}</Txt>
          <Stepper value={form.minutes} min={5} max={240} step={5} onChange={(minutes) => set({ minutes })} suffix={t('common.minShort')} />
        </Row>
        <View style={{ gap: space.sm }}>
          <Segmented<FocusMode> value={form.mode} onChange={(mode) => set({ mode })} options={(['pomodoro', 'deep'] as const).map((m) => ({ value: m, label: d.focus.modes[m] }))} />
          {form.mode === 'pomodoro' ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt>{t('focus.breakMin')}</Txt>
              <Stepper value={form.breakMin || 5} min={1} max={60} onChange={(breakMin) => set({ breakMin })} suffix={t('common.minShort')} />
            </Row>
          ) : null}
        </View>
        <View style={{ gap: space.sm }}>
          <Txt v="label">{t('focus.blockApps')}</Txt>
          <BlockChoice value={form.selectionId ?? ''} onChange={(id) => set({ selectionId: id || null })} minutes={form.minutes} />
        </View>
        <View style={{ gap: space.sm }}>
          <Txt v="label">{t('focus.habit')}</Txt>
          <ChipGroup<string> value={form.habitId ?? ''} onChange={(id) => set({ habitId: id || null })} options={[{ value: '', label: t('focus.noHabit') }, ...activeHabits.map((h) => ({ value: h.id, label: h.name }))]} />
        </View>
      </View>
    </Sheet>
  );
}

export default function PresetsScreen() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const presets = useStore((s) => s.focusPresets);
  const selections = useStore((s) => s.blockSelections);
  const habits = useStore((s) => s.habits);
  const [editing, setEditing] = useState<FocusPreset | null>(null);
  const list = Object.values(presets).sort((a, b) => a.order - b.order);
  const blank = (): FocusPreset => ({ id: uid(), kind: 'custom', name: '', minutes: 30, breakMin: 5, mode: 'pomodoro', selectionId: null, habitId: null, order: list.length, createdAt: 0 });

  return (
    <Screen back title={t('focus.presets')} right={<IconButton icon="add" filled onPress={() => setEditing({ ...blank(), createdAt: list.length })} label={t('focus.presetNew')} />}>
      <Txt v="caption" style={{ marginTop: space.sm, marginBottom: space.lg }}>
        {t('focus.presetsHint')}
      </Txt>
      <View style={{ gap: space.md }}>
        {list.map((p) => {
          const sel = p.selectionId ? selections[p.selectionId] : undefined;
          const habit = p.habitId ? habits[p.habitId] : undefined;
          return (
            <Pressable key={p.id} onPress={() => setEditing(p)}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <IconBadge icon={p.mode === 'deep' ? 'flash' : 'timer'} color={c.focus} bg={c.focusSoft} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="h3">{p.name}</Txt>
                  <Txt v="caption">
                    {[`${p.minutes} ${t('common.minShort')}`, d.focus.modes[p.mode], sel ? t('focus.blockWith', { name: sel.name }) : null, habit ? habit.name : null].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
                <IconButton icon="create-outline" size={20} color={c.textDim} onPress={() => setEditing(p)} label={t('focus.presetEdit')} />
              </Card>
            </Pressable>
          );
        })}
      </View>
      <SheetPresence item={editing}>{(item) => <PresetSheet key={item.id} initial={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
