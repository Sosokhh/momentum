import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { MAX_FONT_SCALE, Text } from '@/components/text';
import { addDays, addMonths, daysInMonth, startOfMonth, todayKey, weekdayOf } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { radius, space, useTheme } from '@/lib/theme';

export function CalendarPicker({ value, onChange, min, max }: { value: string; onChange: (date: string) => void; min?: string; max?: string }) {
  const { c } = useTheme();
  const { d, fmtMonth } = useI18n();
  const [month, setMonth] = useState(startOfMonth(value));
  const today = todayKey();
  const lastDay = addDays(month, daysInMonth(month) - 1);
  const canPrev = !min || month > min;
  const canNext = !max || lastDay < max;
  const cells: (string | null)[] = [...Array(weekdayOf(month)).fill(null), ...Array.from({ length: daysInMonth(month) }, (_, i) => addDays(month, i))];
  while (cells.length % 7 !== 0) cells.push(null);

  const arrow = (icon: 'chevron-back' | 'chevron-forward', enabled: boolean, step: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon === 'chevron-back' ? '‹' : '›'}
      disabled={!enabled}
      hitSlop={6}
      onPress={() => setMonth(addMonths(month, step))}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt, opacity: !enabled ? 0.35 : pressed ? 0.7 : 1 })}
    >
      <Ionicons name={icon} size={18} color={c.text} />
    </Pressable>
  );

  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('chevron-back', canPrev, -1)}
        <Text style={{ fontSize: 17, fontWeight: '600', color: c.text }}>{fmtMonth(month)}</Text>
        {arrow('chevron-forward', canNext, 1)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {d.weekdaysShort.map((w) => (
          <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 13, color: c.textFaint }}>
            {w}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((date, i) => {
          if (!date) return <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
          const selected = date === value;
          const disabled = (!!min && date < min) || (!!max && date > max);
          return (
            <Pressable key={date} accessibilityRole="button" aria-selected={selected} accessibilityLabel={date} disabled={disabled} onPress={() => onChange(date)} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: space.xs }}>
              <View style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.accent : 'transparent', borderWidth: date === today && !selected ? 1 : 0, borderColor: c.accent }}>
                <Text style={{ fontSize: 15, fontWeight: selected ? '600' : '400', color: selected ? c.onAccent : disabled ? c.textFaint : c.text, fontVariant: ['tabular-nums'] }}>{Number(date.slice(8))}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const WHEEL_ITEM = 44;
const WHEEL_PAD = 2;
const MINUTE_STEP = 5;
const pad2 = (n: number) => String(n).padStart(2, '0');

function WheelItem({ label, index, y, onPress }: { label: string; index: number; y: SharedValue<number>; onPress: () => void }) {
  const { c } = useTheme();
  const look = useAnimatedStyle(() => {
    const distance = y.get() / WHEEL_ITEM - index;
    const away = Math.abs(distance);
    return { opacity: Math.max(0.15, 1 - away * 0.4), transform: [{ perspective: 300 }, { rotateX: `${distance * 22}deg` }, { scale: 1 - Math.min(away, 3) * 0.08 }] };
  });
  return (
    <Pressable onPress={onPress} style={[{ height: WHEEL_ITEM, justifyContent: 'center', alignItems: 'center' }, Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as object) : null]}>
      <Animated.Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[{ fontSize: 26, color: c.text, fontVariant: ['tabular-nums'] }, look]}>{label}</Animated.Text>
    </Pressable>
  );
}

function Wheel({ values, value, onChange }: { values: number[]; value: number; onChange: (value: number) => void }) {
  const list = useAnimatedRef<Animated.ScrollView>();
  const startIndex = Math.max(0, values.indexOf(value));
  const y = useSharedValue(startIndex * WHEEL_ITEM);
  const current = useSharedValue(startIndex);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  }, [onChange]);
  const pick = (index: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    latest.current(values[index]);
  };
  const onScroll = useAnimatedScrollHandler((event) => {
    y.set(event.contentOffset.y);
    const index = Math.min(values.length - 1, Math.max(0, Math.round(event.contentOffset.y / WHEEL_ITEM)));
    if (index !== current.get()) {
      current.set(index);
      scheduleOnRN(pick, index);
    }
  });
  return (
    <Animated.ScrollView
      ref={list}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onLayout={() => list.current?.scrollTo({ y: startIndex * WHEEL_ITEM, animated: false })}
      snapToInterval={WHEEL_ITEM}
      decelerationRate="fast"
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      style={[{ width: 80, height: WHEEL_ITEM * (WHEEL_PAD * 2 + 1) }, Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory' } as object) : null]}
      contentContainerStyle={{ paddingVertical: WHEEL_ITEM * WHEEL_PAD }}
    >
      {values.map((v, i) => (
        <WheelItem key={v} label={pad2(v)} index={i} y={y} onPress={() => list.current?.scrollTo({ y: i * WHEEL_ITEM, animated: true })} />
      ))}
    </Animated.ScrollView>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function TimeWheel({ hour, minute, onChange }: { hour: number; minute: number; onChange: (hour: number, minute: number) => void }) {
  const { c } = useTheme();
  const [minutes] = useState(() => [...new Set([...Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP), minute])].sort((a, b) => a - b));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, height: WHEEL_ITEM, borderRadius: radius.md, backgroundColor: c.surface }} />
      <Wheel values={HOURS} value={hour} onChange={(h) => onChange(h, minute)} />
      <Text style={{ fontSize: 26, color: c.text }}>:</Text>
      <Wheel values={minutes} value={minute} onChange={(m) => onChange(hour, m)} />
    </View>
  );
}
