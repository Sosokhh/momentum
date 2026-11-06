import { Stack } from 'expo-router/js-stack';
import type { ReactNode } from 'react';
import { Easing } from 'react-native';

import { useTheme } from '@/lib/theme';

const SLIDE = { animation: 'timing', config: { duration: 300, easing: Easing.out(Easing.cubic) } } as const;

export function AppStack({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, cardStyle: { flex: 1, backgroundColor: c.bg }, animation: 'slide_from_right', gestureEnabled: false, transitionSpec: { open: SLIDE, close: SLIDE } }}>
      {children}
    </Stack>
  );
}
