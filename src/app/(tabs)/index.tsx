import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { ProgressRing } from '@/components/charts';
import { layout, useStepEnter } from '@/components/motion';
import { Confetti } from '@/components/confetti';
import { DayStrip, dayStatus } from '@/components/day-strip';
import { FLAME, useStreak } from '@/components/streak';
import { ReminderSheet, RemindersSection } from '@/components/reminders';
import { ActivityRow, RestDayRow, DoseRow, HabitCheck } from '@/components/rows';
import { TrackerSheet } from '@/components/tracker-sheet';
import { Banner, Button, Card, CountUp, IconBadge, IconButton, ListRow, Screen, Section, Sheet, SheetPresence, Txt, type IconName } from '@/components/ui';
import { isEditableDay, toKey } from '@/lib/dates';
import { focusMinutesOn, goalsSummary, socialTargetFor } from '@/lib/domain';
import { netWorth } from '@/lib/finance';
import { useFmtMoney } from '@/components/money';
import { useI18n } from '@/lib/i18n';
import { topicColors } from '@/lib/learn';
import { doseLabel, slotLabel } from '@/lib/meds';
import { cleanBar, navItem, toolEnabled, type NavId } from '@/lib/nav';
import { blankReminder, homeReminders } from '@/lib/reminders';
import { useToolHidden } from '@/lib/tool-lock';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { completion, dayPlan, filterPlan, goalReached, nextAction, useNow } from '@/lib/today';
import { mealsOn, waterOn } from '@/lib/nutrition';
import type { Reminder, Tracker } from '@/lib/types';
import { blankTracker, changeTracker, formatAmount, sortedTrackers, valueOn } from '@/lib/trackers';

function Tool({ label, status, href, icon, color, bg, onAdd }: { label: string; status: string; href: Href; icon: IconName; color: string; bg: string; onAdd?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}
    >
      <IconBadge icon={icon} color={color} bg={bg} />
      <Txt v="h3">{label}</Txt>
      <Txt v="caption" style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>
        {status}
      </Txt>
      {onAdd ? <IconButton icon="add" filled size={18} color={color} onPress={onAdd} label="+" /> : <Ionicons name="chevron-forward" size={18} color={c.textFaint} />}
    </Pressable>
  );
}

