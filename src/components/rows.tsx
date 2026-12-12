import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { Button, Card, Field, IconBadge, IconButton, ListRow, Sheet, TimeField, Txt, tap, type IconName, SheetPresence } from '@/components/ui';
import { at, isEditableDay, timeOf, toKey, weekdayOf } from '@/lib/dates';
import { habitLogId, habitPeriod, isHabitDone, onceDoneLog, periodProgress, postponeActivity, setActivityStatus, setHabit, toggleHabit, toggleOnceGoal } from '@/lib/domain';
import { SwipeToDelete } from '@/components/swipe-delete';
import { deleteActivity, deleteHabit, deleteMed } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { clearDose, doseLabel, doseTiming, forgetSkipReason, rememberSkipReason, slotLabel, takenLocal, type DoseItem } from '@/lib/meds';
import { markDose, snoozeDose } from '@/lib/notifications';
import { useStore } from '@/lib/store';
import { space, useTheme, type Palette } from '@/lib/theme';
import type { ActivityItem, HabitItem } from '@/lib/today';
import type { Habit, HabitLog, MedKind } from '@/lib/types';

export type Mark = 'done' | 'skipped' | 'open' | 'due';

export function CheckCircle({ mark, onPress, onLongPress, label, color, disabled }: { mark: Mark; onPress: () => void; onLongPress?: () => void; label: string; color?: string; disabled?: boolean }) {
  const { c } = useTheme();
  const tint = color ?? c.accent;
  const filled = mark === 'done';
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: filled, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      onLongPress={
        onLongPress
          ? () => {
              tap();
              onLongPress();
            }
          : undefined
      }
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: filled || mark === 'skipped' ? 0 : 2,
        borderColor: mark === 'due' ? tint : c.textFaint,
        backgroundColor: filled ? tint : mark === 'skipped' ? c.surfaceAlt : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled && !filled ? 0.5 : 1,
      }}
    >
      {filled ? (
        <Animated.View entering={ZoomIn.springify().damping(14)}>
          <Ionicons name="checkmark" size={18} color={c.onAccent} />
        </Animated.View>
      ) : null}
      {mark === 'skipped' ? <Ionicons name="remove" size={18} color={c.textDim} /> : null}
    </Pressable>
  );
}

function ItemRow({
  mark,
  color,
  onCheck,
  onCheckLong,
  checkLabel,
  title,
  meta,
  metaColor,
  highlight,
  struck,
  onOpen,
  onMore,
  locked,
}: {
  mark: Mark;
  color?: string;
  onCheck: () => void;
  onCheckLong?: () => void;
  checkLabel: string;
  title: string;
  meta: string;
  metaColor?: string;
  highlight?: { text: string; color: string };
  struck?: boolean;
  onOpen: () => void;
  onMore: () => void;
  locked?: boolean;
}) {
  const { c } = useTheme();
  const { t } = useI18n();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
      }}
    >
      <CheckCircle mark={mark} onPress={onCheck} onLongPress={onCheckLong} label={checkLabel} color={color} disabled={locked} />
      <Pressable onPress={onOpen} style={{ flex: 1, gap: 2 }}>
        <Txt numberOfLines={2} color={mark === 'done' || mark === 'skipped' ? c.textDim : c.text} style={{ textDecorationLine: struck ? 'line-through' : 'none' }}>
          {title}
        </Txt>
        <Txt v="caption" color={metaColor}>
          {meta}
          {highlight ? (
            <Text style={{ color: highlight.color, fontWeight: '700' }}>
              {meta ? ' · ' : ''}
              {highlight.text}
            </Text>
          ) : null}
        </Txt>
      </Pressable>
      {locked ? null : <IconButton icon="ellipsis-horizontal" size={20} color={c.textDim} onPress={onMore} label={t('common.more')} />}
    </View>
  );
}

function Actions({ onClose, title, note, children }: { onClose: () => void; title: string; note?: string; children: ReactNode }) {
  return (
    <Sheet visible onClose={onClose} title={title}>
      {note ? (
        <Txt v="caption" style={{ marginBottom: space.md }}>
          {note}
        </Txt>
      ) : null}
      {children}
    </Sheet>
  );
}

