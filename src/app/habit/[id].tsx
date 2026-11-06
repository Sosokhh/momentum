import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { MonthGrid } from '@/components/charts';
import { FormDateRow, FormGroup, FormIconRow, FormInput, FormPicker, FormRow, FormSwitch, FormTimeRow } from '@/components/form';
import { Button, Card, IconButton, Row, Screen, Section, Sheet, Stat, Stepper, Txt, WeekdayPicker, parseNum } from '@/components/ui';
import { addDays, addMonths, isEditableDay, startOfMonth, startOfWeek, todayKey, uid } from '@/lib/dates';
import { habitLogId, habitPeriod, habitRate, habitStreak, isHabitDone, onceDoneLog, periodProgress, periodStreak, setHabit, toggleOnceGoal } from '@/lib/domain';
import { habitIconTint } from '@/components/rows';
import { deleteHabit } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { GoalPeriod, Habit, HabitPeriod } from '@/lib/types';

type HabitIconGroup = 'general' | 'sport' | 'rest' | 'food' | 'learn' | 'people' | 'time' | 'money';

const ICON_GROUPS: { key: HabitIconGroup; icons: string[] }[] = [
  { key: 'general', icons: ['checkmark-circle-outline', 'phone-portrait-outline', 'medkit-outline', 'home-outline', 'car-outline', 'airplane-outline', 'game-controller-outline', 'shirt-outline', 'glasses-outline', 'hammer-outline', 'trash-bin-outline'] },
  { key: 'sport', icons: ['barbell-outline', 'fitness-outline', 'walk-outline', 'footsteps-outline', 'bicycle-outline', 'body-outline', 'basketball-outline', 'football-outline'] },
  { key: 'rest', icons: ['water-outline', 'moon-outline', 'bed-outline', 'snow-outline'] },
  { key: 'food', icons: ['leaf-outline', 'nutrition-outline', 'restaurant-outline', 'flower-outline'] },
  { key: 'learn', icons: ['book-outline', 'journal-outline', 'library-outline', 'school-outline', 'language-outline', 'code-slash-outline', 'bulb-outline', 'musical-notes-outline', 'brush-outline', 'pencil-outline', 'planet-outline'] },
  { key: 'people', icons: ['heart-outline', 'people-outline', 'call-outline', 'chatbubble-outline', 'happy-outline', 'paw-outline', 'mci:dog', 'mci:dog-side', 'mci:cat', 'mci:bird', 'mci:rabbit', 'mci:horse', 'camera-outline'] },
  { key: 'time', icons: ['timer-outline', 'alarm-outline', 'sunny-outline', 'flash-outline', 'cafe-outline'] },
  { key: 'money', icons: ['cash-outline', 'wallet-outline', 'trending-up-outline', 'cart-outline', 'briefcase-outline', 'star-outline', 'trophy-outline', 'sparkles-outline'] },
];

const ICONS = ICON_GROUPS.flatMap((g) => g.icons);

const REMINDER_EVERY = [1, 2, 3, 4, 5, 7];

const GOAL_MAX: Record<GoalPeriod, number> = { week: 7, month: 31, year: 365 };
const GOAL_DEFAULT: Record<GoalPeriod, number> = { week: 1, month: 1, year: 1 };

