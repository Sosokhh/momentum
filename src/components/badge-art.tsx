import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Text } from '@/components/text';
import type { IconName } from '@/components/ui';
import type { BadgeDef } from '@/lib/streak';
import { useTheme, type Palette } from '@/lib/theme';

export function badgeColor(badge: BadgeDef, c: Palette): string {
  if (badge.id === 'water3') return c.ski;
  const map = { streak: c.focus, meds: c.meds, training: c.training, habits: c.accent, focus: c.learn, wealth: c.wealth };
  return map[badge.group];
}

function hexagon(size: number) {
  const r = size / 2;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${r + r * 0.92 * Math.cos(a)},${r + r * 0.92 * Math.sin(a)}`;
  });
  return `M${pts.join('L')}Z`;
}

export function BadgeArt({ badge, size = 96, locked = false }: { badge: BadgeDef; size?: number; locked?: boolean }) {
  const { c } = useTheme();
  const color = locked ? c.textFaint : badgeColor(badge, c);
  const gid = `g-${badge.id}-${locked ? 'l' : 'e'}-${size}`;
  const streak = badge.group === 'streak';
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.55 : 1 }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        {streak ? (
          <Path d={hexagon(size)} fill={`url(#${gid})`} stroke={color} strokeWidth={size * 0.04} strokeLinejoin="round" />
        ) : (
          <>
            <Circle cx={size / 2} cy={size / 2} r={size * 0.46} fill={`url(#${gid})`} />
            <Circle cx={size / 2} cy={size / 2} r={size * 0.38} fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={size * 0.025} />
          </>
        )}
      </Svg>
      <Ionicons name={badge.icon as IconName} size={size * 0.32} color="#FFFFFF" />
      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: Math.max(11, size * 0.17), fontVariant: ['tabular-nums'], marginTop: -size * 0.02 }}>{badge.value}</Text>
    </View>
  );
}
