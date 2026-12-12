import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { PickerSheet } from '@/components/form';
import { newTopic, TopicBadge, TopicSheet } from '@/components/learn';
import { RingSummary, TopicsSummary, WeekSummary, type LearnSummaryStyle } from '@/components/learn-summary';
import { Button, Card, IconBadge, IconButton, Row, Screen, Section, Segmented, Txt, SheetPresence } from '@/components/ui';
import { todayKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { lastStudied, minutesBetween, sortedTopics, topicColors, weekRange } from '@/lib/learn';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { LearnTopic } from '@/lib/types';

const SUMMARY_STYLES: LearnSummaryStyle[] = ['ring', 'week', 'topics'];
const GOAL_OPTIONS = [10, 15, 20, 30, 45, 60, 90, 120, 180];

export default function LearningList() {
  const { t, d, fmtMin, fmtDate } = useI18n();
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
  const summaryStyle = useStore((s) => s.settings.learnSummary ?? 'week');
  const summaryProps = { sessions, topics, goal, today, weekStart: from };
  const add = () => setEditing(newTopic(list.length));

  return (
    <Screen back title={t('learning.title')} titleIcon={<IconBadge icon="book" color={c.learn} bg={c.learnSoft} />} right={
        <>
          <IconButton icon="options-outline" onPress={() => setGoalOpen(true)} label={t('trading.dailyGoal')} />
          <IconButton icon="add" filled onPress={add} label={t('learning.addTopic')} />
        </>
      }
    >
      <View style={{ gap: space.sm }}>
        <Segmented<LearnSummaryStyle> value={summaryStyle} onChange={(learnSummary) => getState().updateSettings({ learnSummary })} options={SUMMARY_STYLES.map((value) => ({ value, label: d.learning.summaryStyles[value] }))} />
        {summaryStyle === 'ring' ? <RingSummary {...summaryProps} /> : summaryStyle === 'week' ? <WeekSummary {...summaryProps} /> : <TopicsSummary {...summaryProps} />}
      </View>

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
                <View style={{ gap: space.sm }}>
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
