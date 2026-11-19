import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';

import { ProgressRing } from '@/components/charts';
import { openSos, ReasonField, ReasonsList, SavingsSheet, RecoverySheet, triggerLabel, UrgeSheet } from '@/components/recovery';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useCountUp } from '@/components/motion';
import { Button, Card, CountUp, Empty, IconButton, ListRow, Row, Screen, Section, SheetPresence, Txt, type IconName } from '@/components/ui';
import { timeOf } from '@/lib/dates';
import { fmtMoney } from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { topicColors } from '@/lib/learn';
import { intensityLevel, logsFor, nextMilestone, peakBucket, savings, splitDuration, streakStart, triggerCounts } from '@/lib/recovery';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/today';
import type { Recovery } from '@/lib/types';

const RECENT_LIMIT = 5;
const COUNT_MS = 1200;

function rise(step: number) {
  return FadeInDown.delay(180 + step * 90).duration(420);
}
const RING = 184;

function AddToggle({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withSpring(open ? 1 : 0, { damping: 14, stiffness: 180 }));
  }, [open, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 45}deg` }] }));
  return (
    <Animated.View style={spin}>
      <IconButton icon="add" size={24} onPress={onPress} label={label} />
    </Animated.View>
  );
}

export default function RecoveryDetail() {
  const { id, setup } = useLocalSearchParams<{ id: string; setup?: string }>();
  const item = useStore((s) => s.recoveries[id]);
  const { t } = useI18n();
  if (!item) {
    return (
      <Screen back title={t('recovery.title')}>
        <Empty text={t('recovery.noLogs')} />
      </Screen>
    );
  }
  return <Detail item={item} setup={setup === '1'} />;
}

function Detail({ item, setup }: { item: Recovery; setup: boolean }) {
  const { t, d, fmtDate, fmtMin } = useI18n();
  const { c } = useTheme();
  const logMap = useStore((s) => s.urgeLogs);
  const currency = useStore((s) => s.settings.displayCurrency);
  const now = useNow(60000);
  const [editing, setEditing] = useState<Recovery | null>(null);
  const [slipping, setSlipping] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [addingReason, setAddingReason] = useState(false);
  const [savingOpen, setSavingOpen] = useState(setup && !item.perDay);
  const logs = logsFor(logMap, item.id);
  const days = splitDuration(now - streakStart(item, logs)).days;
  const milestone = nextMilestone(days);
  const { fg, soft } = topicColors(c, item.color);
  const peak = peakBucket(logs);
  const often = [...triggerCounts(logs).slice(0, 2).map((x) => triggerLabel(d, x.trigger)), peak ? d.recovery.bucketsWhen[peak] : null].filter((x): x is string => !!x);
  const shown = showAll ? logs : logs.slice(0, RECENT_LIMIT);
  const saved = savings(item, logs, now);
  const money = useCountUp(saved.money, COUNT_MS);
  const minutes = useCountUp(saved.minutes, COUNT_MS);
  const count = useCountUp(saved.count, COUNT_MS);
  const stats = [
    saved.money > 0 ? { icon: 'wallet-outline' as const, label: t('recovery.saved'), value: fmtMoney(Math.round(money) * 100, currency) } : null,
    saved.minutes > 0 ? { icon: 'time-outline' as const, label: t('recovery.timeBack'), value: fmtMin(Math.round(minutes)) } : null,
    saved.count > 0 ? { icon: 'close-circle-outline' as const, label: t('recovery.avoided'), value: [Math.round(count), item.perDay?.unit].filter(Boolean).join(' ') } : null,
  ].filter((x) => x !== null);

  return (
    <Screen
      back
      title={item.name}
      right={<IconButton icon="create-outline" onPress={() => setEditing(item)} label={t('recovery.editTitle')} />}
      footer={
        <View style={{ gap: space.xs }}>
          <Button icon="hand-left" label={t('recovery.sos')} onPress={() => openSos(item.id)} />
          <Button small kind="ghost" label={t('recovery.logSlipLink')} onPress={() => setSlipping(true)} />
        </View>
      }
    >
      <View style={{ alignItems: 'center', paddingTop: space.lg, paddingBottom: space.xl }}>
        <ProgressRing value={(days - milestone.from) / (milestone.to - milestone.from)} size={RING} stroke={14} color={fg} track={soft}>
          <Animated.View entering={ZoomIn.delay(120).springify().damping(12)} style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: soft }}>
            <Ionicons name={item.icon as IconName} size={36} color={fg} />
          </Animated.View>
        </ProgressRing>
        <Animated.View entering={FadeInDown.delay(80).duration(420)}>
          <CountUp value={days} duration={COUNT_MS} suffix={` ${t('recovery.days')}`} style={{ fontSize: 48, fontWeight: '700', lineHeight: 56, marginTop: space.xl }} />
        </Animated.View>
      </View>

      <Animated.View entering={rise(1)}>
      {item.perDay ? (
        stats.length > 0 ? (
          <Card list onPress={() => setSavingOpen(true)} style={{ marginBottom: space.lg }}>
            {stats.map((s, i) => (
              <Row key={s.label} gap={space.md} style={{ paddingVertical: space.md, borderBottomWidth: i === stats.length - 1 ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: soft }}>
                  <Ionicons name={s.icon} size={17} color={fg} />
                </View>
                <Txt v="dim" style={{ flex: 1 }}>
                  {s.label}
                </Txt>
                <Txt style={{ fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{s.value}</Txt>
              </Row>
            ))}
          </Card>
        ) : null
      ) : null}
      </Animated.View>

      {often.length > 0 ? (
        <Animated.View entering={rise(2)}>
        <Row wrap gap={6} style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="caption" style={{ marginRight: 2 }}>
            {t('recovery.oftenLabel')}
          </Txt>
          {often.map((x) => (
            <View key={x} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: soft }}>
              <Txt v="caption" color={fg} style={{ fontWeight: '600' }}>
                {x}
              </Txt>
            </View>
          ))}
        </Row>
        </Animated.View>
      ) : null}

      <Animated.View entering={rise(3)}>
      <Section style={{ marginTop: space.xxl }} title={t('recovery.reasons')} action={<AddToggle open={addingReason} onPress={() => setAddingReason((v) => !v)} label={t('recovery.addReason')} />}>
        <View style={{ gap: space.sm }}>
          {item.reasons.length > 0 ? (
            <ReasonsList reasons={item.reasons} color={fg} />
          ) : null}
          {addingReason ? (
            <Animated.View entering={FadeInDown.springify().damping(16)} exiting={FadeOutUp.duration(150)}>
              <ReasonField item={item} onDone={() => setAddingReason(false)} />
            </Animated.View>
          ) : null}
        </View>
      </Section>
      </Animated.View>

      {logs.length > 0 ? (
        <Animated.View entering={rise(4)}>
        <Section style={{ marginTop: space.xxl }} title={t('recovery.history')}>
          <Card list>
            {shown.map((log) => {
              const title = log.relapse ? t('recovery.slipRow') : t('recovery.resistedRow');
              const subtitle = [`${fmtDate(log.date)} ${timeOf(log.at)}`, d.recovery.levels[intensityLevel(log.intensity)], ...log.triggers.map((x) => triggerLabel(d, x)), log.note].filter(Boolean).join(' · ');
              return (
                <SwipeToDelete key={log.id} name={title} onDelete={() => getState().remove('urgeLogs', log.id)}>
                  <ListRow
                    title={title}
                    subtitle={subtitle}
                    icon={log.relapse ? 'refresh' : 'checkmark-circle'}
                    iconColor={log.relapse ? c.warning : c.success}
                    iconBg={log.relapse ? c.warningSoft : c.successSoft}
                  />
                </SwipeToDelete>
              );
            })}
          </Card>
          {logs.length > RECENT_LIMIT && !showAll ? <Button small kind="ghost" label={t('recovery.showAll')} onPress={() => setShowAll(true)} style={{ marginTop: space.sm }} /> : null}
        </Section>
        </Animated.View>
      ) : null}

      {item.perDay ? null : <Button small kind="ghost" icon="wallet-outline" label={t('recovery.addSavings')} onPress={() => setSavingOpen(true)} style={{ marginTop: space.xl }} />}

      <SheetPresence item={editing}>{(x) => <RecoverySheet key={x.id} item={x} onClose={() => setEditing(null)} />}</SheetPresence>
      <SheetPresence item={savingOpen}>{() => <SavingsSheet id={item.id} onClose={() => setSavingOpen(false)} />}</SheetPresence>
      <SheetPresence item={slipping}>{() => <UrgeSheet item={item} relapse onClose={() => setSlipping(false)} />}</SheetPresence>
    </Screen>
  );
}
