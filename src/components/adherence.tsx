import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { layout, useCountUp } from '@/components/motion';
import { Card, Row, Txt } from '@/components/ui';
import { useI18n, type TKey } from '@/lib/i18n';
import type { Adherence } from '@/lib/meds';
import { space, useTheme, type Palette } from '@/lib/theme';

type AdherenceSegment = { key: 'taken' | 'unrecorded' | 'skipped'; count: number; color: string; label: TKey };

export type AdherenceFooter = { label: string; value?: string };

const BAR_GROW_DELAY = 260;
const BAR_GROW_MS = 700;

function adherenceSegments(stats: Adherence, c: Palette): AdherenceSegment[] {
  return [
    { key: 'taken', count: stats.taken, color: c.success, label: 'meds.takenCount' },
    { key: 'unrecorded', count: stats.unrecorded, color: c.unrecorded, label: 'meds.unrecordedCount' },
    { key: 'skipped', count: stats.skipped, color: c.textFaint, label: 'meds.skippedCount' },
  ];
}

function useBarGrow() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(BAR_GROW_DELAY, withTiming(1, { duration: BAR_GROW_MS, easing: Easing.out(Easing.cubic) })));
  }, [progress]);
  return useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
}

function SegmentBar({ segments }: { segments: AdherenceSegment[] }) {
  const { c } = useTheme();
  const grow = useBarGrow();
  return (
    <View style={[styles.bar, { backgroundColor: c.surfaceAlt }]}>
      <Animated.View style={[styles.fill, grow]}>
        {segments.map((seg) => (seg.count > 0 ? <Animated.View key={seg.key} layout={layout} style={{ flexGrow: seg.count, backgroundColor: seg.color }} /> : null))}
      </Animated.View>
    </View>
  );
}

function SegmentLegend({ segments }: { segments: AdherenceSegment[] }) {
  const { t } = useI18n();
  return (
    <Row wrap gap={space.lg} style={{ rowGap: space.xs }}>
      {segments.map((seg) => (
        <Row key={seg.key} gap={6}>
          <View style={[styles.dot, { backgroundColor: seg.color }]} />
          <Txt v="caption">{`${t(seg.label)} ${seg.count}`}</Txt>
        </Row>
      ))}
    </Row>
  );
}

function FooterRow({ footer, chevron }: { footer: AdherenceFooter; chevron: boolean }) {
  const { c } = useTheme();
  return (
    <Row style={[styles.footer, { borderTopColor: c.border }]}>
      <Txt v="caption">{footer.label}</Txt>
      {footer.value ? (
        <Txt v="caption" style={{ color: c.text, fontVariant: ['tabular-nums'] }}>
          {footer.value}
        </Txt>
      ) : null}
      {chevron ? <Ionicons name="chevron-forward" size={16} color={c.textFaint} /> : null}
    </Row>
  );
}

export function AdherenceCard({ label, stats, footer, onPress }: { label: string; stats: Adherence; footer?: AdherenceFooter; onPress?: () => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const segments = adherenceSegments(stats, c);
  const taken = Math.round(useCountUp(stats.taken));
  return (
    <Card style={{ gap: space.md }} onPress={onPress}>
      <View style={{ gap: 2 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="caption">{label}</Txt>
          <Txt v="caption">{t('meds.scheduledOf', { count: stats.scheduled })}</Txt>
        </Row>
        <Txt v="h2" style={{ fontVariant: ['tabular-nums'] }}>
          {t('meds.takenOf', { count: taken })}
        </Txt>
      </View>
      <SegmentBar segments={segments} />
      <SegmentLegend segments={segments} />
      {footer ? <FooterRow footer={footer} chevron={!!onPress} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { flex: 1, flexDirection: 'row' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  footer: { justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md },
});