export default function HabitEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtDate } = useI18n();
  const { c } = useTheme();
  const habits = useStore((s) => s.habits);
  const logs = useStore((s) => s.habitLogs);
  const existing = id !== 'new' ? habits[id] : undefined;
  const [form, setForm] = useState<Habit>(
    () =>
      existing ?? {
        id: uid(),
        name: '',
        icon: 'checkmark-circle-outline',
        target: null,
        unit: '',
        reminder: '',
        notes: '',
        archived: false,
        order: Object.keys(habits).length,
        createdAt: Date.now(),
      },
  );
  const [targetText, setTargetText] = useState(existing?.target ? String(existing.target) : '');
  const [tried, setTried] = useState(false);
  const [daysOpen, setDaysOpen] = useState(false);
  const today = todayKey();
  const [month, setMonth] = useState(startOfMonth(today));
  const [day, setDay] = useState(today);
  const set = (patch: Partial<Habit>) => setForm((f) => ({ ...f, ...patch }));
  const savedPeriod = existing ? habitPeriod(existing) : 'day';
  const streak = existing && savedPeriod !== 'once' ? (savedPeriod === 'day' ? habitStreak(existing, logs, today) : periodStreak(existing, logs, today)) : null;
  const weekRate = existing && savedPeriod === 'day' ? habitRate([existing], logs, startOfWeek(today), today) : 0;
  const progress = existing && savedPeriod !== 'day' && savedPeriod !== 'once' ? periodProgress(existing, logs, today) : null;
  const period = habitPeriod(form);
  const streakUnit = savedPeriod === 'week' ? t('habits.weeks') : savedPeriod === 'month' ? t('habits.months') : savedPeriod === 'year' ? t('habits.years') : t('common.days');
  const target = parseNum(targetText);
  const targetError = Number.isNaN(target) || (target !== null && target <= 0) ? t('common.invalidNumber') : null;

  if (id !== 'new' && !existing) {
    return (
      <Screen back title={t('habits.edit')}>
        <Txt v="dim">{t('common.empty')}</Txt>
      </Screen>
    );
  }

  const save = () => {
    setTried(true);
    if (!form.name.trim() || targetError) return;
    const daily = habitPeriod(form) === 'day';
    const once = habitPeriod(form) === 'once';
    getState().put('habits', {
      ...form,
      name: form.name.trim(),
      target: daily && target && target > 0 ? target : null,
      unit: daily ? form.unit : '',
      timesPerPeriod: daily || once ? undefined : Math.max(1, form.timesPerPeriod ?? 1),
      dueDate: once ? form.dueDate : undefined,
      reminderEvery: once && form.reminder && (form.reminderEvery ?? 1) > 1 ? form.reminderEvery : undefined,
      reminderDays: once || !form.reminder || !form.reminderDays?.length || form.reminderDays.length === 7 ? undefined : form.reminderDays,
    });
    router.back();
  };

  const dayLog = existing ? logs[habitLogId(existing.id, day)] : undefined;
  const onceDone = existing && savedPeriod === 'once' ? onceDoneLog(existing, logs) : undefined;

  return (
    <Screen
      back
      title={existing ? existing.name : t('habits.add')}
      right={
        existing ? (
          <IconButton
            icon="trash-outline"
            color={c.danger}
            label={t('common.delete')}
            onPress={() =>
              Alert.alert(t('common.deleteConfirmTitle'), t('common.deleteConfirmBody'), [
                { text: t('common.cancel'), style: 'cancel' },
                {
                  text: t('common.delete'),
                  style: 'destructive',
                  onPress: () => {
                    deleteHabit(existing.id);
                    router.back();
                  },
                },
              ])
            }
          />
        ) : null
      }
      footer={<Button label={t('common.save')} onPress={save} />}
    >
      {existing && streak ? (
        <Card style={{ gap: space.md, marginBottom: space.lg }}>
          <Row>
            <Stat label={t('common.streak')} value={`${streak.current}`} sub={streakUnit} />
            <Stat label={t('habits.bestStreak')} value={`${streak.best}`} sub={streakUnit} />
            {progress ? (
              <Stat
                label={t(savedPeriod === 'week' ? 'habits.thisWeekShort' : savedPeriod === 'year' ? 'habits.thisYearShort' : 'habits.thisMonthShort')}
                value={`${progress.count} / ${progress.goal}`}
              />
            ) : (
              <Stat label={t('habits.weekRate')} value={`${Math.round(weekRate * 100)}%`} />
            )}
          </Row>
          <Txt v="caption">{t('habits.gentle')}</Txt>
        </Card>
      ) : null}

      <FormGroup style={{ marginTop: 0 }}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('habits.namePlaceholder')} error={tried && !form.name.trim() ? t('common.required') : null} />
        <FormIconRow label={t('habits.icon')} icons={ICONS} groups={ICON_GROUPS.map((g) => ({ title: d.habits.iconGroups[g.key], icons: g.icons }))} value={form.icon} color="accent" tintFor={(icon) => habitIconTint(c, icon)} onChange={(icon) => set({ icon })} />
      </FormGroup>

      <FormGroup footer={period === 'day' ? undefined : period === 'once' ? t('habits.onceHint') : t('habits.periodHint')}>
        <FormPicker<HabitPeriod>
          label={t('habits.often')}
          value={period}
          onChange={(next) =>
            set({
              period: next === 'day' ? undefined : next,
              timesPerPeriod: next === 'day' || next === 'once' ? undefined : Math.min(form.timesPerPeriod ?? GOAL_DEFAULT[next], GOAL_MAX[next]),
            })
          }
          options={(['day', 'week', 'month', 'year', 'once'] as HabitPeriod[]).map((v) => ({ value: v, label: d.habits.periods[v] }))}
        />
        {period === 'once' ? (
          <>
            <FormSwitch label={t('habits.deadline')} value={!!form.dueDate} onChange={(on) => set({ dueDate: on ? addDays(today, 7) : undefined })} />
            {form.dueDate ? <FormDateRow label={t('common.date')} value={form.dueDate} onChange={(dueDate) => set({ dueDate })} min={today} /> : null}
          </>
        ) : null}
        {period === 'day' || period === 'once' ? null : (
          <FormRow
            label={t('habits.times')}
            chevron={false}
            right={<Stepper value={form.timesPerPeriod ?? 1} min={1} max={GOAL_MAX[period]} onChange={(timesPerPeriod) => set({ timesPerPeriod })} />}
          />
        )}
      </FormGroup>

      {period === 'day' ? (
        <FormGroup title={t('habits.goal')}>
          <FormInput label={t('habits.targetShort')} value={targetText} onChangeText={setTargetText} keyboardType="decimal-pad" placeholder="—" error={targetError} />
          {targetText.trim() ? <FormInput label={t('habits.unit')} value={form.unit} onChangeText={(unit) => set({ unit })} placeholder="—" /> : null}
        </FormGroup>
      ) : null}

      <FormGroup title={t('habits.reminder')} footer={form.reminder && period !== 'day' && period !== 'once' ? t('habits.reminderGoalHint', { period: d.habits.periodNames[period] }) : undefined}>
        <FormSwitch label={t('habits.reminder')} value={!!form.reminder} onChange={(on) => set({ reminder: on ? '20:00' : '' })} />
        {form.reminder ? <FormTimeRow label={t('meds.time')} value={form.reminder} onChange={(reminder) => set({ reminder })} /> : null}
        {form.reminder && period === 'once' ? (
          <FormPicker<number>
            label={t('habits.reminderEvery')}
            value={form.reminderEvery ?? 1}
            onChange={(reminderEvery) => set({ reminderEvery })}
            options={REMINDER_EVERY.map((n) => ({ value: n, label: n === 1 ? t('habits.everyDay') : t('habits.everyNDays', { n }) }))}
          />
        ) : null}
        {form.reminder && period !== 'once' ? (
          <FormRow
            label={t('habits.reminderDays')}
            value={form.reminderDays?.length && form.reminderDays.length < 7 ? form.reminderDays.map((w) => d.weekdaysShort[w]).join(', ') : t('habits.everyDay')}
            onPress={() => setDaysOpen(true)}
          />
        ) : null}
      </FormGroup>

      <Sheet visible={daysOpen} onClose={() => setDaysOpen(false)} title={t('habits.reminderDays')} footer={<Button label={t('common.done')} onPress={() => setDaysOpen(false)} />}>
        <WeekdayPicker value={form.reminderDays ?? []} onChange={(reminderDays) => set({ reminderDays })} />
      </Sheet>

      <FormGroup>
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
      </FormGroup>

      {existing && savedPeriod === 'once' ? (
        <Section title={t('habits.onceGoals')}>
          <Card style={{ gap: space.sm }}>
            <Button
              kind={onceDone ? 'success' : 'secondary'}
              icon={onceDone ? 'checkmark-circle' : 'ellipse-outline'}
              label={onceDone ? t('habits.onceDone', { date: fmtDate(onceDone.date, true) }) : t('home.markDone')}
              onPress={() => toggleOnceGoal(existing, today)}
            />
          </Card>
        </Section>
      ) : null}

      {existing ? (
        <>
          {savedPeriod === 'once' ? null : (
            <>
              <Section
                title={t('habits.month')}
                action={
                  <Row gap={0}>
                    <IconButton icon="chevron-back" onPress={() => setMonth(addMonths(month, -1))} />
                    <Txt>{d.months[Number(month.slice(5, 7)) - 1]}</Txt>
                    <IconButton icon="chevron-forward" onPress={() => setMonth(addMonths(month, 1))} />
                  </Row>
                }
              >
                <Card>
                  <MonthGrid
                    month={month}
                    selected={day}
                    onSelect={setDay}
                    toneFor={(date) => {
                      const log = logs[habitLogId(existing.id, date)];
                      if (isHabitDone(existing, log)) return 'full';
                      if (log && log.value > 0) return 'partial';
                      return savedPeriod === 'day' && date < today ? 'none' : 'empty';
                    }}
                  />
                </Card>
              </Section>
              <Section title={fmtDate(day, true)}>
                <Card style={{ gap: space.sm }}>
                  <Button
                    disabled={!isEditableDay(day, today)}
                    kind={isHabitDone(existing, dayLog) ? 'success' : 'secondary'}
                    icon={isHabitDone(existing, dayLog) ? 'checkmark-circle' : 'ellipse-outline'}
                    label={isHabitDone(existing, dayLog) ? t('status.done') : t('home.markDone')}
                    onPress={() =>
                      setHabit(
                        existing,
                        day,
                        existing.target
                          ? {
                              value: isHabitDone(existing, dayLog) ? 0 : existing.target,
                            }
                          : { done: !isHabitDone(existing, dayLog) },
                      )
                    }
                  />
                  {isEditableDay(day, today) ? (
                    <FormGroup style={{ marginTop: 0 }}>
                      <FormInput key={day} label={t('habits.notesForDay')} value={dayLog?.note ?? ''} onChangeText={(note) => setHabit(existing, day, { note })} multiline />
                    </FormGroup>
                  ) : dayLog?.note ? (
                    <Txt>{dayLog.note}</Txt>
                  ) : null}
                </Card>
              </Section>
            </>
          )}
          <FormGroup>
            <FormRow
              label={existing.archived ? t('common.unarchive') : t('common.archive')}
              icon="archive-outline"
              onPress={() => {
                getState().put('habits', {
                  ...existing,
                  archived: !existing.archived,
                });
                router.back();
              }}
            />
          </FormGroup>
        </>
      ) : null}
    </Screen>
  );
}
