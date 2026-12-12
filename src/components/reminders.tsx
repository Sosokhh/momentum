import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutUp, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { layout } from '@/components/motion';

import { CheckCircle } from '@/components/rows';
import { SwipeToDelete } from '@/components/swipe-delete';
import { Button, Card, Chip, FadeScroll, Field, IconButton, Row, Section, Sheet, TimeField, Toggle, Txt, type IconName } from '@/components/ui';
import { addDays, timeOf, toKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { deleteReminder, MORNING, remindLocal, remindTime, saveReminder, toggleReminder, whenOptions, type ReminderWhen } from '@/lib/reminders';
import { getState } from '@/lib/store';
import { radius, space, useTheme } from '@/lib/theme';
import type { Reminder } from '@/lib/types';

function useWhenLabel() {
  const { t, fmtDate } = useI18n();
  return (ms: number, now: number) => {
    const key = toKey(new Date(ms));
    const today = toKey(new Date(now));
    const day = key === today ? t('common.today') : key === addDays(today, 1) ? t('common.tomorrow') : fmtDate(key);
    return `${day}, ${timeOf(ms)}`;
  };
}

function ReminderRow({ item, now, last, onEdit }: { item: Reminder; now: number; last: boolean; onEdit: (item: Reminder) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const whenLabel = useWhenLabel();
  const done = item.doneAt !== null;
  const local = remindLocal(item);
  const late = !done && local !== null && local <= now;
  const tint = late ? c.warning : c.textDim;
  const fade = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    fade.set(withTiming(done ? 1 : 0, { duration: 260 }));
  }, [done, fade]);
  const dim = useAnimatedStyle(() => ({ opacity: 1 - fade.get() * 0.55 }));
  return (
    <SwipeToDelete name={item.text} onDelete={() => deleteReminder(item.id)}>
      <Row gap={space.md} style={{ paddingVertical: space.md, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }}>
        <CheckCircle mark={done ? 'done' : 'due'} label={t('reminders.markDone')} onPress={() => toggleReminder(item.id)} />
        <Pressable onPress={() => onEdit(item)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}>
          <Animated.View style={[{ gap: 2 }, dim]}>
          <Txt style={done ? { textDecorationLine: 'line-through' } : null}>{item.text}</Txt>
          {local !== null ? (
            <Row gap={4}>
              <Ionicons name="notifications-outline" size={13} color={tint} />
              <Txt v="caption" color={tint}>
                {whenLabel(local, now)}
              </Txt>
            </Row>
          ) : null}
          </Animated.View>
        </Pressable>
        {item.pinned ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={dim}>
            <Ionicons name="lock-closed-outline" size={16} color={c.textDim} accessibilityLabel={t('reminders.pinned')} />
          </Animated.View>
        ) : null}
      </Row>
    </SwipeToDelete>
  );
}

export function RemindersSection({ items, now, onAdd, onEdit }: { items: Reminder[]; now: number; onAdd: () => void; onEdit: (item: Reminder) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  if (items.length === 0) return null;
  return (
    <Section title={t('reminders.title')} icon="notifications" color={c.accent} action={<IconButton icon="add" onPress={onAdd} label={t('reminders.add')} />}>
      <Card list>
        {items.map((item, i) => (
          <Animated.View key={item.id} layout={layout} entering={FadeInDown.duration(260)} exiting={FadeOut.duration(180)}>
            <ReminderRow item={item} now={now} last={i === items.length - 1} onEdit={onEdit} />
          </Animated.View>
        ))}
      </Card>
    </Section>
  );
}

const WHEN_ICONS: Record<ReminderWhen, IconName> = {
  keep: 'time-outline',
  none: 'notifications-off-outline',
  tonight: 'moon-outline',
  tomorrowMorning: 'sunny-outline',
  custom: 'calendar-outline',
};

function PinRow({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <View style={[styles.pinRow, { backgroundColor: c.surface }]}>
      <Ionicons name="lock-closed-outline" size={18} color={c.info} />
      <View style={{ flex: 1 }}>
        <Txt>{t('reminders.pin')}</Txt>
        <Txt v="caption">{t('reminders.pinHint')}</Txt>
      </View>
      <Toggle value={value} onChange={onChange} label={t('reminders.pin')} />
    </View>
  );
}

export function ReminderSheet({ item, onClose }: { item: Reminder; onClose: () => void }) {
  const { t, d } = useI18n();
  const whenLabel = useWhenLabel();
  const [openedAt] = useState(() => Date.now());
  const [isNew] = useState(() => !getState().reminders[item.id]);
  const [text, setText] = useState(item.text);
  const [when, setWhen] = useState<ReminderWhen>(item.remindAt !== null ? 'keep' : 'none');
  const [custom, setCustom] = useState(() => {
    const local = remindLocal(item);
    return local !== null ? timeOf(local) : MORNING;
  });
  const [pinned, setPinned] = useState(item.pinned === true);
  const kept = remindLocal(item);
  const label = (option: ReminderWhen) => (option === 'keep' && kept !== null ? whenLabel(kept, openedAt) : d.reminders.whenOptions[option]);

  const save = () => {
    if (saveReminder(item, text, remindTime(when, Date.now(), custom, item.remindAt), pinned)) onClose();
  };
  const remove = () => {
    deleteReminder(item.id);
    onClose();
  };

  return (
    <Sheet
      visible
      fit
      onClose={onClose}
      title={isNew ? t('reminders.newTitle') : t('reminders.editTitle')}
      footer={
        <View style={{ gap: space.xs }}>
          <Button label={t('common.save')} onPress={save} disabled={!text.trim()} />
          {isNew ? null : <Button small kind="ghost" label={t('common.delete')} onPress={remove} />}
        </View>
      }
    >
      <Field autoFocus={isNew} value={text} onChangeText={setText} placeholder={t('reminders.placeholder')} multiline />
      <Txt v="caption" style={{ marginBottom: space.sm }}>
        {t('reminders.when')}
      </Txt>
      <FadeScroll style={styles.chipScroll} contentContainerStyle={styles.chipStrip}>
        {whenOptions(openedAt, item.remindAt).map((option) => (
          <Chip key={option} small icon={WHEN_ICONS[option]} label={label(option)} selected={when === option} onPress={() => setWhen(option)} />
        ))}
      </FadeScroll>
      {when === 'custom' ? (
        <Animated.View entering={FadeInDown.springify().damping(16)} exiting={FadeOutUp.duration(160)}>
          <TimeField value={custom} onChange={setCustom} />
        </Animated.View>
      ) : null}
      <Animated.View layout={layout}>
        <PinRow value={pinned} onChange={setPinned} />
      </Animated.View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chipScroll: { marginHorizontal: -space.gutter, marginBottom: space.lg, flexGrow: 0 },
  chipStrip: { paddingHorizontal: space.gutter, gap: space.sm },
  pinRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.gutter, paddingVertical: space.md, borderRadius: radius.md },
});
