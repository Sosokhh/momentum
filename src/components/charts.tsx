import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect, Circle as Dot } from 'react-native-svg';

import { enterFade } from '@/components/motion';
import { Text } from '@/components/text';
import { IconButton, Row, Txt } from '@/components/ui';
import { addDays, addMonths, daysInMonth, startOfMonth, todayKey, weekdayOf } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { space, useTheme, type Palette } from '@/lib/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const EASE = { duration: 750, easing: Easing.out(Easing.cubic) };

function useAnimatedValue(value: number) {
  const v = Math.max(0, Math.min(1, value));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(v, EASE));
  }, [progress, v]);
  return progress;
}

export function ProgressRing({ value, size = 120, stroke = 10, color, track, children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const progress = useAnimatedValue(value);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - progress.get()) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? c.surfaceAlt} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? c.accent}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circ} ${circ}`}
          animatedProps={animatedProps}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
}

export function BarChart({
  data,
  height = 120,
  target,
  format = (v: number) => String(Math.round(v)),
  color,
  showValues = true,
}: {
  data: BarDatum[];
  height?: number;
  target?: number;
  format?: (v: number) => string;
  color?: string;
  showValues?: boolean;
}) {
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const max = Math.max(1, target ?? 0, ...data.map((d) => d.value));
  const n = Math.max(1, data.length);
  const gap = n > 14 ? 2 : 6;
  const slot = width > 0 ? Math.max(2, (width - gap * (n - 1)) / n) : 0;
  const barW = Math.min(slot, 32);
  const labelEvery = n > 14 ? Math.ceil(n / 7) : 1;
  const chartH = height;
  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <Svg width={width} height={chartH}>
          {data.map((d, i) => {
            const h = d.value > 0 ? Math.max(3, (d.value / max) * (chartH - 18)) : 0;
            const x = i * (slot + gap) + (slot - barW) / 2;
            return (
              <Rect key={i} x={x} y={chartH - h} width={barW} height={h} rx={Math.min(6, barW / 2)} fill={d.highlight ? (color ?? c.accent) : c.textFaint} opacity={d.highlight ? 1 : 0.55} />
            );
          })}
          {data.length === 0 ? null : data.map((d, i) => (d.value <= 0 ? (
            <Rect key={`z${i}`} x={i * (slot + gap) + (slot - barW) / 2} y={chartH - 2} width={barW} height={2} rx={1} fill={c.border} />
          ) : null))}
          {target ? (
            <Line x1={0} x2={width} y1={chartH - (target / max) * (chartH - 18)} y2={chartH - (target / max) * (chartH - 18)} stroke={c.warning} strokeDasharray="4 4" strokeWidth={1.5} />
          ) : null}
        </Svg>
      ) : (
        <View style={{ height: chartH }} />
      )}
      <View style={{ flexDirection: 'row', gap, marginTop: space.sm }}>
        {data.map((d, i) => (
          <View key={i} style={{ width: slot || undefined, flex: slot ? undefined : 1, alignItems: 'center' }}>
            {i % labelEvery === 0 ? (
              <Text style={{ fontSize: 13, color: c.textFaint }} numberOfLines={1}>
                {d.label}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      {showValues && n <= 8 ? (
        <View style={{ flexDirection: 'row', gap, marginTop: 2 }}>
          {data.map((d, i) => (
            <View key={i} style={{ width: slot || undefined, flex: slot ? undefined : 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 13, color: c.textDim, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                {d.value > 0 ? format(d.value) : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function LineChart({ points, height = 140, format = (v: number) => String(v) }: { points: { label: string; value: number }[]; height?: number; format?: (v: number) => string }) {
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  if (points.length === 0) return null;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 10;
  const xy = points.map((p, i) => ({
    x: points.length === 1 ? width / 2 : pad + (i / (points.length - 1)) * (width - pad * 2),
    y: pad + (1 - (p.value - min) / span) * (height - pad * 2),
  }));
  const d = xy.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={c.border} />
          <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {xy.map((p, i) => (
            <Dot key={i} cx={p.x} cy={p.y} r={3.5} fill={c.surface} stroke={c.accent} strokeWidth={2} />
          ))}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ fontSize: 13, color: c.textFaint }}>{points[0].label}</Text>
        <Text style={{ fontSize: 13, color: c.textDim }}>
          {format(min)} – {format(max)}
        </Text>
        <Text style={{ fontSize: 13, color: c.textFaint }}>{points[points.length - 1].label}</Text>
      </View>
    </View>
  );
}

export type DayTone = 'full' | 'partial' | 'none' | 'missed' | 'empty' | 'future';

export type DayToneLabels = Partial<Record<DayTone, string>>;

const SWIPE_DISTANCE = 48;

function isLatestMonth(month: string) {
  return month >= startOfMonth(todayKey());
}

function swipeStep(translationX: number) {
  if (Math.abs(translationX) < SWIPE_DISTANCE) return 0;
  return translationX < 0 ? 1 : -1;
}

function stepMonth(month: string, step: number) {
  if (step === 0 || (step > 0 && isLatestMonth(month))) return month;
  return addMonths(month, step);
}

function useMonthSwipe(month: string, onMonthChange?: (month: string) => void) {
  return useMemo(
    () =>
      Gesture.Pan()
        .enabled(!!onMonthChange)
        .activeOffsetX([-24, 24])
        .failOffsetY([-12, 12])
        .runOnJS(true)
        .onEnd((e) => {
          const next = stepMonth(month, swipeStep(e.translationX));
          if (next !== month) onMonthChange?.(next);
        }),
    [month, onMonthChange],
  );
}

export function MonthNav({ month, label, onChange, labelStyle }: { month: string; label: string; onChange: (month: string) => void; labelStyle?: StyleProp<TextStyle> }) {
  const { t } = useI18n();
  return (
    <Row gap={0}>
      <IconButton icon="chevron-back" label={t('common.prevMonth')} onPress={() => onChange(addMonths(month, -1))} />
      <Txt style={labelStyle}>{label}</Txt>
      <IconButton icon="chevron-forward" label={t('common.nextMonth')} disabled={isLatestMonth(month)} onPress={() => onChange(addMonths(month, 1))} />
    </Row>
  );
}

function dayLabel(date: string, tone: DayTone, fmtDate: (key: string, withWeekday?: boolean) => string, toneLabels?: DayToneLabels) {
  return [fmtDate(date, true), toneLabels?.[tone]].filter(Boolean).join(', ');
}

export function MonthGrid({
  month,
  toneFor,
  selected,
  onSelect,
  onMonthChange,
  toneLabels,
}: {
  month: string;
  toneFor: (date: string) => DayTone;
  selected?: string;
  onSelect?: (date: string) => void;
  onMonthChange?: (month: string) => void;
  toneLabels?: DayToneLabels;
}) {
  const { c } = useTheme();
  const { d, fmtDate } = useI18n();
  const swipe = useMonthSwipe(month, onMonthChange);
  const first = startOfMonth(month);
  const offset = weekdayOf(first);
  const count = daysInMonth(first);
  const today = todayKey();
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  while (cells.length % 7 !== 0) cells.push(null);
  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false}>
        <View style={{ flexDirection: 'row', marginBottom: space.sm }}>
          {d.weekdaysShort.map((w) => (
            <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 13, color: c.textFaint }}>
              {w}
            </Text>
          ))}
        </View>
        <Animated.View key={month} entering={enterFade} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((date, i) => {
            if (!date) return <View key={i} style={styles.daySlot} />;
            const tone = date > today ? 'future' : toneFor(date);
            return <MonthDay key={i} date={date} tone={tone} label={dayLabel(date, tone, fmtDate, toneLabels)} isToday={date === today} selected={selected === date} onSelect={onSelect} />;
          })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function dotColor(tone: DayTone, c: Palette) {
  if (tone === 'full') return c.success;
  if (tone === 'partial') return c.warning;
  if (tone === 'missed') return c.danger;
  if (tone === 'none') return c.textFaint;
  return 'transparent';
}

function dayFill(tone: DayTone, isToday: boolean, c: Palette) {
  if (isToday) return c.text;
  return tone === 'future' ? 'transparent' : c.bg;
}

function dayText(tone: DayTone, isToday: boolean, c: Palette) {
  if (isToday) return c.bg;
  return tone === 'future' ? c.textFaint : c.text;
}

function MonthDay({
  date,
  tone,
  label,
  isToday,
  selected,
  onSelect,
}: {
  date: string;
  tone: DayTone;
  label: string;
  isToday: boolean;
  selected: boolean;
  onSelect?: (date: string) => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={!onSelect}
      onPress={() => onSelect?.(date)}
      accessible
      accessibilityRole={onSelect ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={styles.daySlot}
    >
      <View style={[styles.day, { backgroundColor: dayFill(tone, isToday, c), borderColor: selected && !isToday ? c.text : 'transparent' }]}>
        <Text style={{ fontSize: 13, color: dayText(tone, isToday, c), fontWeight: isToday ? '600' : '400', fontVariant: ['tabular-nums'] }}>{Number(date.slice(8))}</Text>
        <View style={[styles.dayDot, { backgroundColor: dotColor(tone, c) }]} />
      </View>
    </Pressable>
  );
}

export function MiniBar({ value, color, height = 6, track }: { value: number; color?: string; height?: number; track?: string }) {
  const { c } = useTheme();
  const progress = useAnimatedValue(value);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ?? c.surfaceAlt, overflow: 'hidden' }}>
      <Animated.View style={[{ height, backgroundColor: color ?? c.accent, borderRadius: height / 2 }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  daySlot: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 8 },
  dayDot: { width: 14, height: 4, borderRadius: 2 },
});