const MED_KIND_LOOK: Record<MedKind, { icon: IconName; color: keyof Palette; bg: keyof Palette }> = {
  rx: { icon: 'medkit', color: 'meds', bg: 'medsSoft' },
  otc: { icon: 'bandage', color: 'social', bg: 'socialSoft' },
  vitamin: { icon: 'sunny', color: 'focus', bg: 'focusSoft' },
  supplement: { icon: 'leaf', color: 'success', bg: 'successSoft' },
  ointment: { icon: 'hand-left', color: 'training', bg: 'trainingSoft' },
  drops: { icon: 'eyedrop', color: 'ski', bg: 'skiSoft' },
  syrup: { icon: 'beaker', color: 'wealth', bg: 'wealthSoft' },
  spray: { icon: 'cloud', color: 'learn', bg: 'learnSoft' },
  injection: { icon: 'medical', color: 'danger', bg: 'dangerSoft' },
  otherMed: { icon: 'ellipse-outline', color: 'textDim', bg: 'surfaceAlt' },
};

export function medKindLook(c: Palette, kind: MedKind) {
  const look = MED_KIND_LOOK[kind];
  return {
    icon: look.icon,
    iconColor: c[look.color] as string,
    iconBg: c[look.bg] as string,
  };
}

type Tint = { color: keyof Palette; bg: keyof Palette };
const TINT = {
  blue: { color: 'meds', bg: 'medsSoft' },
  red: { color: 'training', bg: 'trainingSoft' },
  amber: { color: 'focus', bg: 'focusSoft' },
  green: { color: 'success', bg: 'successSoft' },
  pink: { color: 'social', bg: 'socialSoft' },
  teal: { color: 'learn', bg: 'learnSoft' },
  gold: { color: 'wealth', bg: 'wealthSoft' },
  sky: { color: 'ski', bg: 'skiSoft' },
} satisfies Record<string, Tint>;

const HABIT_ICON_TINT: [RegExp, Tint][] = [
  [/water|snow|moon|bed/, TINT.sky],
  [/barbell|fitness|walk|footsteps|bicycle|basketball|football|body/, TINT.red],
  [/leaf|nutrition|flower|restaurant/, TINT.green],
  [/book|library|journal|language|school|code|bulb|musical|brush|pencil|planet/, TINT.teal],
  [/heart|call|people|person|chatbubble|happy|paw|camera|dog|cat|bird|rabbit|horse/, TINT.pink],
  [/timer|time|alarm|sunny|flash|cafe/, TINT.amber],
  [/cash|wallet|trending|star|trophy|cart|briefcase|sparkles/, TINT.gold],
];

export function habitIconTint(c: Palette, icon: string) {
  const tint = HABIT_ICON_TINT.find(([match]) => match.test(icon))?.[1] ?? TINT.blue;
  return { color: c[tint.color] as string, bg: c[tint.bg] as string };
}

function habitTint(c: Palette, habit: Habit) {
  return habitIconTint(c, habit.icon);
}

export function RestDayRow({ date }: { date: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const hasPlan = useStore((s) => Object.values(s.activities).some((a) => !a.archived));
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
      }}
    >
      <IconBadge icon={hasPlan ? 'cafe' : 'barbell'} color={c.training} bg={c.trainingSoft} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ fontWeight: '600' }}>{t(hasPlan ? 'training.restDay' : 'training.noPlanTitle')}</Txt>
        <Txt v="caption">{t(hasPlan ? 'training.restDayHint' : 'training.noPlanHint')}</Txt>
      </View>
      {isEditableDay(date) ? (
        <IconButton
          icon="add"
          filled
          size={20}
          label={t('home.addActivity')}
          onPress={() =>
            router.push({
              pathname: '/activity/[id]',
              params: { id: 'new', weekday: String(weekdayOf(date)) },
            })
          }
        />
      ) : null}
    </View>
  );
}

