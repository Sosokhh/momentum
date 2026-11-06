import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Settings } from '@/lib/types';

type Scene = Settings['focusScene'];

const PALETTES: Record<Scene, { sky: [string, string, string]; blobs: string[] }> = {
  ocean: { sky: ['#06263B', '#0F5C78', '#4FA3B3'], blobs: ['#7FD3E0', '#2E86AB', '#B8E6EC'] },
  forest: { sky: ['#0A2018', '#1F4A3F', '#4E8A6E'], blobs: ['#8CC7A1', '#2D6A5A', '#C9E4C5'] },
  night: { sky: ['#05060F', '#141838', '#2C3270'], blobs: ['#5560C9', '#2B2F6B', '#9AA3F0'] },
  sunset: { sky: ['#2A1328', '#8E3B46', '#E58F5B'], blobs: ['#F6C28B', '#C9564B', '#FFD9B0'] },
};

function Blob({ color, size, x, y, dx, dy, duration, delay }: { color: string; size: number; x: number; y: number; dx: number; dy: number; duration: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [p, duration, delay]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx * p.get() }, { translateY: dy * p.get() }, { scale: 1 + 0.15 * p.get() }],
    opacity: 0.35 + 0.25 * p.get(),
  }));
  const id = `b${color.replace('#', '')}${size}`;
  return (
    <Animated.View style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.9} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Star({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const p = useSharedValue(0.2);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 1800 + delay / 2, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: p.get() }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF' }, style]} />;
}

export function FocusScene({ scene }: { scene: Scene }) {
  const { width, height } = useWindowDimensions();
  const palette = PALETTES[scene];
  const [stars] = useState(() => Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random() * 0.7, size: 1 + Math.random() * 2.2, delay: Math.random() * 3000 })));
  const big = Math.max(width, height);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`sky-${scene}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={palette.sky[0]} />
            <Stop offset="0.55" stopColor={palette.sky[1]} />
            <Stop offset="1" stopColor={palette.sky[2]} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#sky-${scene})`} />
      </Svg>
      <Blob color={palette.blobs[0]} size={big * 0.9} x={width * 0.2} y={height * 0.25} dx={width * 0.25} dy={height * 0.08} duration={14000} delay={0} />
      <Blob color={palette.blobs[1]} size={big * 0.8} x={width * 0.85} y={height * 0.6} dx={-width * 0.3} dy={-height * 0.1} duration={17000} delay={1500} />
      <Blob color={palette.blobs[2]} size={big * 0.6} x={width * 0.4} y={height * 0.9} dx={width * 0.2} dy={-height * 0.12} duration={12000} delay={800} />
      {scene === 'night' ? stars.map((s, i) => <Star key={i} x={s.x * width} y={s.y * height} size={s.size} delay={s.delay} />) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.18)' }]} />
    </View>
  );
}
