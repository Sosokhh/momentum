import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BadgeArt } from '@/components/badge-art';
import { BarChart, LineChart, MonthGrid, type DayTone } from '@/components/charts';
import { FLAME, StreakFlame, useStreak } from '@/components/streak';
import { Card, Chip, DateField, IconButton, Row, Screen, Section, Segmented, Stat, Txt } from '@/components/ui';
import { addDays, addMonths, rangeKeys, startOfMonth, todayKey, weekdayOf } from '@/lib/dates';
import { exerciseSeries, habitLogId, isDailyHabit, isHabitDone, socialTargetFor, sumByDate, weekBuckets } from '@/lib/domain';
import { useI18n } from '@/lib/i18n';
import { adherence, dosesForDate } from '@/lib/meds';
import { useStore } from '@/lib/store';
import { BADGES, weekMarks } from '@/lib/streak';
import { space, useTheme } from '@/lib/theme';
import { completion, dayPlan } from '@/lib/today';

type Range = '7' | '30' | 'custom';

function ChartCard({ title, children, empty }: { title: string; children: React.ReactNode; empty: boolean }) {
  if (empty) return null;
  return (
    <Section title={title}>
      <Card>{children}</Card>
    </Section>
  );
}

export default function ProgressTab() {
  const { t, fmtShortDate, fmtMin, d } = useI18n();
  const s = useStore();
  const { c } = useTheme();
  const { streak } = useStreak();
  const week = weekMarks(streak, todayKey());
  const earnedList = Object.values(s.badges)
    .sort((a, b) => b.earnedAt - a.earnedAt)
    .map((e) => BADGES.find((b) => b.id === e.id))
    .filter((b) => b !== undefined);
  const today = todayKey();
  const [range, setRange] = useState<Range>('7');
  const [customFrom, setCustomFrom] = useState(addDays(today, -13));
  const [customTo, setCustomTo] = useState(today);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [month, setMonth] = useState(startOfMonth(today));

  const from = range === '7' ? addDays(today, -6) : range === '30' ? addDays(today, -29) : customFrom <= customTo ? customFrom : customTo;
  const to = range === 'custom' ? (customTo >= customFrom ? customTo : customFrom) : today;
  const days = rangeKeys(from, to);
  const label = (k: string) => (days.length <= 7 ? d.weekdaysShort[weekdayOf(k)] : String(Number(k.slice(8))));

  const data = (() => {
    const workouts = Object.values(s.workouts).filter((w) => w.completed);
    const doneLogs = Object.values(s.activityLogs).filter((l) => l.status === 'done');
    const sessionsByDay: Record<string, number> = {};
    for (const k of days) sessionsByDay[k] = 0;
    const swim = { sessions: 0, minutes: 0 };
    for (const w of workouts) {
      if (w.date < from || w.date > to) continue;
      sessionsByDay[w.date]++;
      if (w.kind === 'swim') {
        swim.sessions++;
        swim.minutes += w.durationMin;
      }
    }
    for (const l of doneLogs) {
      if (l.date < from || l.date > to || l.workoutId) continue;
      const a = s.activities[l.activityId];
      if (!a || a.kind === 'rest') continue;
      sessionsByDay[l.date]++;
      if (a.kind === 'swim') {
        swim.sessions++;
        swim.minutes += a.duration;
      }
    }
    const weeks = weekBuckets(from, to).map((b) => ({
      label: fmtShortDate(b.start),
      value: Object.entries(sessionsByDay).filter(([k]) => k >= b.start && k <= b.end).reduce((a, [, v]) => a + v, 0),
      highlight: true,
    }));
    const habits = Object.values(s.habits).filter((h) => !h.archived && isDailyHabit(h));
    const habitDaily = days.map((k) => {
      const done = habits.filter((h) => isHabitDone(h, s.habitLogs[habitLogId(h.id, k)])).length;
      return { label: label(k), value: habits.length ? Math.round((done / habits.length) * 100) : 0, highlight: k === today };
    });
    const focus = sumByDate(Object.values(s.focusSessions), (f) => f.minutes, from, to);
    const learn = sumByDate(Object.values(s.learnSessions), (f) => f.minutes, from, to);
    const social = days.map((k) => ({ label: label(k), value: s.socialLogs[k]?.minutes ?? 0, highlight: (s.socialLogs[k]?.minutes ?? 0) <= socialTargetFor(s.settings, k).target }));
    const medsDaily = days.map((k) => {
      const items = dosesForDate(s.meds, s.doseLogs, k).filter((i) => i.state !== 'upcoming');
      const taken = items.filter((i) => i.state === 'taken').length;
      return { label: label(k), value: items.length ? Math.round((taken / items.length) * 100) : 0, highlight: true };
    });
    const adh = adherence(s.meds, s.doseLogs, from, to);
    const socialLogged = days.map((k) => s.socialLogs[k]).filter(Boolean);
    const totalSessions = Object.values(sessionsByDay).reduce((a, v) => a + v, 0);
    const habitAvg = habitDaily.length ? habitDaily.reduce((a, v) => a + v.value, 0) / habitDaily.length : 0;
    return {
      weeks,
      swim,
      habitDaily,
      habitAvg,
      focus: days.map((k) => ({ label: label(k), value: focus[k], highlight: k === today })),
      focusTotal: Object.values(focus).reduce((a, v) => a + v, 0),
      learn: days.map((k) => ({ label: label(k), value: learn[k], highlight: k === today })),
      learnTotal: Object.values(learn).reduce((a, v) => a + v, 0),
      social,
      socialAvg: socialLogged.length ? socialLogged.reduce((a, l) => a + l!.minutes, 0) / socialLogged.length : null,
      medsDaily,
      adh,
      totalSessions,
    };
  })();

  const weightExercises = Object.values(s.exercises).filter(
    (e) => e.metric === 'weight' && Object.values(s.workouts).some((w) => w.exercises.some((x) => x.exerciseId === e.id && x.sets.some((st) => st.done && st.weight !== null))),
  );
  const selectedExercise = exerciseId ?? weightExercises[0]?.id ?? null;
  const strength = selectedExercise ? exerciseSeries(s.workouts, selectedExercise, range === 'custom' ? from : addDays(today, -365), to) : [];

  const monthTone = (k: string): DayTone => {
    const plan = dayPlan(s, k);
    const comp = completion(plan);
    if (comp.total === 0) return 'empty';
    if (comp.ratio >= 0.8) return 'full';
    return comp.done > 0 ? 'partial' : 'none';
  };

  return (
    <Screen title={t('progress.title')}>
      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.sm, marginBottom: space.xl }}>
        <Card onPress={() => router.push('/badges')} style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
          <StreakFlame count={streak.current} size={64} lit={streak.current > 0} />
          <Txt v="caption">{t('badges.dayStreak')}</Txt>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' }}>
            {week.map(({ date, mark }) => (
              <View key={date} style={{ alignItems: 'center', gap: 4 }}>
                <Txt v="caption" color={date === today ? FLAME : c.textDim} style={{ fontSize: 11 }}>
                  {d.weekdaysShort[weekdayOf(date)].slice(0, 2)}
                </Txt>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: mark === 'done' ? FLAME : mark === 'frozen' ? c.info : c.surfaceAlt,
                  }}
                >
                  {mark === 'done' || mark === 'frozen' ? <Ionicons name={mark === 'done' ? 'checkmark' : 'snow'} size={11} color="#FFFFFF" /> : mark === 'rest' ? <Ionicons name="moon" size={10} color={c.textDim} /> : null}
                </View>
              </View>
            ))}
          </View>
        </Card>
        <Card onPress={() => router.push('/badges')} style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="h1" color={c.bg}>
              {earnedList.length}
            </Txt>
          </View>
          <Txt v="caption">{t('badges.earned')}</Txt>
          <View style={{ flexDirection: 'row', gap: 2, minHeight: 26 }}>
            {earnedList.slice(0, 5).map((b) => (
              <BadgeArt key={b.id} badge={b} size={26} />
            ))}
          </View>
        </Card>
      </View>

      <Segmented<Range>
        value={range}
        onChange={setRange}
        options={[
          { value: '7', label: t('progress.range7') },
          { value: '30', label: t('progress.range30') },
          { value: 'custom', label: t('progress.rangeCustom') },
        ]}
      />
      {range === 'custom' ? (
        <Row style={{ marginTop: space.md, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <DateField label={t('progress.from')} value={customFrom} onChange={(v) => setCustomFrom(v > today ? today : v)} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label={t('progress.to')} value={customTo} onChange={(v) => setCustomTo(v > today ? today : v)} />
          </View>
        </Row>
      ) : null}

      <Card style={{ marginTop: space.md, gap: space.md }}>
        <Row>
          <Stat label={t('progress.workouts')} value={String(data.totalSessions)} />
          <Stat label={t('progress.focusHours')} value={fmtMin(data.focusTotal)} />
          <Stat label={t('progress.habitRate')} value={`${Math.round(data.habitAvg)}%`} />
        </Row>
        <Row>
          <Stat label={t('progress.meds')} value={data.adh.scheduled ? `${data.adh.taken}/${data.adh.scheduled}` : '—'} />
          <Stat label={t('progress.avgScreen')} value={data.socialAvg !== null ? fmtMin(data.socialAvg) : '—'} />
          <Stat label={t('progress.learning')} value={fmtMin(data.learnTotal)} />
        </Row>
      </Card>

      {data.totalSessions === 0 && data.focusTotal === 0 && data.learnTotal === 0 && data.socialAvg === null && data.adh.scheduled === 0 && data.habitDaily.every((v) => v.value === 0) ? (
        <Txt v="caption" style={{ marginTop: space.xl }}>
          {t('progress.noData')}
        </Txt>
      ) : null}

      <ChartCard title={t('progress.training')} empty={data.totalSessions === 0}>
        <BarChart data={data.weeks} />
      </ChartCard>

      {weightExercises.length > 0 ? (
      <Section title={t('progress.strength')}>
        <Card style={{ gap: space.md }}>
          {weightExercises.length === 0 ? (
            <Txt v="dim">{t('progress.noStrength')}</Txt>
          ) : (
            <>
              <Row wrap>
                {weightExercises.map((e) => (
                  <Chip key={e.id} label={e.name} selected={selectedExercise === e.id} onPress={() => setExerciseId(e.id)} />
                ))}
              </Row>
              {strength.length > 0 ? (
                <LineChart points={strength.map((p) => ({ label: fmtShortDate(p.date), value: p.value }))} format={(v) => `${v} ${t('common.kg')}`} />
              ) : (
                <Txt v="dim">{t('progress.noData')}</Txt>
              )}
            </>
          )}
        </Card>
      </Section>

      ) : null}

      {data.swim.sessions > 0 ? (
        <Section title={t('progress.swimming')}>
          <Card>
            <Row>
              <Stat label={t('progress.swimSessions')} value={String(data.swim.sessions)} />
              <Stat label={t('progress.swimMinutes')} value={fmtMin(data.swim.minutes)} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <ChartCard title={t('progress.habits')} empty={data.habitDaily.every((v) => v.value === 0)}>
        <BarChart data={data.habitDaily} format={(v) => `${v}%`} />
      </ChartCard>

      <ChartCard title={t('progress.focus')} empty={data.focusTotal === 0}>
        <BarChart data={data.focus} target={s.settings.focusGoalMin} />
      </ChartCard>

      <ChartCard title={t('progress.social')} empty={data.socialAvg === null}>
        <BarChart data={data.social} format={(v) => `${Math.round(v / 6) / 10}`} />
      </ChartCard>

      <ChartCard title={t('progress.meds')} empty={data.adh.scheduled === 0}>
        <BarChart data={data.medsDaily} format={(v) => `${v}%`} />
        <Txt v="caption" style={{ marginTop: space.sm }}>
          {t('meds.adherenceNote')}
        </Txt>
      </ChartCard>

      <ChartCard title={t('progress.learning')} empty={data.learnTotal === 0}>
        <BarChart data={data.learn} target={s.settings.learnGoalMin} />
      </ChartCard>

      <Section
        title={t('progress.monthly')}
        action={
          <Row gap={0}>
            <IconButton icon="chevron-back" onPress={() => setMonth(addMonths(month, -1))} />
            <Txt>{d.months[Number(month.slice(5, 7)) - 1]}</Txt>
            <IconButton icon="chevron-forward" onPress={() => setMonth(addMonths(month, 1))} />
          </Row>
        }
      >
        <Card>
          <MonthGrid month={month} toneFor={monthTone} />
        </Card>
      </Section>

      <Txt v="caption" style={{ marginTop: space.lg }}>
        {t('progress.disclaimer')}
      </Txt>
    </Screen>
  );
}
