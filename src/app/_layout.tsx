import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppStack } from '@/components/app-stack';
import { BadgeCelebration } from '@/components/badge-celebration';
import { LockGate } from '@/components/lock-gate';
import { reconcileFocus } from '@/lib/focus';
import { handleResponse, startNotificationSync } from '@/lib/notifications';
import { startBadgeWatcher } from '@/lib/streak';
import { useTheme } from '@/lib/theme';

function useNotificationResponses() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = async (response: Notifications.NotificationResponse) => {
      const url = await handleResponse(response);
      Notifications.clearLastNotificationResponse();
      if (url) router.push(url as never);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) void open(last);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => void open(r));
    return () => sub.remove();
  }, []);
}

function useBackgroundWork() {
  useEffect(() => {
    reconcileFocus();
    const stop = startNotificationSync();
    const stopBadges = startBadgeWatcher();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reconcileFocus();
    });
    return () => {
      stop();
      stopBadges();
      sub.remove();
    };
  }, []);
}

export default function RootLayout() {
  const { c, isDark } = useTheme();
  useNotificationResponses();
  useBackgroundWork();

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <LockGate>
        <View style={{ flex: 1, backgroundColor: c.bg }}>
          <AppStack>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="intro" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="focus/immersive" options={{ presentation: 'transparentModal', animation: 'none' }} />
          </AppStack>
          <BadgeCelebration />
        </View>
      </LockGate>
    </GestureHandlerRootView>
  );
}
