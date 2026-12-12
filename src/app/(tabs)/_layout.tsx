import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import { FloatingTabBar } from '@/components/tab-bar';
import { InTabs, type IconName } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

function TabIcon({ name, active, color, focused }: { name: IconName; active: IconName; color: ColorValue; focused: boolean }) {
  return <Ionicons name={focused ? active : name} size={24} color={color as string} />;
}

function icon(name: IconName, active: IconName) {
  return function TabBarIcon(p: { color: ColorValue; focused: boolean }) {
    return <TabIcon name={name} active={active} {...p} />;
  };
}

export default function TabsLayout() {
  const { t } = useI18n();
  const { c } = useTheme();
  const introSeen = useStore((s) => s.settings.introSeen);
  const onboarded = useStore((s) => s.settings.onboarded);
  if (!introSeen) return <Redirect href="/intro" />;
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <InTabs.Provider value>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: 'shift',
          lazy: false,
          sceneStyle: { backgroundColor: c.bg },
        }}
        tabBar={(props) => <FloatingTabBar {...props} />}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon('home-outline', 'home') }} />
        <Tabs.Screen name="training" options={{ title: t('tabs.training'), tabBarIcon: icon('barbell-outline', 'barbell') }} />
        <Tabs.Screen name="meds" options={{ title: t('tabs.meds'), tabBarIcon: icon('medkit-outline', 'medkit') }} />
        <Tabs.Screen name="habits" options={{ title: t('tabs.habits'), tabBarIcon: icon('checkmark-circle-outline', 'checkmark-circle') }} />
        <Tabs.Screen name="progress" options={{ title: t('tabs.progress'), tabBarIcon: icon('stats-chart-outline', 'stats-chart') }} />
      </Tabs>
    </InTabs.Provider>
  );
}
