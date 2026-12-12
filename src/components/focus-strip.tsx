import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { formatClock } from '@/lib/dates';
import { pauseFocus, reconcileFocus, remainingMs, resumeFocus } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

function Pulse({ color, active }: { color: string; active: boolean }) {
  const p = useSharedValue(1);
  useEffect(() => {
    p.set(active ? withRepeat(withTiming(0.35, { duration: 900 }), -1, true) : 1);
  }, [p, active]);
  const style = useAnimatedStyle(() => ({ opacity: p.get() }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, style]} />;
}

export function FocusStrip() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const pathname = usePathname();
  const timer = useStore((s) => s.settings.focusTimer);
  const [now, setNow] = useState(() => Date.now());
  const running = timer.status === 'running';

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setNow(Date.now());
      reconcileFocus();
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  if (timer.status === 'idle' || pathname.startsWith('/focus') || pathname.startsWith('/onboarding')) return null;
  const isBreak = timer.phase === 'break';
  const tint = isBreak ? c.info : c.accent;
  const label = isBreak ? t('focus.break') : timer.mode === 'deep' ? d.focus.modes.deep : t('focus.focus');

  return (
    <Animated.View entering={FadeInUp.duration(280)} exiting={FadeOutUp.duration(200)} style={{ paddingHorizontal: space.gutter, paddingBottom: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 6, height: 44, borderRadius: 22, backgroundColor: c.accentSoft }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} ${formatClock(remainingMs(timer, now))}`}
          onPress={() => router.push('/focus/immersive')}
          style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, paddingRight: space.sm, height: 44, opacity: pressed ? 0.7 : 1 })}
        >
          <Pulse color={tint} active={running} />
          <Text style={{ color: tint, fontWeight: '700', fontSize: 16, fontVariant: ['tabular-nums'] }}>{formatClock(remainingMs(timer, now))}</Text>
          <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 13 }}>
            {timer.status === 'paused' ? t('focus.ongoingPaused') : [label, timer.task].filter(Boolean).join(' · ')}
          </Text>
          {timer.block ? <Ionicons name="shield-checkmark" size={16} color={tint} /> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={running ? t('focus.pause') : t('focus.resume')}
          hitSlop={8}
          onPress={() => (running ? pauseFocus() : void resumeFocus())}
          style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: tint }}
        >
          <Ionicons name={running ? 'pause' : 'play'} size={16} color={c.onAccent} />
        </Pressable>
      </View>
    </Animated.View>
  );
}
