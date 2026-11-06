import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '@/lib/theme';

export function AppStack({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: Platform.OS === 'ios' ? 'simple_push' : 'ios_from_right', animationDuration: 300 }}>
      {children}
    </Stack>
  );
}
