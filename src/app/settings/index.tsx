import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProfileAvatar } from '@/components/profile-avatar';
import { Card, Screen, Txt, type IconName } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

const ROWS = [
  { section: 'look', icon: 'color-palette-outline' },
  { section: 'goals', icon: 'flag-outline' },
  { section: 'notifications', icon: 'notifications-outline' },
  { section: 'security', icon: 'shield-outline' },
  { section: 'data', icon: 'server-outline' },
] as const satisfies readonly { section: string; icon: IconName }[];

export default function SettingsScreen() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const userName = useStore((s) => s.settings.userName);
  const open = (section: string) => router.push({ pathname: '/settings/[section]', params: { section } });
  return (
    <Screen back title={t('settings.title')}>
      <Card onPress={() => open('profile')} style={{ marginTop: space.sm }}>
        <View style={styles.profile}>
          <ProfileAvatar size={56} />
          <View style={{ flex: 1 }}>
            <Txt v="h3">{userName || t('lock.yourName')}</Txt>
            <Txt v="dim">{t('settings.profileHint')}</Txt>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.text} />
        </View>
      </Card>

      <Card list style={{ marginTop: space.lg }}>
        {ROWS.map((row, i) => (
          <Pressable key={row.section} accessibilityRole="button" onPress={() => open(row.section)} style={({ pressed }) => [styles.row, { borderColor: c.border, borderBottomWidth: i === ROWS.length - 1 ? 0 : StyleSheet.hairlineWidth, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name={row.icon} size={24} color={c.text} />
            <Txt style={{ flex: 1 }}>{d.settings.sections[row.section]}</Txt>
            <Ionicons name="chevron-forward" size={20} color={c.text} />
          </Pressable>
        ))}
      </Card>

      <Card list style={{ marginTop: space.lg }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/design')} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="shapes-outline" size={24} color={c.text} />
          <Txt style={{ flex: 1 }}>{t('design.title')}</Txt>
          <Ionicons name="chevron-forward" size={20} color={c.text} />
        </Pressable>
      </Card>

      <Txt v="caption" style={{ marginTop: space.lg, textAlign: 'center' }}>
        Momentum · {t('settings.version')} {Constants.expoConfig?.version ?? '1.0.0'}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