function SkipSheet({ title, onSkip, onClose }: { title: string; onSkip: (reason: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const saved = useStore((s) => s.settings.skipReasons);
  const [reason, setReason] = useState('');
  const skip = (text: string) => {
    rememberSkipReason(text);
    onSkip(text);
  };
  return (
    <Sheet visible onClose={onClose} title={title} footer={<Button label={t('meds.skipDose')} onPress={() => skip(reason)} />}>
      {saved.length > 0 ? (
        <>
          <Card list>
            {saved.map((r) => (
              <SwipeToDelete key={r} name={r} onDelete={() => forgetSkipReason(r)}>
                <ListRow title={r} onPress={() => skip(r)} />
              </SwipeToDelete>
            ))}
          </Card>
          <Txt v="caption" style={{ marginTop: space.sm, marginBottom: space.lg, marginHorizontal: space.xs }}>
            {t('meds.skipSavedHint')}
          </Txt>
        </>
      ) : null}
      <Field label={t('meds.skipReason')} value={reason} onChangeText={setReason} placeholder={t('meds.skipReasonPlaceholder')} onSubmitEditing={() => skip(reason)} style={{ marginBottom: 0 }} />
    </Sheet>
  );
}

function notAfterNow(ms: number): number {
  return Math.min(ms, Date.now());
}

export function DoseRow({ item }: { item: DoseItem }) {
  const { t, d, fmtMin, lang } = useI18n();
  const { c } = useTheme();
  const [sheet, setSheet] = useState<'actions' | 'time' | 'skip' | null>(null);
  const [takenTime, setTakenTime] = useState('');
  const { med, state, log } = item;
  const statusLabel =
    state === 'snoozed' && log?.snoozeUntil
      ? t('status.snoozed', { time: timeOf(log.snoozeUntil) })
      : state === 'taken' && log?.takenAt
        ? t('meds.takenAt', { time: timeOf(takenLocal(log) ?? log.takenAt) })
        : state === 'skipped' && log?.skipReason
          ? `${t('status.skipped')} · ${log.skipReason}`
          : t(`status.${state}` as 'status.upcoming');
  const taken = takenLocal(log);
  const timing = state === 'taken' && taken !== null ? doseTiming(item.date, item.time, item.until, taken, item.med.onTimeMin) : null;
  const timingText = timing && timing.kind !== 'onTime' ? t(timing.kind === 'early' ? 'meds.early' : 'meds.late', { time: fmtMin(timing.minutes) }) : null;
  const timingColor = timing?.kind === 'early' ? c.info : timing?.kind === 'late' ? c.warning : c.success;
  const statusColor = state === 'due' ? c.accent : state === 'unrecorded' ? (isEditableDay(item.date) ? c.warning : c.danger) : state === 'snoozed' ? c.info : undefined;
  const resolved = state === 'taken' || state === 'skipped';
  const doseText = doseLabel(log?.dose ?? med.dose, log?.unit ?? med.unit, lang);
  const takenHighlight = state === 'taken' && log?.takenAt ? { text: [statusLabel, timingText].filter(Boolean).join(' · '), color: timingColor } : undefined;
  const meta = [slotLabel(item.time, item.until, d.meds.dayParts), doseText, med.meal !== 'any' ? d.meds.meals[med.meal] : null, takenHighlight ? null : statusLabel].filter(Boolean).join(' · ');
  const close = () => setSheet(null);
  const act = (fn: () => void) => () => {
    close();
    fn();
  };
  const pickTakenTime = () => {
    setTakenTime(timeOf(takenLocal(log) ?? notAfterNow(at(item.date, item.time).getTime())));
    setSheet('time');
  };
  const saveTakenTime = (time: string) => {
    void markDose(med, item.date, item.time, 'taken', notAfterNow(at(item.date, time).getTime()));
    close();
  };
  return (
    <>
      <SwipeToDelete name={med.name} body={t('meds.deleteConfirm')} onDelete={() => deleteMed(med.id)} enabled={isEditableDay(item.date)}>
        <ItemRow
          mark={state === 'taken' ? 'done' : state === 'skipped' ? 'skipped' : state === 'due' ? 'due' : 'open'}
          color={c.meds}
          checkLabel={t('meds.markTaken')}
          onCheck={() => (resolved ? setSheet('actions') : void markDose(med, item.date, item.time, 'taken'))}
          onCheckLong={state === 'skipped' ? undefined : pickTakenTime}
          title={med.name}
          meta={meta}
          metaColor={statusColor}
          highlight={takenHighlight}
          struck={state === 'skipped'}
          onOpen={() => router.push(`/med/${med.id}`)}
          onMore={() => setSheet('actions')}
          locked={!isEditableDay(item.date)}
        />
      </SwipeToDelete>
      {sheet === 'time' || sheet === 'skip' ? null : (
        <SheetPresence item={sheet === 'actions'}>
          {() => (
            <Actions onClose={close} title={`${slotLabel(item.time, item.until, d.meds.dayParts)} · ${med.name}`} note={state === 'unrecorded' ? t('meds.missedInfo') : undefined}>
              {resolved ? (
                <>
                  {state === 'taken' ? (
                    <ListRow icon="time-outline" title={t('meds.changeTakenTime')} onPress={pickTakenTime} />
                  ) : null}
                  <ListRow icon="arrow-undo-outline" title={t('meds.undo')} onPress={act(() => clearDose(med, item.date, item.time))} />
                </>
              ) : (
                <>
                  <ListRow icon="checkmark-circle-outline" iconColor={c.success} title={t('meds.markTaken')} onPress={act(() => void markDose(med, item.date, item.time, 'taken'))} />
                  <ListRow icon="time-outline" title={t('meds.takenOtherTime')} onPress={pickTakenTime} />
                  {state === 'upcoming' ? null : <ListRow icon="alarm-outline" title={t('meds.snooze')} onPress={act(() => void snoozeDose(med, item.date, item.time))} />}
                  <ListRow icon="remove-circle-outline" title={t('meds.markSkipped')} onPress={() => setSheet('skip')} />
                </>
              )}
              <ListRow icon="create-outline" title={t('common.edit')} onPress={act(() => router.push(`/med/${med.id}`))} />
            </Actions>
          )}
        </SheetPresence>
      )}
      <SheetPresence item={sheet === 'skip'}>
        {() => (
          <SkipSheet
            title={`${slotLabel(item.time, item.until, d.meds.dayParts)} · ${med.name}`}
            onClose={close}
            onSkip={(reason) => {
              close();
              void markDose(med, item.date, item.time, 'skipped', undefined, reason);
            }}
          />
        )}
      </SheetPresence>
      <SheetPresence item={sheet === 'time'}>
        {() => (
          <Sheet
            visible
            onClose={close}
            title={state === 'taken' ? t('meds.changeTakenTime') : t('meds.whenTaken')}
            footer={<Button label={t('common.save')} onPress={() => saveTakenTime(takenTime)} />}
          >
            <Card list style={{ marginBottom: space.lg }}>
              <ListRow icon="alarm-outline" title={t('meds.atScheduled', { time: item.time })} onPress={() => saveTakenTime(item.time)} />
              {item.date === toKey(new Date()) ? <ListRow icon="flash-outline" title={t('meds.takenNow')} onPress={() => saveTakenTime(timeOf(new Date()))} /> : null}
            </Card>
            <TimeField label={t('common.time')} value={takenTime} onChange={setTakenTime} style={{ marginBottom: 0 }} />
          </Sheet>
        )}
      </SheetPresence>
    </>
  );
}

export function ActivityRow({ item, date }: { item: ActivityItem; date: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const { activity, log } = item;
  const status = log?.status;
  const startWorkout = () => {
    if (log?.workoutId) router.push(`/workout/${log.workoutId}`);
    else
      router.push({
        pathname: '/workout/[id]',
        params: { id: 'new', activityId: activity.id, date },
      });
  };
  const postpone = () =>
    Alert.alert(t('home.postpone'), t('training.postponedTo'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        onPress: () => postponeActivity(activity, date),
      },
    ]);
  const act = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const meta = [activity.time, `${activity.duration} ${t('common.minShort')}`, activity.optional ? t('training.optionalTag') : null, status ? t(`status.${status}`) : null].filter(Boolean).join(' · ');
  return (
    <>
      <SwipeToDelete name={activity.title} onDelete={() => deleteActivity(activity.id)} enabled={isEditableDay(date)}>
        <ItemRow
          mark={status === 'done' ? 'done' : status ? 'skipped' : 'open'}
          color={c.training}
          checkLabel={t('home.markDone')}
          onCheck={() => (status ? setOpen(true) : setActivityStatus(activity, date, 'done'))}
          title={activity.title}
          meta={meta}
          metaColor={status === 'done' ? c.success : undefined}
          struck={status === 'skipped' || status === 'postponed'}
          onOpen={() => router.push(`/activity/${activity.id}`)}
          onMore={() => setOpen(true)}
          locked={!isEditableDay(date)}
        />
      </SwipeToDelete>
      <SheetPresence item={open}>
        {() => (
          <Actions onClose={() => setOpen(false)} title={activity.title}>
            {activity.kind !== 'rest' ? (
              <ListRow icon="barbell-outline" title={log?.workoutId ? t('training.viewWorkout') : status ? t('training.logWorkout') : t('training.startWorkout')} onPress={act(startWorkout)} />
            ) : null}
            {status ? (
              <ListRow icon="arrow-undo-outline" title={t('meds.undo')} onPress={act(() => setActivityStatus(activity, date, null))} />
            ) : (
              <>
                <ListRow icon="checkmark-circle-outline" iconColor={c.success} title={t('home.markDone')} onPress={act(() => setActivityStatus(activity, date, 'done'))} />
                <ListRow icon="remove-circle-outline" title={t('home.markSkip')} onPress={act(() => setActivityStatus(activity, date, 'skipped'))} />
                <ListRow icon="arrow-forward-circle-outline" title={t('home.postpone')} onPress={act(postpone)} />
              </>
            )}
            <ListRow icon="create-outline" title={activity.title} onPress={act(() => router.push(`/activity/${activity.id}`))} />
          </Actions>
        )}
      </SheetPresence>
    </>
  );
}

export function HabitCheck({ item, date, meta }: { item: HabitItem; date: string; meta?: string }) {
  const { c } = useTheme();
  const { habit, log, done } = item;
  const tint = habitTint(c, habit);
  const value = log?.value ?? 0;
  const caption = [habit.target ? `${value} / ${habit.target} ${habit.unit}` : null, meta].filter(Boolean).join(' · ');
  const locked = !isEditableDay(date);
  return (
    <SwipeToDelete name={habit.name} onDelete={() => deleteHabit(habit.id)} enabled={!locked}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: space.md,
        }}
      >
        <CheckCircle color={tint.color} mark={done ? 'done' : 'open'} onPress={() => toggleHabit(habit, date)} label={habit.name} disabled={locked} />
        <IconBadge icon={habit.icon} color={tint.color} bg={tint.bg} />
        <Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push(`/habit/${habit.id}`)}>
          <Txt numberOfLines={2} color={done ? c.textDim : c.text}>
            {habit.name}
          </Txt>
          {caption ? <Txt v="caption">{caption}</Txt> : null}
        </Pressable>
        {habit.target && !done && !locked ? (
          <Animated.View entering={ZoomIn.duration(220)} exiting={ZoomOut.duration(220)}>
            <IconButton icon="add" filled size={20} label={`${habit.name} +1`} onPress={() => setHabit(habit, date, { value: value + 1 })} />
          </Animated.View>
        ) : null}
      </View>
    </SwipeToDelete>
  );
}

