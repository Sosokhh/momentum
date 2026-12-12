import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { ProgressRing } from '@/components/charts';
import { Card, Row, Txt } from '@/components/ui';
import { addDays } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { minutesBetween, sortedTopics, topicColors } from '@/lib/learn';
import { space, useTheme } from '@/lib/theme';
import type { DateKey, LearnSession, LearnTopic } from '@/lib/types';

export type LearnSummaryStyle = 'ring' | 'week' | 'topics';

interface SummaryProps {
  sessions: LearnSession[];
  topics: Record<string, LearnTopic>;
  goal: number;
  today: DateKey;
  weekStart: DateKey;
}

const BAR_HEIGHT = 72;

function clockOf(minutes: number, minLabel: string): string {
  if (minutes < 60) return `${minutes} ${minLabel}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

function GoalDone({ done }: { done: boolean }) {
  const { t } = useI18n();
  const { c } = useTheme();
  if (!done) return null;
  return (
    <Row gap={4}>
      <Ionicons name="checkmark-circle" size={16} color={c.success} />
      <Txt v="caption" color={c.success} style={{ fontWeight: '600' }}>
        {t('learning.goalDone')}
      </Txt>
    </Row>
  );
}

export function RingSummary({ sessions, goal, today, weekStart }: SummaryProps) {
  const { t, fmtMin } = useI18n();
  const { c } = useTheme();
  const todayMin = minutesBetween(sessions, today, today);
  const weekMin = minutesBetween(sessions, weekStart, addDays(weekStart, 6));
  const done = todayMin >= goal;
  return (
    <Card>
      <Row gap={space.lg}>
        <ProgressRing value={Math.min(1, todayMin / Math.max(1, goal))} size={104} stroke={10} color={done ? c.success : c.learn} track={c.learnSoft}>
          <Txt style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{clockOf(todayMin, t('common.minShort'))}</Txt>
          <Txt v="caption">/ {fmtMin(goal)}</Txt>
        </ProgressRing>
        <View style={{ flex: 1, gap: space.sm }}>
          <View style={{ gap: 2 }}>
            <Txt v="caption">{t('learning.today')}</Txt>
            {done ? <GoalDone done /> : <Txt v="dim">{t('learning.goalLeft', { time: fmtMin(goal - todayMin) })}</Txt>}
          </View>
          <View style={{ gap: 2 }}>
            <Txt v="caption">{t('learning.thisWeek')}</Txt>
            <Txt style={{ fontSize: 18, fontWeight: '700' }}>{fmtMin(weekMin)}</Txt>
          </View>
        </View>
      </Row>
    </Card>
  );
}

export function WeekSummary({ sessions, goal, today, weekStart }: SummaryProps) {
  const { t, d, fmtMin } = useI18n();
  const { c } = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const values = days.map((day) => minutesBetween(sessions, day, day));
  const top = Math.max(goal, ...values, 1);
  const todayMin = minutesBetween(sessions, today, today);
  const weekMin = values.reduce((a, b) => a + b, 0);
  return (
    <Card style={{ gap: space.md }}>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="caption">{t('learning.today')}</Txt>
          <Txt style={{ fontSize: 24, fontWeight: '700', lineHeight: 30 }}>{fmtMin(todayMin)}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt v="caption">{t('learning.thisWeek')}</Txt>
          <Txt style={{ fontSize: 16, fontWeight: '700' }}>{fmtMin(weekMin)}</Txt>
        </View>
      </Row>
      <View>
        <View style={{ height: BAR_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: (goal / top) * BAR_HEIGHT, borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.textFaint }} />
          {days.map((day, i) => {
            const future = day > today;
            const met = values[i] >= goal;
            return <View key={day} style={{ flex: 1, height: Math.max(4, (values[i] / top) * BAR_HEIGHT), borderRadius: 4, backgroundColor: future || values[i] === 0 ? c.surfaceAlt : met ? c.learn : c.learnSoft }} />;
          })}
        </View>
        <Row gap={space.sm} style={{ marginTop: space.sm }}>
          {days.map((day, i) => (
            <Txt key={day} v="caption" style={{ flex: 1, textAlign: 'center', fontWeight: day === today ? '700' : '400' }} color={day === today ? c.text : undefined}>
              {d.weekdaysShort[i]}
            </Txt>
          ))}
        </Row>
      </View>
      <Txt v="caption">{t('learning.goalLine', { time: fmtMin(goal) })}</Txt>
    </Card>
  );
}

export function TopicsSummary({ sessions, topics, goal, today, weekStart }: SummaryProps) {
  const { t, fmtMin } = useI18n();
  const { c } = useTheme();
  const weekEnd = addDays(weekStart, 6);
  const parts = sortedTopics(topics)
    .map((topic) => ({ topic, minutes: minutesBetween(sessions, weekStart, weekEnd, topic.id) }))
    .filter((x) => x.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
  const weekMin = minutesBetween(sessions, weekStart, weekEnd);
  const todayMin = minutesBetween(sessions, today, today);
  return (
    <Card style={{ gap: space.md }}>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="caption">{t('learning.thisWeek')}</Txt>
          <Txt style={{ fontSize: 24, fontWeight: '700', lineHeight: 30 }}>{fmtMin(weekMin)}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt v="caption">
            {t('learning.today')} · {fmtMin(todayMin)}
          </Txt>
          <GoalDone done={todayMin >= goal} />
        </View>
      </Row>
      {parts.length > 0 ? (
        <>
          <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 }}>
            {parts.map(({ topic, minutes }) => (
              <View key={topic.id} style={{ flex: minutes, backgroundColor: topicColors(c, topic.color).fg }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm }}>
            {parts.map(({ topic, minutes }) => (
              <Row key={topic.id} gap={space.xs}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: topicColors(c, topic.color).fg }} />
                <Txt v="caption">
                  {topic.name} {fmtMin(minutes)}
                </Txt>
              </Row>
            ))}
          </View>
        </>
      ) : (
        <Txt v="dim">{t('learning.noWeekYet')}</Txt>
      )}
    </Card>
  );
}
