import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Share, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { BadgeArt, badgeColor } from '@/components/badge-art';
import { Button, IconButton, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { BADGES } from '@/lib/streak';
import { space, useTheme } from '@/lib/theme';

function Piece({ x, delay, color, height }: { x: number; delay: number; color: string; height: number }) {
  const y = useSharedValue(-30);
  const spin = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(delay, withRepeat(withTiming(height, { duration: 2600, easing: Easing.linear }), -1)));
    spin.set(withRepeat(withTiming(360, { duration: 1400, easing: Easing.linear }), -1));
  }, [y, spin, delay, height]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: `${spin.get()}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', top: 0, left: x, width: 6, height: 14, borderRadius: 3, backgroundColor: color, opacity: 0.85 }, style]} />;
}

export function BadgeCelebration() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const badges = useStore((s) => s.badges);
  const enabled = useStore((s) => s.settings.badgeCelebrations);
  const next = Object.values(badges)
    .filter((b) => !b.seen)
    .sort((a, b) => a.earnedAt - b.earnedAt)[0];
  const def = next ? BADGES.find((b) => b.id === next.id) : undefined;
  const [pieces] = useState(() => Array.from({ length: 28 }, (_, i) => ({ x: Math.random(), delay: Math.random() * 2400, white: i % 3 === 0 })));
  const pop = useSharedValue(0.6);
  useEffect(() => {
    if (def) pop.set(withSpring(1, { damping: 9, stiffness: 140 }));
  }, [def, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  if (!next || !def || !enabled) return null;
  const color = badgeColor(def, c);
  const names = d.badges.names as Record<string, string>;
  const descs = d.badges.desc as Record<string, string>;
  const close = () => {
    pop.set(0.6);
    getState().put('badges', { ...next, seen: true });
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Svg width={width} height={height * 0.62} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="celebrate" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.9} />
              <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={height * 0.62} fill="url(#celebrate)" />
        </Svg>
        {pieces.map((p, i) => (
          <Piece key={i} x={p.x * width} delay={p.delay} color={p.white ? '#FFFFFF' : color} height={height * 0.6} />
        ))}
        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.gutter }}>
          <IconButton icon="close" filled onPress={close} label={t('common.close')} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.gutter }}>
          <Animated.View entering={ZoomIn.springify().damping(10)} style={popStyle}>
            <BadgeArt badge={def} size={Math.min(260, width * 0.62)} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250).duration(400)} style={{ alignItems: 'center', gap: space.xs, marginTop: space.xl }}>
            <Txt v="caption">{t('badges.unlocked')}</Txt>
            <Txt v="title" center>
              {names[def.id]}
            </Txt>
            <Txt center color={c.textDim}>
              {descs[def.id]}
            </Txt>
          </Animated.View>
        </View>
        <View style={{ paddingHorizontal: space.gutter, paddingBottom: insets.bottom + space.lg, gap: space.md }}>
          <Button
            icon="share-outline"
            label={t('badges.share')}
            onPress={() => void Share.share({ message: t('badges.shareText', { name: names[def.id], desc: descs[def.id] }) })}
          />
          <Button
            kind="secondary"
            icon="ribbon-outline"
            label={t('badges.viewAll')}
            onPress={() => {
              close();
              router.push('/badges');
            }}
          />
          <Pressable
            onPress={() => {
              close();
              getState().updateSettings({ badgeCelebrations: false });
            }}
            style={{ alignItems: 'center', paddingVertical: space.sm }}
          >
            <Txt v="caption">{t('badges.turnOff')}</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