export function PeriodHabitRow({ habit, logs, date }: { habit: Habit; logs: Record<string, HabitLog>; date: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const tint = habitTint(c, habit);
  const doneOnDay = isHabitDone(habit, logs[habitLogId(habit.id, date)]);
  const progress = periodProgress(habit, logs, date);
  const period = habitPeriod(habit);
  const caption = progress.met
    ? t(period === 'week' ? 'habits.weekDone' : period === 'year' ? 'habits.yearDone' : 'habits.monthDone')
    : t(period === 'week' ? 'habits.thisWeek' : period === 'year' ? 'habits.thisYear' : 'habits.thisMonth', { count: progress.count, goal: progress.goal });
  return (
    <SwipeToDelete name={habit.name} onDelete={() => deleteHabit(habit.id)} enabled={isEditableDay(date)}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: space.md,
        }}
      >
        <CheckCircle color={tint.color} mark={doneOnDay ? 'done' : 'open'} onPress={() => toggleHabit(habit, date)} label={habit.name} disabled={!isEditableDay(date)} />
        <IconBadge icon={habit.icon} color={tint.color} bg={tint.bg} />
        <Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push(`/habit/${habit.id}`)}>
          <Txt numberOfLines={2} color={progress.met && !doneOnDay ? c.textDim : c.text}>
            {habit.name}
          </Txt>
          <Txt v="caption" color={progress.met ? c.success : undefined}>
            {caption}
          </Txt>
        </Pressable>
      </View>
    </SwipeToDelete>
  );
}

