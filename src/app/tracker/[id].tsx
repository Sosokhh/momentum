import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BarChart, MiniBar } from '@/components/charts';
import { TopicBadge } from '@/components/learn';
import { TrackerSheet } from '@/components/tracker-sheet';
import { Card, IconButton, ListRow, Row, Screen, Section, Txt, SheetPresence } from '@/components/ui';
import { todayKey, weekdayOf } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { topicColors } from '@/lib/learn';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { changeTracker, formatAmount, lastDays, valueOn } from '@/lib/trackers';
import type { Tracker } from '@/lib/types';

export default function TrackerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtDate } = useI18n();
  const { c } = useTheme();
  const tracker = useStore((s) => s.trackers[id]);
  const logs = useStore((s) => s.trackerLogs);
  const [editing, setEditing] = useState<Tracker | null>(null);
  const today = todayKey();

  if (!tracker) return <Screen back title={t('tools.mine')}>{null}</Screen>;

  const { fg, soft } = topicColors(c, tracker.color);
  const value = valueOn(logs, tracker.id, today);
  const unit = tracker.unit ? ` ${tracker.unit}` : '';
  const week = lastDays(logs, tracker.id, today, 7).map((x) => ({ label: d.weekdaysShort[weekdayOf(x.date)], value: x.value, highlight: x.date === today }));
  const history = Object.values(logs)
    .filter((l) => l.trackerId === tracker.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
  const reached = tracker.goal !== null && value >= tracker.goal;

  return (
    <Screen back title={tracker.name} right={<IconButton icon="create-outline" onPress={() => setEditing(tracker)} label={t('tracker.edit')} />}>
      <Card bg={soft} style={{ alignItems: 'center', gap: space.lg, paddingVertical: space.xl }}>
        <TopicBadge topic={tracker} size={56} bg={c.surface} />
        <Txt v="caption" color={fg}>
          {t('tracker.today')}
        </Txt>
        <Row style={{ gap: space.xl }}>
          <IconButton icon="remove" filled size={26} onPress={() => changeTracker(tracker, -tracker.step)} label="−" />
          <View style={{ alignItems: 'center', minWidth: 120 }}>
            <Txt style={{ fontSize: 48, fontWeight: '700', lineHeight: 56, fontVariant: ['tabular-nums'] }} color={fg}>
              {formatAmount(value)}
            </Txt>
            {tracker.unit ? (
              <Txt v="caption" color={fg}>
                {tracker.unit}
              </Txt>
            ) : null}
          </View>
          <IconButton icon="add" filled size={26} onPress={() => changeTracker(tracker, tracker.step)} label="+" />
        </Row>
        {tracker.goal !== null ? (
          <View style={{ alignSelf: 'stretch', gap: space.sm }}>
            <MiniBar value={value / tracker.goal} color={fg} track={c.surface} />
            <Txt v="caption" center color={fg}>
              {reached ? t('tracker.goalReached') : t('tracker.ofGoal', { value: formatAmount(value), goal: `${formatAmount(tracker.goal)}${unit}` })}
            </Txt>
          </View>
        ) : null}
      </Card>

      <Section title={t('tracker.week')}>
        <Card>
          <BarChart data={week} color={fg} target={tracker.goal ?? undefined} format={formatAmount} />
        </Card>
      </Section>

      <Section title={t('tracker.history')}>
        <Card list>
          {history.length === 0 ? (
            <Txt v="dim" style={{ paddingVertical: space.lg, textAlign: 'center' }}>
              {t('tracker.noHistory')}
            </Txt>
          ) : null}
          {history.map((l, i) => (
            <ListRow
              key={l.id}
              title={fmtDate(l.date)}
              last={i === history.length - 1}
              right={
                <Txt style={{ fontWeight: '600' }} color={tracker.goal !== null && l.value >= tracker.goal ? c.success : c.text}>
                  {formatAmount(l.value)}
                  {unit}
                </Txt>
              }
            />
          ))}
        </Card>
      </Section>

      <SheetPresence item={editing}>{(item) => <TrackerSheet key={item.id} tracker={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
