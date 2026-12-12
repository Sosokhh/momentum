import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { DayStrip, dayStatus } from '@/components/day-strip';
import { HabitCheck, OnceGoalRow, PeriodHabitRow } from '@/components/rows';
import { Card, CountUp, Empty, IconButton, ListRow, Screen, Section, Txt } from '@/components/ui';
import { startOfWeek, todayKey } from '@/lib/dates';
import { GOAL_PERIODS, habitLogId, habitPeriod, habitRate, habitStreak, isDailyHabit, isHabitDone, isOnceGoal, onceDoneLog } from '@/lib/domain';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function HabitsTab() {
  const { t, fmtDate } = useI18n();
  const { c } = useTheme();
  const habits = useStore((s) => s.habits);
  const logs = useStore((s) => s.habitLogs);
  const [showArchived, setShowArchived] = useState(false);
  const [showAchieved, setShowAchieved] = useState(false);
  const today = todayKey();
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? today;
  const weekStart = startOfWeek(today);
  const active = Object.values(habits)
    .filter((h) => !h.archived && isDailyHabit(h))
    .sort((a, b) => a.order - b.order);
  const periodic = Object.values(habits)
    .filter((h) => !h.archived && !isDailyHabit(h) && !isOnceGoal(h))
    .sort((a, b) => a.order - b.order);
  const onceGoals = Object.values(habits).filter((h) => !h.archived && isOnceGoal(h));
  const openGoals = onceGoals.filter((h) => !onceDoneLog(h, logs)).sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.order - b.order);
  const achieved = onceGoals
    .map((h) => ({ habit: h, date: onceDoneLog(h, logs)?.date ?? '' }))
    .filter((x) => x.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  const groupLook = {
    week: { icon: 'calendar', color: c.meds },
    month: { icon: 'calendar-number', color: c.social },
    year: { icon: 'trophy', color: c.wealth },
  } as const;
  const groupTitles = {
    week: t('habits.thisWeekShort'),
    month: t('habits.thisMonthShort'),
    year: t('habits.thisYearShort'),
  };
  const archived = Object.values(habits).filter((h) => h.archived);
  const rate = habitRate(active, logs, weekStart, today);
  const firstUse =
    Object.values(logs)
      .map((l) => l.date)
      .sort()[0] ?? today;
  const statusFor = (day: string) => dayStatus(active.filter((h) => isHabitDone(h, logs[habitLogId(h.id, day)])).length, active.length, day, today, firstUse);

  return (
    <Screen title={t('habits.title')} right={<IconButton icon="add" filled onPress={() => router.push({ pathname: '/habit/[id]', params: { id: 'new' } })} label={t('habits.add')} />}>
      <View style={{ marginTop: space.md }}>
        <DayStrip today={today} selected={selected} onSelect={(day) => setPicked(day === today ? null : day)} statusFor={statusFor} futureSelectable={false} />
      </View>

      <View style={{ marginTop: space.lg }}>
        <CountUp v="number" value={Math.round(rate * 100)} suffix="%" />
        <Txt v="caption" style={{ marginBottom: space.sm }}>
          {t('habits.weekRate')}
        </Txt>
        <MiniBar value={rate} />
      </View>

      <Section icon="sunny" color={c.focus} title={selected === today ? t('common.today') : fmtDate(selected, true)}>
        {active.length > 0 || (periodic.length === 0 && onceGoals.length === 0) ? (
          <Card list>
            {active.length === 0 ? <Empty text={t('habits.empty')} /> : null}
            {active.map((habit) => {
              const log = logs[habitLogId(habit.id, selected)];
              const streak = habitStreak(habit, logs, today).current;
              return <HabitCheck key={habit.id} item={{ habit, log, done: isHabitDone(habit, log) }} date={selected} meta={streak > 0 ? t('habits.streak', { count: streak }) : undefined} />;
            })}
          </Card>
        ) : null}
        <Txt v="caption" style={{ marginTop: space.md }}>
          {t('habits.gentle')}
        </Txt>
      </Section>

      {GOAL_PERIODS.map((period) => {
        const goals = periodic.filter((h) => habitPeriod(h) === period);
        if (goals.length === 0) return null;
        return (
          <Section key={period} title={groupTitles[period]} {...groupLook[period]}>
            <Card list>
              {goals.map((habit) => (
                <PeriodHabitRow key={habit.id} habit={habit} logs={logs} date={selected} />
              ))}
            </Card>
          </Section>
        );
      })}

      {openGoals.length > 0 ? (
        <Section icon="flag" color={c.success} title={t('habits.onceGoals')}>
          <Card list>
            {openGoals.map((habit) => (
              <OnceGoalRow key={habit.id} habit={habit} logs={logs} date={selected} />
            ))}
          </Card>
        </Section>
      ) : null}

      {achieved.length > 0 ? (
        <Section
          icon="trophy"
          color={c.success}
          title={`${t('habits.onceAchieved')} · ${achieved.length}`}
          action={<IconButton icon={showAchieved ? 'chevron-up' : 'chevron-down'} label={t(showAchieved ? 'common.hide' : 'common.show')} onPress={() => setShowAchieved(!showAchieved)} />}
        >
          {showAchieved ? (
            <Card list>
              {achieved.map(({ habit }) => (
                <OnceGoalRow key={habit.id} habit={habit} logs={logs} date={selected} />
              ))}
            </Card>
          ) : null}
        </Section>
      ) : null}

      {archived.length > 0 ? (
        <Section title={t('habits.archivedList')} action={<IconButton icon={showArchived ? 'chevron-up' : 'chevron-down'} label={t(showArchived ? 'common.hide' : 'common.show')} onPress={() => setShowArchived(!showArchived)} />}>
          {showArchived ? (
            <Card list>
              {archived.map((h, i) => (
                <ListRow key={h.id} title={h.name} last={i === archived.length - 1} onPress={() => router.push(`/habit/${h.id}`)} />
              ))}
            </Card>
          ) : null}
        </Section>
      ) : null}
    </Screen>
  );
}