export function OnceGoalRow({ habit, logs, date }: { habit: Habit; logs: Record<string, HabitLog>; date: string }) {
  const { t, d, fmtDate } = useI18n();
  const { c } = useTheme();
  const tint = habitTint(c, habit);
  const done = onceDoneLog(habit, logs);
  const overdue = !done && !!habit.dueDate && habit.dueDate < date;
  const caption = done
    ? t('habits.onceDone', { date: fmtDate(done.date, true) })
    : habit.dueDate
      ? t(overdue ? 'habits.onceOverdue' : 'habits.onceDue', {
          date: fmtDate(habit.dueDate, true),
        })
      : d.habits.periods.once;
  return (
    <SwipeToDelete name={habit.name} onDelete={() => deleteHabit(habit.id)}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: space.md,
        }}
      >
        <CheckCircle color={tint.color} mark={done ? 'done' : 'open'} onPress={() => toggleOnceGoal(habit, date)} label={habit.name} disabled={!done && !isEditableDay(date)} />
        <IconBadge icon={habit.icon} color={tint.color} bg={tint.bg} />
        <Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push(`/habit/${habit.id}`)}>
          <Txt numberOfLines={2} color={done ? c.textDim : c.text}>
            {habit.name}
          </Txt>
          <Txt v="caption" color={done ? c.success : overdue ? c.danger : undefined}>
            {caption}
          </Txt>
        </Pressable>
      </View>
    </SwipeToDelete>
  );
}
