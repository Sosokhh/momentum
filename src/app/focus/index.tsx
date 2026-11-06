import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { BarChart, MiniBar, ProgressRing } from '@/components/charts';
import { EndConfirm } from '@/components/focus-start';
import { Banner, Button, Card, Field, IconBadge, IconButton, Row, Screen, Section, Stepper, TimeField, Txt, tap, SheetPresence } from '@/components/ui';
import { addDays, formatClock, startOfWeek, timeOf, todayKey, uid } from '@/lib/dates';
import { endSession, pauseFocus, reconcileFocus, remainingMs, resumeFocus, skipBreak, startFocus } from '@/lib/focus';
import { periodTotals } from '@/lib/focusStats';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { DayTask } from '@/lib/types';

function addDayTask(date: string, title: string, time: string, top: boolean) {
  getState().put('tasks', { id: uid(), date, title, top, done: false, time, createdAt: Date.now() });
}

function TaskRow({ task }: { task: DayTask }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const tasks = useStore((s) => s.tasks);
  const toggleTop = () => {
    const tops = Object.values(tasks).filter((x) => x.date === task.date && x.top && x.id !== task.id);
    if (!task.top && tops.length >= 3) {
      Alert.alert(t('focus.top3'), t('focus.topLimit'));
      return;
    }
    getState().put('tasks', { ...task, top: !task.top });
  };
  const more = () =>
    Alert.alert(task.title, undefined, [
      { text: t('focus.moveTomorrow'), onPress: () => getState().put('tasks', { ...task, date: addDays(task.date, 1), done: false }) },
      { text: t('common.delete'), style: 'destructive', onPress: () => getState().remove('tasks', task.id) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  return (
    <SwipeToDelete name={task.title} onDelete={() => getState().remove('tasks', task.id)}>
    <Row style={{ paddingVertical: 8 }}>
      <Pressable
        hitSlop={6}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        onPress={() => {
          tap();
          getState().put('tasks', { ...task, done: !task.done });
        }}
      >
        <Ionicons name={task.done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={task.done ? c.success : c.textFaint} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt style={{ textDecorationLine: task.done ? 'line-through' : 'none' }} color={task.done ? c.textDim : c.text}>
          {task.title}
        </Txt>
        {task.time ? <Txt v="caption">{task.time}</Txt> : null}
      </View>
      <IconButton icon={task.top ? 'star' : 'star-outline'} size={20} color={task.top ? c.warning : c.textFaint} onPress={toggleTop} label={t('focus.markTop')} />
      <IconButton icon="ellipsis-horizontal" size={20} color={c.textFaint} onPress={more} label={t('common.more')} />
    </Row>
    </SwipeToDelete>
  );
}

export default function FocusDashboard() {
  const { t, d, fmtMin } = useI18n();
  const { c } = useTheme();
  const settings = useStore((s) => s.settings);
  const sessions = useStore((s) => s.focusSessions);
  const tasks = useStore((s) => s.tasks);
  const selections = useStore((s) => s.blockSelections);
  const timer = settings.focusTimer;
  const [now, setNow] = useState(() => Date.now());
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [newTime, setNewTime] = useState('');
  const today = todayKey();

  useEffect(() => {
    if (timer.status !== 'running') return;
    const id = setInterval(() => {
      setNow(Date.now());
      reconcileFocus();
    }, 1000);
    return () => clearInterval(id);
  }, [timer.status]);

  const list = Object.values(sessions);
  const totals = periodTotals(list, today);
  const remaining = remainingMs(timer, now);
  const total = timer.plannedMin * 60000;
  const isBreak = timer.phase === 'break';
  const idle = timer.status === 'idle';
  const blockName = timer.block ? (selections[timer.block.selectionId]?.name ?? t('focus.blockApps')) : null;
  const weekStart = startOfWeek(today);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return { label: d.weekdaysShort[i], value: list.filter((s) => s.date === date).reduce((a, s) => a + s.minutes, 0), highlight: date === today };
  });
  const todayTasks = Object.values(tasks)
    .filter((x) => x.date === today)
    .sort((a, b) => Number(b.top) - Number(a.top) || (a.time || '99').localeCompare(b.time || '99') || a.createdAt - b.createdAt);
  const tops = todayTasks.filter((x) => x.top);
  const rest = todayTasks.filter((x) => !x.top);
  const notice = timer.blockNotice === 'revoked' ? t('focus.noticeRevoked') : timer.blockNotice === 'failed' ? t('focus.noticeFailed') : timer.blockNotice === 'tooShort' ? t('focus.noticeTooShort') : null;

  const addTask = () => {
    const title = newTask.trim();
    if (!title) return;
    addDayTask(today, title, newTime, tops.length < 3);
    setNewTask('');
    setNewTime('');
  };

  return (
    <Screen back title={t('focus.dashboard')}>
      <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
        <Txt v="label" color={isBreak ? c.info : c.accent}>
          {isBreak ? t('focus.break') : timer.mode === 'deep' && !idle ? d.focus.modes.deep : t('focus.focus')}
        </Txt>
        <ProgressRing value={total && !idle ? 1 - remaining / total : 0} size={220} stroke={14} color={isBreak ? c.info : c.accent}>
          <Txt v="number" style={{ fontVariant: ['tabular-nums'] }}>
            {formatClock(remaining)}
          </Txt>
          {!idle && timer.endsAt ? <Txt v="caption">→ {timeOf(timer.endsAt)}</Txt> : null}
          {timer.task ? (
            <Txt v="caption" numberOfLines={1} style={{ maxWidth: 160 }}>
              {timer.task}
            </Txt>
          ) : null}
        </ProgressRing>
        {timer.block ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: 999, backgroundColor: c.accentSoft }}>
            <Ionicons name="shield-checkmark" size={16} color={c.accent} />
            <Txt v="caption" color={c.accent}>
              {t('focus.statusActive')} · {blockName}
            </Txt>
          </View>
        ) : null}
        <Row style={{ justifyContent: 'center' }}>
          {idle && !isBreak ? <Button icon="play" label={t('focus.start')} onPress={() => router.push('/focus/start')} /> : null}
          {idle && isBreak ? (
            <>
              <Button icon="cafe" label={t('common.start')} onPress={() => startFocus()} />
              <Button kind="secondary" label={t('focus.skipBreak')} onPress={skipBreak} />
            </>
          ) : null}
          {timer.status === 'running' ? <Button kind="secondary" icon="pause" label={t('focus.pause')} onPress={pauseFocus} /> : null}
          {timer.status === 'paused' ? <Button icon="play" label={t('focus.resume')} onPress={() => void resumeFocus()} /> : null}
          {!idle ? <Button kind="danger" icon="stop" label={t('focus.end')} onPress={() => (isBreak ? endSession() : setConfirmEnd(true))} /> : null}
        </Row>
        {!idle ? <Button kind="ghost" icon="expand" label={t('focus.immersive')} onPress={() => router.push('/focus/immersive')} /> : null}
      </Card>

      {timer.block ? (
        <Txt v="caption" style={{ marginTop: space.sm }}>
          {t('focus.statusActiveBody', { name: blockName ?? '', time: timeOf(timer.block.until) })}
        </Txt>
      ) : null}
      {notice && !idle ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="warning" icon="information-circle-outline" text={notice} />
        </View>
      ) : null}

      <Section title={t('focus.today')} icon="timer" color={c.focus}>
        <Card style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>
              {fmtMin(totals.today.minutes)} / {fmtMin(settings.focusGoalMin)}
            </Txt>
            <Txt v="caption">{t('focus.sessionsDone', { count: totals.today.completed })}</Txt>
          </Row>
          <MiniBar value={totals.today.minutes / Math.max(1, settings.focusGoalMin)} color={c.focus} />
          <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
            <Txt v="caption">{t('focus.weeklyGoal')}</Txt>
            <Txt v="caption" color={c.text}>
              {fmtMin(totals.week.minutes)} / {fmtMin(settings.focusWeeklyGoalMin)}
            </Txt>
          </Row>
          <MiniBar value={totals.week.minutes / Math.max(1, settings.focusWeeklyGoalMin)} color={c.accent} />
          <View style={{ marginTop: space.md }}>
            <BarChart data={week} target={settings.focusGoalMin} height={90} />
          </View>
        </Card>
      </Section>

      <Section>
        <Card list>
          {(
            [
              ['options', c.accent, c.accentSoft, t('focus.presets'), '/focus/presets'],
              ['shield-checkmark', c.danger, c.dangerSoft, t('focus.blocking'), '/focus/blocking'],
              ['stats-chart', c.info, c.infoSoft, `${t('focus.statsTitle')} · ${t('focus.historyAll')}`, '/focus/stats'],
            ] as const
          ).map(([icon, color, bg, label, href]) => (
            <Pressable key={href} onPress={() => router.push(href)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}>
              <IconBadge icon={icon} color={color} bg={bg} />
              <Txt style={{ flex: 1 }}>{label}</Txt>
              <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
            </Pressable>
          ))}
        </Card>
      </Section>

      <Section title={t('focus.top3')}>
        <Card list>
          {tops.length === 0 ? (
            <Txt v="caption" style={{ paddingVertical: space.md }}>
              {t('focus.top3Empty')}
            </Txt>
          ) : null}
          {tops.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </Card>
      </Section>

      <Section title={t('focus.planner')}>
        <Card list>
          {rest.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
          <View style={{ paddingVertical: space.sm }}>
            <Field value={newTask} onChangeText={setNewTask} placeholder={t('focus.taskPlaceholder')} onSubmitEditing={addTask} style={{ marginBottom: space.sm }} />
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <TimeField value={newTime} onChange={setNewTime} placeholder={t('common.time')} clearable />
              </View>
              <Button label={t('focus.addTask')} onPress={addTask} disabled={!newTask.trim()} />
            </Row>
          </View>
        </Card>
      </Section>

      <Section title={t('settings.general')}>
        <Card style={{ gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>{t('focus.dailyGoal')}</Txt>
            <Stepper value={settings.focusGoalMin} min={15} max={600} step={15} onChange={(focusGoalMin) => getState().updateSettings({ focusGoalMin })} suffix={t('common.minShort')} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>{t('focus.weeklyGoal')}</Txt>
            <Stepper value={settings.focusWeeklyGoalMin} min={60} max={4200} step={60} onChange={(focusWeeklyGoalMin) => getState().updateSettings({ focusWeeklyGoalMin })} suffix={t('common.minShort')} />
          </Row>
        </Card>
      </Section>

      <SheetPresence item={confirmEnd}>
        {() => (
        <EndConfirm
          doneMin={Math.max(0, Math.floor((total - remaining) / 60000))}
          blocked={!!timer.block}
          onKeep={() => setConfirmEnd(false)}
          onEnd={() => {
            setConfirmEnd(false);
            endSession();
          }}
        />
        )}
      </SheetPresence>
    </Screen>
  );
}
