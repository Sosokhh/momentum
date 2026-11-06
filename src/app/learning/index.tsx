import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { PickerSheet } from '@/components/form';
import { newTopic, TopicBadge, TopicSheet } from '@/components/learn';
import { Button, Card, IconButton, Row, Screen, Section, Txt, SheetPresence } from '@/components/ui';
import { todayKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { lastStudied, minutesBetween, sortedTopics, topicColors, weekRange } from '@/lib/learn';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { LearnTopic } from '@/lib/types';

const GOAL_OPTIONS = [10, 15, 20, 30, 45, 60, 90, 120, 180];

export default function LearningList() {
  const { t, fmtMin, fmtDate } = useI18n();
  const { c } = useTheme();
  const topics = useStore((s) => s.learnTopics);
  const sessionMap = useStore((s) => s.learnSessions);
  const goal = useStore((s) => s.settings.learnGoalMin);
  const [editing, setEditing] = useState<LearnTopic | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const goalOptions = [...new Set([...GOAL_OPTIONS, goal])].sort((a, b) => a - b).map((value) => ({ value, label: fmtMin(value) }));
  const today = todayKey();
  const [from, to] = weekRange(today);
  const sessions = Object.values(sessionMap);
  const list = sortedTopics(topics);
  const todayMin = minutesBetween(sessions, today, today);
  const weekMin = minutesBetween(sessions, from, to);
  const add = () => setEditing(newTopic(list.length));

  return (
    <Screen back title={t('learning.title')} right={
        <>
          <IconButton icon="options-outline" onPress={() => setGoalOpen(true)} label={t('trading.dailyGoal')} />
          <IconButton icon="add" filled onPress={add} label={t('learning.addTopic')} />
        </>
      }
    >
      <Card style={{ gap: space.md }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="caption">{t('learning.today')}</Txt>
            <Txt style={{ fontSize: 28, fontWeight: '700', lineHeight: 34 }}>{fmtMin(todayMin)}</Txt>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="caption">{t('learning.thisWeek')}</Txt>
            <Txt style={{ fontSize: 28, fontWeight: '700', lineHeight: 34 }}>{fmtMin(weekMin)}</Txt>
          </View>
        </Row>
        <MiniBar value={todayMin / Math.max(1, goal)} color={todayMin >= goal ? c.success : c.learn} />
        <Txt v="caption">
          {t('learning.dailyGoal')} · {fmtMin(goal)}
        </Txt>
      </Card>

      <Section title={t('learning.topics')}>
        {list.length === 0 ? (
          <Card>
            <Txt v="dim">{t('learning.noTopics')}</Txt>
          </Card>
        ) : null}
        <View style={{ gap: space.sm }}>
          {list.map((topic) => {
            const done = minutesBetween(sessions, from, to, topic.id);
            const last = lastStudied(sessions, topic.id);
            const { fg } = topicColors(c, topic.color);
            return (
              <Card key={topic.id} onPress={() => router.push({ pathname: '/learning/[id]', params: { id: topic.id } })} style={{ gap: space.md }}>
                <Row>
                  <TopicBadge topic={topic} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt style={{ fontWeight: '600' }}>{topic.name}</Txt>
                    <Txt v="caption">{last ? t('learning.lastStudied', { date: fmtDate(last) }) : t('learning.notStarted')}</Txt>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
                </Row>
                <View style={{ gap: 6 }}>
                  <MiniBar value={done / Math.max(1, topic.weeklyGoalMin)} color={fg} />
                  <Txt v="caption">{t('learning.weekOfGoal', { done: fmtMin(done), goal: fmtMin(topic.weeklyGoalMin) })}</Txt>
                </View>
              </Card>
            );
          })}
        </View>
        <Button kind="secondary" icon="add" label={t('learning.addTopic')} onPress={add} style={{ marginTop: space.md }} />
      </Section>

      <PickerSheet visible={goalOpen} title={t('trading.dailyGoal')} options={goalOptions} value={goal} onChange={(learnGoalMin) => getState().updateSettings({ learnGoalMin })} onClose={() => setGoalOpen(false)} />
      <SheetPresence item={editing}>{(item) => <TopicSheet key={item.id} topic={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
