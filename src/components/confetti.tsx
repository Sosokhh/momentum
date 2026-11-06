import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/lib/theme';

const PIECES = Array.from({ length: 36 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1), drift: r(2) * 2 - 1, spin: r(3) * 2 - 1, delay: r(4) * 350, size: 6 + r(5) * 6, round: r(6) > 0.6, color: i % 5 };
});

function Piece({ piece, width, height, color, last, onDone }: { piece: (typeof PIECES)[number]; width: number; height: number; color: string; last: boolean; onDone: () => void }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        piece.delay,
        withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }, (done) => {
          if (done && last) scheduleOnRN(onDone);
        }),
      ),
    );
  }, [t, piece.delay, last, onDone]);
  const style = useAnimatedStyle(() => ({
    opacity: t.get() < 0.75 ? 1 : (1 - t.get()) * 4,
    transform: [
      { translateX: piece.drift * 70 * t.get() },
      { translateY: -40 + t.get() * height * 0.75 },
      { rotate: `${piece.spin * 540 * t.get()}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', top: 0, left: piece.x * width, width: piece.size, height: piece.round ? piece.size : piece.size * 0.45, borderRadius: piece.round ? piece.size / 2 : 1.5, backgroundColor: color },
        style,
      ]}
    />
  );
}

export function Confetti({ onDone }: { onDone: () => void }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const colors = [c.success, c.warning, c.info, c.social, c.training];
  useEffect(() => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {PIECES.map((p, i) => (
        <Piece key={i} piece={p} width={width} height={height} color={colors[p.color]} last={i === PIECES.length - 1} onDone={onDone} />
      ))}
    </View>
  );
}
