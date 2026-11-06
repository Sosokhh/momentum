import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormGroup, FormRow, PickerSheet } from '@/components/form';
import { TopicBadge } from '@/components/learn';
import { habitIconTint } from '@/components/rows';
import { Button, Field, IconBadge, IconButton, Screen, Txt } from '@/components/ui';
import { getBlocker } from '@/lib/blocker';
import { timeOf, todayKey, uid } from '@/lib/dates';
import { isMinutesHabit, MIN_BLOCK_MINUTES, startSession } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { sortedTopics } from '@/lib/learn';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

const DURATIONS = [15, 25, 30, 45, 60, 90, 120];
const BREAKS = [0, 5, 10, 15, 20];

type Picker = 'minutes' | 'break' | 'task' | 'topic' | 'habit' | 'block' | null;

export default function FocusStart() {
  const { t, fmtMin } = useI18n();
  const { c } = useTheme();
  const { topicId: fixedTopic } = useLocalSearchParams<{ topicId?: string }>();
  const settings = useStore((s) => s.settings);
  const tasks = useStore((s) => s.tasks);
  const habits = useStore((s) => s.habits);
  const topics = useStore((s) => s.learnTopics);
  const selections = useStore((s) => s.blockSelections);
  const presets = useStore((s) => s.focusPresets);
  const studyHabit = fixedTopic ? Object.values(presets).find((p) => p.kind === 'study')?.habitId : undefined;
  const [now] = useState(() => Date.now());
  const [minutes, setMinutes] = useState(settings.focusMin);
  const [breakMin, setBreakMin] = useState(settings.breakMin);
  const [taskId, setTaskId] = useState('');
  const [newTask, setNewTask] = useState('');
  const [topicId, setTopicId] = useState(fixedTopic ?? '');
  const [habitId, setHabitId] = useState(studyHabit && habits[studyHabit] && !habits[studyHabit].archived ? studyHabit : '');
  const [selectionId, setSelectionId] = useState('');
  const [picker, setPicker] = useState<Picker>(null);
  const today = todayKey();

  const topic = topicId ? topics[topicId] : undefined;
  const openTasks = Object.values(tasks).filter((x) => x.date === today && !x.done);
  const fitHabits = Object.values(habits)
    .filter((h) => !h.archived && (!h.target || isMinutesHabit(h)))
    .sort((a, b) => a.order - b.order);
  const blocker = getBlocker();
  const blockReady = !blocker.unavailable && blocker.status() === 'approved';
  const selectionList = Object.values(selections).sort((a, b) => a.createdAt - b.createdAt);
  const taskTitle = newTask.trim() || (taskId ? (tasks[taskId]?.title ?? '') : '');
  const close = () => setPicker(null);
  const step = (delta: number) => setMinutes((m) => Math.min(240, Math.max(5, m + delta)));

  const start = () => {
    let id = taskId || null;
    const typed = newTask.trim();
    if (typed) {
      id = uid();
      getState().put('tasks', { id, date: today, title: typed, top: false, done: false, time: '', createdAt: Date.now() });
    }
    getState().updateSettings({ focusMin: minutes, ...(breakMin > 0 ? { breakMin } : {}) });
    void startSession({
      minutes,
      mode: breakMin > 0 ? 'pomodoro' : 'deep',
      breakMin,
      taskId: id,
      task: taskTitle || (topic?.name ?? ''),
      habitId: habitId || null,
      selectionId: selectionId && minutes >= MIN_BLOCK_MINUTES ? selectionId : null,
      topicId: topic?.id ?? null,
    });
    if (getState().settings.focusImmersive) router.replace('/focus/immersive');
    else router.back();
  };

  return (
    <Screen back title={fixedTopic && topic ? topic.name : t('focus.newSession')} footer={<Button icon="play" label={t('common.start')} onPress={start} />}>
      <View style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          <IconButton icon="remove" filled onPress={() => step(-5)} label="-5" />
          <Pressable accessibilityRole="button" accessibilityLabel={fmtMin(minutes)} onPress={() => setPicker('minutes')}>
            <Txt style={{ fontSize: 64, fontWeight: '600', lineHeight: 72, minWidth: 110, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{minutes}</Txt>
          </Pressable>
          <IconButton icon="add" filled onPress={() => step(5)} label="+5" />
        </View>
        <Txt v="dim">{t('focus.minutesEnds', { time: timeOf(now + minutes * 60000) })}</Txt>
      </View>

      <FormGroup footer={selectionId && minutes < MIN_BLOCK_MINUTES ? t('focus.blockTooShort') : undefined}>
        <FormRow label={t('focus.breakAfter')} value={breakMin > 0 ? fmtMin(breakMin) : t('focus.noBreak')} onPress={() => setPicker('break')} />
        <FormRow label={t('focus.taskRow')} value={taskTitle || t('focus.noTask')} onPress={() => setPicker('task')} />
        {!fixedTopic && Object.keys(topics).length > 0 ? <FormRow label={t('focus.learningTopic')} value={topic?.name ?? t('focus.none')} onPress={() => setPicker('topic')} /> : null}
        <FormRow label={t('focus.markHabit')} value={habitId ? habits[habitId]?.name : t('focus.none')} onPress={() => setPicker('habit')} />
        {blocker.unavailable ? null : (
          <FormRow
            label={t('focus.blockApps')}
            value={blockReady ? (selectionId ? selections[selectionId]?.name : t('focus.off')) : t('focus.setUp')}
            onPress={() => (blockReady ? setPicker('block') : router.push('/focus/blocking'))}
          />
        )}
      </FormGroup>

      <PickerSheet<number> visible={picker === 'minutes'} title={t('focus.duration')} options={DURATIONS.map((m) => ({ value: m, label: fmtMin(m) }))} value={minutes} onChange={setMinutes} onClose={close} />
      <PickerSheet<number> visible={picker === 'break'} title={t('focus.breakAfter')} options={BREAKS.map((m) => ({ value: m, label: m > 0 ? fmtMin(m) : t('focus.noBreak') }))} value={breakMin} onChange={setBreakMin} onClose={close}>
        <Txt v="caption" style={{ marginTop: space.sm, marginHorizontal: space.xs }}>
          {t('focus.noBreakHint')}
        </Txt>
      </PickerSheet>
      <PickerSheet<string>
        visible={picker === 'task'}
        title={t('focus.taskRow')}
        options={[{ value: '', label: t('focus.noTask') }, ...openTasks.map((x) => ({ value: x.id, label: x.title }))]}
        value={newTask.trim() ? '__new' : taskId}
        onChange={(id) => {
          setNewTask('');
          setTaskId(id);
        }}
        onClose={close}
      >
        <Field value={newTask} onChangeText={setNewTask} placeholder={t('focus.taskNew')} onSubmitEditing={close} style={{ marginTop: space.md, marginBottom: 0 }} />
      </PickerSheet>
      <PickerSheet<string> visible={picker === 'topic'} title={t('focus.learningTopic')} options={[{ value: '', label: t('focus.none') }, ...sortedTopics(topics).map((x) => ({ value: x.id, label: x.name, leading: <TopicBadge topic={x} size={28} /> }))]} value={topicId} onChange={setTopicId} onClose={close} />
      <PickerSheet<string>
        visible={picker === 'habit'}
        title={t('focus.markHabit')}
        options={[{ value: '', label: t('focus.none') }, ...fitHabits.map((h) => ({ value: h.id, label: h.name, leading: <IconBadge icon={h.icon} {...habitIconTint(c, h.icon)} size={28} /> }))]}
        value={habitId}
        onChange={setHabitId}
        onClose={close}
      >
        <Txt v="caption" style={{ marginTop: space.sm, marginHorizontal: space.xs }}>
          {t('focus.markHabitHint')}
        </Txt>
      </PickerSheet>
      <PickerSheet<string> visible={picker === 'block'} title={t('focus.blockApps')} options={[{ value: '', label: t('focus.off') }, ...selectionList.map((s) => ({ value: s.id, label: s.name }))]} value={selectionId} onChange={setSelectionId} onClose={close} />
    </Screen>
  );
}
