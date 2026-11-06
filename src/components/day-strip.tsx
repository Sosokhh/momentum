import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { tap, Txt } from '@/components/ui';
import { addDays, diffDays, weekdayOf } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { DateKey } from '@/lib/types';

export type DayTone = 'done' | 'partial' | 'missed' | 'empty' | 'future';
export type DayStatus = { tone: DayTone; progress: number };

const ITEM = 52;
const GAP = 6;
const BEFORE = 56;
const AFTER = 14;
const SIZE = 40;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const DASH_R = 19.25;
const DASH_SEG = (2 * Math.PI * DASH_R) / 13;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function dayStatus(done: number, total: number, day: DateKey, today: DateKey, firstUse: DateKey): DayStatus {
  if (total === 0 || day < firstUse) return { tone: 'empty', progress: 0 };
  const progress = Math.min(1, done / total);
  if (done >= total) return { tone: 'done', progress };
  if (done > 0) return { tone: 'partial', progress };
  return { tone: day < today ? 'missed' : 'empty', progress };
}

function mix(a: string, b: string, t: number) {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)).join(', ')})`;
}

export function progressColor(progress: number, [low, mid, high]: [string, string, string], goal = 0.85) {
  if (progress >= goal) return high;
  const half = goal / 2;
  if (progress >= half) return mix(mid, high, ((progress - half) / (goal - half)) * 0.6);
  return mix(low, mid, progress / half);
}

function ProgressRing({ progress, colors, track, goal }: { progress: number; colors: [string, string, string]; track: string; goal: number }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(progress, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [fill, progress]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - fill.get()) }));
  const stroke = progressColor(progress, colors, goal);
  return (
    <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={track} strokeWidth={STROKE} fill="none" />
      {progress > 0 ? (
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={stroke}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          animatedProps={arc}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

export function DayStrip({
  today,
  selected,
  onSelect,
  statusFor,
  futureSelectable = true,
}: {
  today: DateKey;
  selected: DateKey;
  onSelect: (date: DateKey) => void;
  statusFor: (date: DateKey) => DayStatus;
  futureSelectable?: boolean;
}) {
  const { d, fmtDate } = useI18n();
  const { c } = useTheme();
  const goalPct = useStore((s) => s.settings.dailyGoalPct);
  const goal = goalPct > 0 ? goalPct / 100 : 0.85;
  const [first] = useState(() => addDays(today, -BEFORE));
  const days = Array.from({ length: BEFORE + AFTER + 1 }, (_, i) => addDays(first, i));
  const start = Math.max(0, diffDays(first, selected) - 3);

  return (
    <FlatList
      horizontal
      data={days}
      keyExtractor={(day) => day}
      showsHorizontalScrollIndicator={false}
      initialScrollIndex={start}
      getItemLayout={(_, index) => ({ length: ITEM + GAP, offset: (ITEM + GAP) * index, index })}
      contentContainerStyle={{ paddingHorizontal: space.gutter }}
      style={{ marginHorizontal: -space.gutter }}
      renderItem={({ item: day }) => {
        const isSel = day === selected;
        const isToday = day === today;
        const { tone, progress } = day > today ? { tone: 'future' as const, progress: 0 } : statusFor(day);
        const dashed = tone === 'empty' && !isToday;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={fmtDate(day, true)}
            accessibilityState={{ selected: isSel, disabled: !futureSelectable && day > today }}
            disabled={!futureSelectable && day > today}
            onPress={() => {
              tap();
              onSelect(day);
            }}
            style={{
              width: ITEM,
              marginRight: GAP,
              alignItems: 'center',
              gap: space.sm,
              paddingVertical: space.sm,
              borderRadius: 18,
              backgroundColor: isSel ? c.surface : 'transparent',
            }}
          >
            <Txt v="caption" color={isSel || isToday ? c.text : c.textDim} style={{ fontWeight: isSel ? '600' : '400' }}>
              {d.weekdaysShort[weekdayOf(day)]}
            </Txt>
            <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
              {dashed ? (
                <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
                  <Circle
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={DASH_R}
                    stroke={c.textFaint}
                    strokeWidth={1.5}
                    strokeDasharray={`${DASH_SEG * 0.6} ${DASH_SEG * 0.4}`}
                    transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                    fill="none"
                  />
                </Svg>
              ) : (
                <ProgressRing progress={tone === 'missed' ? 1 : progress} colors={tone === 'missed' ? [c.danger, c.danger, c.danger] : [c.danger, c.warning, c.success]} track={c.border} goal={goal} />
              )}
              <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={tone === 'future' ? c.textFaint : c.text}>
                {Number(day.slice(8))}
              </Txt>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