export default function Home() {
  const fmtMoney = useFmtMoney();
  const { t, fmtDate, d, lang } = useI18n();
  const { c } = useTheme();
  const now = useNow();
  const meds = useStore((s) => s.meds);
  const doseLogs = useStore((s) => s.doseLogs);
  const activities = useStore((s) => s.activities);
  const activityLogs = useStore((s) => s.activityLogs);
  const habits = useStore((s) => s.habits);
  const habitLogs = useStore((s) => s.habitLogs);
  const focusSessions = useStore((s) => s.focusSessions);
  const socialLogs = useStore((s) => s.socialLogs);
  const learnSessions = useStore((s) => s.learnSessions);
  const trackers = sortedTrackers(useStore((s) => s.trackers));
  const trackerLogs = useStore((s) => s.trackerLogs);
  const meals = useStore((s) => s.meals);
  const waterLogs = useStore((s) => s.waterLogs);
  const accounts = useStore((s) => s.accounts);
  const balances = useStore((s) => s.balances);
  const txns = useStore((s) => s.txns);
  const fxRates = useStore((s) => s.fxRates);
  const goals = useStore((s) => s.goals);
  const goalEntries = useStore((s) => s.goalEntries);
  const bills = useStore((s) => s.bills);
  const settings = useStore((s) => s.settings);
  const [quickAdd, setQuickAdd] = useState(false);
  const reminders = homeReminders(useStore((s) => s.reminders), now);
  const [reminderEdit, setReminderEdit] = useState<Reminder | null>(null);
  const [newTracker, setNewTracker] = useState<Tracker | null>(null);
  const addReminder = () => setReminderEdit(blankReminder());
  const { streak } = useStreak();
  const today = toKey(new Date(now));
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? today;
  const isToday = selected === today;
  const dayEnter = useStepEnter(selected);

  const src = { meds, doseLogs, activities, activityLogs, habits, habitLogs };
  const plan = filterPlan(dayPlan(src, selected, now), settings.tools);
  const hasActivities = Object.values(activities).some((a) => !a.archived);
  const goalSummary = goalsSummary(Object.values(habits), habitLogs, selected);
  const firstUse = [...Object.values(doseLogs), ...Object.values(activityLogs), ...Object.values(habitLogs)].map((l) => l.date).sort()[0] ?? today;
  const statusFor = (day: string) => {
    const dc = completion(filterPlan(dayPlan(src, day, now), settings.tools));
    return dayStatus(dc.done, dc.total, day, today, firstUse);
  };
  const comp = completion(plan);
  const perfect = isToday && comp.total > 0 && comp.done >= comp.total;
  const good = isToday && !perfect && goalReached(comp, settings.dailyGoalPct);
  const celebrated = perfect || good;
  const drafts = Object.values(meds).filter((m) => m.status === 'draft').length;
  const focusMin = focusMinutesOn(focusSessions, today);
  const social = socialTargetFor(settings, today);
  const socialLog = socialLogs[today];
  const learnMin = Object.values(learnSessions).filter((x) => x.date === today).reduce((sum, x) => sum + x.minutes, 0);
  const finance = { accounts, balances, txns, fxRates, goals, goalEntries, bills };
  const nw = netWorth(finance, today, settings.displayCurrency);
  const wealthStatus = nw.net !== null && nw.accounts > 0 ? fmtMoney(nw.net, settings.displayCurrency) : '';
  const bar = cleanBar(settings.tabBar, settings.tools);
  const hidden = useToolHidden();
  const on = (id: string) => toolEnabled(id, settings.tools);
  const shown = (id: string) => on(id) && !hidden(id);
  const next = nextAction({ ...plan, doses: hidden('meds') ? [] : plan.doses, activities: hidden('training') ? [] : plan.activities, habits: hidden('habits') ? [] : plan.habits }, now);
  const tools: { id: NavId; icon: IconName; color: string; bg: string; status: string }[] = [
    { id: 'wealth', icon: 'wallet', color: c.wealth, bg: c.wealthSoft, status: wealthStatus },
    { id: 'focus', icon: 'timer', color: c.focus, bg: c.focusSoft, status: t('home.focusDone', { done: focusMin, goal: settings.focusGoalMin }) },
    {
      id: 'social',
      icon: 'phone-portrait',
      color: c.social,
      bg: c.socialSoft,
      status: socialLog ? `${socialLog.minutes} / ${social.target} ${t('common.minShort')}` : t('social.dayOf', { day: social.day }),
    },
    { id: 'trading', icon: 'book', color: c.learn, bg: c.learnSoft, status: t('home.focusDone', { done: learnMin, goal: settings.learnGoalMin }) },
    {
      id: 'nutrition',
      icon: 'nutrition',
      color: c.success,
      bg: c.successSoft,
      status: t(mealsOn(meals, today).length === 1 ? 'nutrition.homeStatusOne' : 'nutrition.homeStatus', { meals: mealsOn(meals, today).length, water: waterOn(waterLogs, today), goal: settings.nutritionGoals.water }),
    },
    { id: 'training', icon: 'barbell', color: c.training, bg: c.trainingSoft, status: '' },
    { id: 'meds', icon: 'medkit', color: c.meds, bg: c.medsSoft, status: '' },
    { id: 'habits', icon: 'checkmark-circle', color: c.accent, bg: c.accentSoft, status: '' },
    { id: 'progress', icon: 'stats-chart', color: c.info, bg: c.infoSoft, status: '' },
    { id: 'recovery', icon: 'leaf', color: c.success, bg: c.successSoft, status: '' },
  ];
  const hour = new Date(now).getHours();
  const greeting = hour >= 5 && hour < 12 ? t('home.greetingMorning') : hour < 18 ? t('home.greetingDay') : t('home.greetingEvening');
  const name = settings.userName.trim();

  return (
    <Screen
      fitTitle
      title={name ? `${greeting}, ${name}` : greeting}
      right={
        <>
          <Pressable
            onPress={() => router.push('/badges')}
            accessibilityLabel={t('badges.dayStreak')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: space.md, borderRadius: 20, backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 })}
          >
            <Ionicons name="flame" size={20} color={streak.current > 0 ? FLAME : c.textFaint} />
            <Txt style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{streak.current}</Txt>
          </Pressable>
          <IconButton icon="add" filled onPress={() => setQuickAdd(true)} label={t('home.quickAdd')} />
          <IconButton icon="settings-outline" onPress={() => router.push('/settings')} label={t('settings.title')} />
        </>
      }
    >
      {!settings.setupComplete ? (
        <Banner text={t('home.setupBanner')} action={t('home.setupBannerAction')} onPress={() => router.push('/onboarding')} />
      ) : drafts > 0 ? (
        <Banner tone="warning" icon="alert-circle-outline" text={t('home.draftMedsBanner', { count: drafts })} onPress={() => router.push('/meds')} />
      ) : null}

      <View style={{ marginTop: space.lg }}>
        <DayStrip today={today} selected={selected} onSelect={(day) => setPicked(day === today ? null : day)} statusFor={statusFor} futureSelectable={false} />
      </View>

      <LayoutAnimationConfig skipEntering>
      <Animated.View key={selected} entering={dayEnter}>
      <Card tone={celebrated ? undefined : 'accent'} bg={celebrated ? c.successSoft : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: space.gutter, marginTop: space.md }}>
        <ProgressRing value={comp.ratio} size={88} stroke={8} track={c.surface} color={celebrated ? c.success : undefined}>
          {perfect ? <Ionicons name="trophy" size={34} color={c.success} /> : <CountUp v="h2" color={good ? c.success : undefined} value={Math.round(comp.ratio * 100)} suffix="%" />}
        </ProgressRing>
        <View style={{ flex: 1, gap: 2 }}>
          {celebrated ? null : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {isEditableDay(selected, today) ? null : <Ionicons name="lock-closed" size={12} color={c.textFaint} accessibilityLabel={t('common.readOnly')} />}
              <Txt v="caption">
                {isToday ? t('home.nextUp') : fmtDate(selected, true)} · {comp.done}/{comp.total}
              </Txt>
            </View>
          )}
          {perfect ? (
            <>
              <Txt v="h2" color={c.success} numberOfLines={1}>
                {t('home.perfectTitle')}
              </Txt>
              <Txt v="caption" numberOfLines={2}>
                {t('home.perfectBody')}
              </Txt>
            </>
          ) : good ? (
            <>
              <Txt v="h2" color={c.success} numberOfLines={1}>
                {t('home.goodTitle')}
              </Txt>
              <Txt v="caption" numberOfLines={2}>
                {settings.dailyGoalPct > 0 ? t('home.goodBody', { pct: settings.dailyGoalPct }) : t('home.goodBodyAny')}
              </Txt>
            </>
          ) : !isToday ? (
            <Txt v="h2">{comp.total === 0 ? t('home.nothingPlanned') : comp.done >= comp.total ? t('home.allClear') : `${comp.total - comp.done} / ${comp.total}`}</Txt>
          ) : next === null ? (
            <Txt>{comp.total > 0 ? t('home.allClear') : t('home.nothingPlanned')}</Txt>
          ) : next.type === 'dose' ? (
            <>
              <Txt v="h2" numberOfLines={2}>
                {next.item.med.name}
              </Txt>
              <Txt>{[slotLabel(next.item.time, next.item.until, d.meds.dayParts), doseLabel(next.item.med.dose, next.item.med.unit, lang)].filter(Boolean).join(' · ')}</Txt>
            </>
          ) : next.type === 'activity' ? (
            <>
              <Txt v="h2" numberOfLines={2}>
                {next.item.activity.title}
              </Txt>
              <Txt>{[next.item.activity.time, `${next.item.activity.duration} ${t('common.minShort')}`].filter(Boolean).join(' · ')}</Txt>
            </>
          ) : (
            <Txt v="h2" numberOfLines={2}>
              {next.item.habit.name}
            </Txt>
          )}
        </View>
      </Card>
      {perfect && settings.lastPerfectDay !== today ? <Confetti onDone={() => getState().updateSettings({ lastPerfectDay: today })} /> : null}
      </Animated.View>
      </LayoutAnimationConfig>

      <Animated.View layout={layout}>
        <RemindersSection items={reminders} now={now} onAdd={addReminder} onEdit={setReminderEdit} />
      </Animated.View>

      <LayoutAnimationConfig skipEntering>
      <Animated.View key={selected} entering={dayEnter} layout={layout}>
      {shown('meds') && plan.doses.length > 0 ? (
        <Section title={t('home.doses')} icon="medkit" color={c.meds}>
          <Card list>
            {plan.doses.map((item) => (
              <DoseRow key={`${item.med.id}${item.time}`} item={item} />
            ))}
          </Card>
        </Section>
      ) : null}

      {shown('training') && hasActivities ? (
        <Section title={t('home.activities')} icon="barbell" color={c.training}>
          <Card list>
            {plan.activities.length === 0 ? (
              <RestDayRow date={selected} />
            ) : (
              plan.activities.map((item) => <ActivityRow key={item.activity.id} item={item} date={selected} />)
            )}
          </Card>
        </Section>
      ) : null}

      {!hidden('habits') && plan.habits.length > 0 ? (
        <Section title={t('home.habits')} icon="checkmark-circle" color={c.accent}>
          <Card list>
            {plan.habits.map((item) => (
              <HabitCheck key={item.habit.id} item={item} date={selected} />
            ))}
          </Card>
        </Section>
      ) : null}

      {!hidden('habits') && goalSummary.length > 0 ? (
        <Card list style={{ marginTop: space.section }}>
          <ListRow
            icon="flag"
            iconColor={c.accent}
            iconBg={c.accentSoft}
            title={t('home.goals')}
            subtitle={goalSummary.map((g) => `${d.home.goalPeriods[g.period]} ${g.met}/${g.total}`).join(' · ')}
            onPress={() => router.push('/habits')}
          />
        </Card>
      ) : null}
      </Animated.View>
      </LayoutAnimationConfig>

      <Animated.View layout={layout}>
      <Section title={t('more.title')} action={<Button small kind="ghost" icon="options-outline" label={t('common.edit')} onPress={() => router.push('/tools')} />}>
        <Card list>
          {tools
            .filter((tool) => !bar.includes(tool.id) && on(tool.id))
            .map((tool) => (
              <Tool key={tool.id} icon={tool.icon} color={tool.color} bg={tool.bg} label={t(navItem(tool.id)!.label)} status={hidden(tool.id) ? '' : tool.status} href={navItem(tool.id)!.href as Href} />
            ))}
          {trackers.map((tr) => {
            const { fg, soft } = topicColors(c, tr.color);
            const value = valueOn(trackerLogs, tr.id, today);
            return (
              <Tool
                key={tr.id}
                icon={tr.icon as IconName}
                color={fg}
                bg={soft}
                label={tr.name}
                status={`${formatAmount(value)}${tr.goal !== null ? ` / ${formatAmount(tr.goal)}` : ''}${tr.unit ? ` ${tr.unit}` : ''}`}
                href={{ pathname: '/tracker/[id]', params: { id: tr.id } }}
                onAdd={() => changeTracker(tr, tr.step)}
              />
            );
          })}
        </Card>
        <Button kind="secondary" icon="add" label={t('tools.create')} onPress={() => setNewTracker(blankTracker(trackers.length))} style={{ marginTop: space.md }} />
      </Section>
      </Animated.View>

      {reminderEdit ? null : (
      <Sheet visible={quickAdd} onClose={() => setQuickAdd(false)} title={t('quickAdd.title')}>
        <ListRow
          icon="notifications-outline"
          iconColor={c.accent}
          title={t('reminders.add')}
          onPress={() => {
            setQuickAdd(false);
            addReminder();
          }}
        />
        {(
          [
            ['checkbox-outline', t('home.addTask'), '/focus', 'focus'],
            ['timer-outline', t('home.startFocus'), '/focus', 'focus'],
            ['barbell-outline', t('home.logWorkout'), { pathname: '/workout/[id]', params: { id: 'new', date: today } }, 'training'],
            ['calendar-outline', t('home.addActivity'), { pathname: '/activity/[id]', params: { id: 'new' } }, 'training'],
            ['phone-portrait-outline', t('home.logScreenTime'), '/social', 'social'],
            ['book-outline', t('home.logLearning'), '/learning', 'trading'],
            ['restaurant-outline', t('home.logMeal'), { pathname: '/nutrition', params: { add: '1' } }, 'nutrition'],
            ['medkit-outline', t('home.addMed'), { pathname: '/med/[id]', params: { id: 'new' } }, 'meds'],
          ] as [IconName, string, Href, string][]
        )
          .filter(([, , , tool]) => on(tool))
          .map(([icon, label, href], i, arr) => (
          <ListRow
            key={label}
            icon={icon}
            iconColor={c.accent}
            title={label}
            last={i === arr.length - 1}
            onPress={() => {
              setQuickAdd(false);
              router.push(href);
            }}
          />
        ))}
      </Sheet>
      )}
      <SheetPresence item={newTracker}>{(item) => <TrackerSheet key={item.id} tracker={item} onClose={() => setNewTracker(null)} />}</SheetPresence>
      <SheetPresence item={reminderEdit}>{(item) => <ReminderSheet key={item.id} item={item} onClose={() => setReminderEdit(null)} />}</SheetPresence>
    </Screen>
  );
}
