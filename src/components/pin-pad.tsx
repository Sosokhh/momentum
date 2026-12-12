import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { tap } from '@/components/ui';
import { space, useTheme } from '@/lib/theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export function PinDots({ length, filled, error }: { length: number; filled: number; error: number }) {
  const { c } = useTheme();
  const shake = useSharedValue(0);
  useEffect(() => {
    if (error === 0) return;
    shake.set(withSequence(withTiming(-12, { duration: 50 }), withTiming(12, { duration: 50 }), withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withSpring(0)));
  }, [error, shake]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  return (
    <Animated.View style={[{ flexDirection: 'row', gap: space.lg, justifyContent: 'center', height: 20 }, style]}>
      {Array.from({ length }, (_, i) => (
        <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: error && filled === 0 ? c.danger : c.text, backgroundColor: i < filled ? c.text : 'transparent' }} />
      ))}
    </Animated.View>
  );
}

function Key({ label, onPress, accessibilityLabel }: { label: React.ReactNode; onPress: () => void; accessibilityLabel: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}
    >
      {label}
    </Pressable>
  );
}

export function PinPad({
  value,
  maxLength,
  onChange,
  onBiometric,
  biometricLabel,
  deleteLabel,
}: {
  value: string;
  maxLength: number;
  onChange: (v: string) => void;
  onBiometric?: () => void;
  biometricLabel?: string;
  deleteLabel: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 76 * 3 + space.xl * 2, columnGap: space.xl, rowGap: space.md, justifyContent: 'center' }}>
      {KEYS.map((k) => {
        if (k === 'bio')
          return onBiometric ? (
            <Key key={k} label={<Ionicons name="scan-outline" size={30} color={c.accent} />} onPress={onBiometric} accessibilityLabel={biometricLabel ?? 'Face ID'} />
          ) : (
            <View key={k} style={{ width: 76, height: 76 }} />
          );
        if (k === 'del')
          return <Key key={k} label={<Ionicons name="backspace-outline" size={28} color={c.text} />} onPress={() => onChange(value.slice(0, -1))} accessibilityLabel={deleteLabel} />;
        return (
          <Key
            key={k}
            accessibilityLabel={k}
            label={<Text style={{ fontSize: 32, fontWeight: '400', color: c.text, fontVariant: ['tabular-nums'] }}>{k}</Text>}
            onPress={() => value.length < maxLength && onChange(value + k)}
          />
        );
      })}
    </View>
  );
}
