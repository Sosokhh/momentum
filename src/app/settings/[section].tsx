import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Keyboard, Platform, Pressable, View } from 'react-native';

import { FormGroup, FormInput, FormPicker, FormRow, FormSwitch } from '@/components/form';
import { authenticate, canUseLock, UnlockPanel, useBiometricUnlock } from '@/components/lock-gate';
import { BackgroundPreview, rotationOffsetFor, usePageBackground } from '@/components/page-background';
import { PinSetupSheet } from '@/components/pin-setup';
import { ProfileAvatar } from '@/components/profile-avatar';
import { Screen, Sheet, SheetPresence, Txt } from '@/components/ui';
import { pickPageBackground, pickProfilePhoto, removeProfilePhoto } from '@/lib/backgrounds';
import { exportBackup, pickBackup } from '@/lib/backup';
import { useI18n } from '@/lib/i18n';
import { navItem, TOGGLEABLE_TOOLS, toolEnabled } from '@/lib/nav';
import { getPermission, NOTIFY_MODULES, openSystemSettings, requestPermission, scheduledCount, sendTest, syncNotifications, type PermissionState } from '@/lib/notifications';
import { clearFocusNotices } from '@/lib/focus';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { LOCKABLE_TOOLS } from '@/lib/tool-lock';
import type { Language, NotifyModule, PageBg, PageBgRotate, ThemePref } from '@/lib/types';

function ProfileSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  const userName = useStore((s) => s.settings.userName);
  const photoUri = useStore((s) => s.settings.profilePhotoUri);
  const [nameDraft, setNameDraft] = useState(userName);
  const saveName = () => {
    const name = nameDraft.trim();
    setNameDraft(name);
    getState().updateSettings({ userName: name });
    Keyboard.dismiss();
  };
  return (
    <>
    <Pressable accessibilityRole="button" accessibilityLabel={t('settings.profilePhotoChoose')} onPress={() => void pickProfilePhoto()} style={{ alignSelf: 'center', marginBottom: space.lg }}>
      <ProfileAvatar size={112} />
    </Pressable>
    <FormGroup style={{ marginTop: 0 }}>
      <FormRow label={t('settings.profilePhotoChoose')} icon="image-outline" onPress={() => void pickProfilePhoto()} />
      {photoUri ? <FormRow label={t('settings.profilePhotoRemove')} icon="trash-outline" color={c.danger} chevron={false} onPress={removeProfilePhoto} /> : null}
    </FormGroup>
    <FormGroup>
      <FormInput label={t('lock.yourName')} value={nameDraft} onChangeText={setNameDraft} onSubmit={saveName} placeholder={t('lock.namePlaceholder')} />
      {nameDraft.trim() !== userName ? <FormRow label={t('common.save')} color={c.accent} chevron={false} onPress={saveName} /> : null}
    </FormGroup>
    </>
  );
}

function LookSection() {
  const { t, d } = useI18n();
  const settings = useStore((s) => s.settings);
  const [previewBg, setPreviewBg] = useState<PageBg | null>(null);
  const closePreview = useCallback(() => setPreviewBg(null), []);
  const bgOptions = (['none', 'mountains', 'waves', 'clouds', 'snow', 'skiing', 'forest', 'stars', 'photo'] as PageBg[]).map((v) => ({ value: v, label: d.settings.backgrounds[v] }));
  const rotateOptions = (['off', 'hour', 'sixHours', 'day', 'week'] as PageBgRotate[]).map((v) => ({ value: v, label: d.settings.backgroundRotates[v] }));
  const current = usePageBackground();
  const applyBackground = (pageBg: PageBg) => {
    const { pageBgRotate, pageBgUri } = getState().settings;
    getState().updateSettings({ pageBg, pageBgRotate: pageBg === 'none' ? 'off' : pageBgRotate, pageBgOffset: rotationOffsetFor(pageBg, pageBgRotate, pageBgUri) });
    if (pageBg !== 'none') setPreviewBg(pageBg);
  };
  const chooseBackground = (pageBg: PageBg) => {
    if (pageBg === 'photo') {
      void pickPageBackground().then((picked) => picked && applyBackground('photo'));
      return;
    }
    applyBackground(pageBg);
  };
  return (
    <>
      <FormGroup style={{ marginTop: 0 }}>
        <FormPicker<Language>
          label={t('settings.language')}
          value={settings.language}
          onChange={(language) => getState().updateSettings({ language })}
          options={[
            { value: 'ka', label: 'ქართული' },
            { value: 'en', label: 'English' },
          ]}
        />
        <FormPicker<ThemePref> label={t('settings.theme')} value={settings.theme} onChange={(theme) => getState().updateSettings({ theme })} options={(['system', 'light', 'dark'] as ThemePref[]).map((v) => ({ value: v, label: d.settings.themes[v] }))} />
      </FormGroup>
      <FormGroup footer={t('settings.backgroundHint')}>
        <FormPicker<PageBg> label={t('settings.background')} value={current} onChange={chooseBackground} options={bgOptions} />
        <FormPicker<PageBgRotate> label={t('settings.backgroundRotate')} value={settings.pageBgRotate} onChange={(pageBgRotate) => getState().updateSettings({ pageBgRotate, pageBgOffset: 0 })} options={rotateOptions} />
        {current === 'photo' ? <FormRow label={t('settings.backgroundChangePhoto')} icon="image-outline" onPress={() => chooseBackground('photo')} /> : null}
      </FormGroup>
      {previewBg ? <BackgroundPreview label={d.settings.backgrounds[previewBg]} onClose={closePreview} /> : null}
    </>
  );
}

function GoalsSection() {
  const { t } = useI18n();
  const settings = useStore((s) => s.settings);
  return (
    <FormGroup style={{ marginTop: 0 }} footer={t('settings.dailyGoalHint')}>
      <FormPicker<number>
        label={t('settings.dailyGoal')}
        value={settings.dailyGoalPct}
        onChange={(dailyGoalPct) => getState().updateSettings({ dailyGoalPct })}
        options={[
          { value: 0, label: t('settings.dailyGoalAny') },
          { value: 50, label: '50%' },
          { value: 75, label: '75%' },
          { value: 100, label: '100%' },
        ]}
      />
      <FormRow label={t('tools.title')} value={t('settings.toolsOn', { n: TOGGLEABLE_TOOLS.filter((id) => settings.tools.includes(id)).length })} onPress={() => router.push('/tools')} />
      <FormRow label={t('nav.openSettings')} onPress={() => router.push('/navigation')} />
    </FormGroup>
  );
}

function NotificationsSection() {
  const { t, d } = useI18n();
  const settings = useStore((s) => s.settings);
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    void getPermission().then(setPerm);
    void scheduledCount().then(setCount).catch(() => setCount(0));
  }, []);
  useFocusEffect(refresh);
  const permLabel = perm === 'granted' ? t('settings.notifGranted') : perm === 'denied' ? t('settings.notifDenied') : t('settings.notifUndetermined');
  const resync = () =>
    void syncNotifications().then((n) => {
      refresh();
      Alert.alert(t('settings.resync'), t('settings.resynced', { count: n }));
    });
  const muted = settings.mutedNotifications ?? [];
  const modules = NOTIFY_MODULES.filter((module) => toolEnabled(module, settings.tools));
  const setModule = (module: NotifyModule, on: boolean) => {
    getState().updateSettings({ mutedNotifications: on ? muted.filter((x) => x !== module) : [...muted, module] });
    if (module === 'focus' && !on) clearFocusNotices();
  };
  return (
    <>
    <FormGroup style={{ marginTop: 0 }} footer={t('settings.scheduledCount', { count })}>
      <FormRow
        label={t('settings.notifStatus')}
        value={permLabel}
        onPress={perm === 'undetermined' ? () => void requestPermission().then(() => refresh()) : perm === 'denied' ? openSystemSettings : undefined}
      />
      <FormSwitch label={t('settings.sound')} value={settings.notificationSound} onChange={(notificationSound) => getState().updateSettings({ notificationSound })} />
      <FormSwitch label={t('settings.medGuidance')} value={settings.showMedGuidance} onChange={(showMedGuidance) => getState().updateSettings({ showMedGuidance })} />
      {perm === 'granted' ? <FormRow label={t('settings.resync')} icon="refresh" onPress={resync} /> : null}
      {perm === 'granted' ? <FormRow label={t('settings.testNotification')} icon="notifications-outline" onPress={() => void sendTest()} /> : null}
    </FormGroup>
    <FormGroup title={t('settings.notifModules')} footer={t('settings.notifModulesHint')}>
      {modules.map((module) => (
        <FormSwitch key={module} label={t(navItem(module)!.label)} hint={d.settings.notifModuleHints[module]} value={!muted.includes(module)} onChange={(on) => setModule(module, on)} />
      ))}
    </FormGroup>
    </>
  );
}

function toggleToolLock(id: string, on: boolean) {
  const current = getState().settings.lockedTools;
  getState().updateSettings({ lockedTools: on ? [...current, id] : current.filter((x) => x !== id) });
}

function ConfirmPinSheet({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const done = useCallback(() => {
    onConfirm();
    onClose();
  }, [onConfirm, onClose]);
  const unlockBiometric = useBiometricUnlock(t('lock.confirmTitle'), done);
  return (
    <Sheet visible onClose={onClose}>
      <View style={{ paddingBottom: space.md }}>
        <UnlockPanel title={t('lock.confirmTitle')} onUnlock={done} onBiometric={unlockBiometric} />
      </View>
    </Sheet>
  );
}

function SecuritySection() {
  const { t } = useI18n();
  const { c } = useTheme();
  const settings = useStore((s) => s.settings);
  const [pinMode, setPinMode] = useState<'set' | 'change' | 'remove' | null>(null);
  const [confirm, setConfirm] = useState<{ run: () => void } | null>(null);
  const guarded = (turnOn: boolean, run: () => void) => {
    if (turnOn) run();
    else setConfirm({ run });
  };
  const toggleBiometric = async (value: boolean) => {
    if (value && !(await canUseLock())) {
      Alert.alert(t('lock.biometric'), t('settings.appLockUnavailable'));
      return;
    }
    if (await authenticate(t('lock.biometric'))) getState().updateSettings({ lockBiometric: value });
  };
  return (
    <>
      <FormGroup style={{ marginTop: 0 }} footer={t('lock.securityHint')}>
        {settings.pinHash ? <FormRow label={t('lock.changePin')} value={t('lock.pinOn', { n: settings.pinLength })} icon="keypad-outline" onPress={() => setPinMode('change')} /> : null}
        {settings.pinHash && Platform.OS !== 'web' ? <FormSwitch label={t('lock.biometric')} hint={t('lock.biometricHint')} value={settings.lockBiometric} onChange={(v) => void toggleBiometric(v)} /> : null}
        {settings.pinHash ? <FormRow label={t('lock.removePin')} icon="lock-open-outline" color={c.danger} onPress={() => setPinMode('remove')} /> : null}
        {!settings.pinHash ? <FormRow label={t('lock.setPin')} icon="keypad-outline" onPress={() => setPinMode('set')} /> : null}
      </FormGroup>
      {settings.pinHash ? (
        <FormGroup>
          <FormSwitch label={t('lock.wholeApp')} hint={t('lock.wholeAppHint')} value={settings.appLock} onChange={(v) => guarded(v, () => getState().updateSettings({ appLock: v }))} />
        </FormGroup>
      ) : null}
      {settings.appLock && settings.pinHash ? null : (
      <FormGroup title={t('lock.lockedTools')} footer={settings.pinHash ? t('lock.lockedToolsHint') : undefined}>
        {settings.pinHash ? (
          LOCKABLE_TOOLS.filter((id) => toolEnabled(id, settings.tools)).map((id) => (
            <FormSwitch key={id} label={t(navItem(id)!.label)} value={settings.lockedTools.includes(id)} onChange={(v) => guarded(v, () => toggleToolLock(id, v))} />
          ))
        ) : (
          <FormRow label={t('lock.lockedToolsNeedPin')} icon="lock-closed-outline" onPress={() => setPinMode('set')} />
        )}
      </FormGroup>
      )}
      <SheetPresence item={pinMode}>{(item) => <PinSetupSheet mode={item} onClose={() => setPinMode(null)} />}</SheetPresence>
      <SheetPresence item={confirm}>{(item) => <ConfirmPinSheet onConfirm={item.run} onClose={() => setConfirm(null)} />}</SheetPresence>
    </>
  );
}

function DataSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  const doImport = async () => {
    const result = await pickBackup().catch(() => null);
    if (result === 'canceled') return;
    if (!result) {
      Alert.alert(t('settings.import'), t('settings.importInvalid'));
      return;
    }
    Alert.alert(t('settings.import'), t('settings.importConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          getState().replaceAll(result.collections, result.settings);
          void syncNotifications();
          Alert.alert(t('settings.import'), t('settings.importDone'));
        },
      },
    ]);
  };
  const deleteAll = () =>
    Alert.alert(t('settings.deleteAll'), t('settings.deleteAllConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('settings.deleteAll'), t('settings.deleteAllConfirm2'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('common.delete'),
              style: 'destructive',
              onPress: () => {
                getState().wipe();
                void syncNotifications();
                router.replace('/onboarding');
              },
            },
          ]),
      },
    ]);
  return (
    <FormGroup style={{ marginTop: 0 }} footer={t('settings.privacy')}>
      <FormRow label={t('settings.export')} icon="share-outline" onPress={() => void exportBackup().catch((e) => Alert.alert(t('settings.export'), String(e)))} />
      <FormRow label={t('settings.import')} icon="download-outline" onPress={() => void doImport()} />
      <FormRow label={t('settings.rerunSetup')} icon="map-outline" onPress={() => router.push('/onboarding')} />
      <FormRow label={t('settings.deleteAll')} icon="trash-outline" color={c.danger} onPress={deleteAll} />
    </FormGroup>
  );
}

const SECTIONS = { profile: ProfileSection, look: LookSection, goals: GoalsSection, notifications: NotificationsSection, security: SecuritySection, data: DataSection };

export default function SettingsSectionScreen() {
  const { section } = useLocalSearchParams<{ section: keyof typeof SECTIONS }>();
  const { t, d } = useI18n();
  const Section = SECTIONS[section] as (typeof SECTIONS)[keyof typeof SECTIONS] | undefined;
  return (
    <Screen back title={Section ? d.settings.sections[section] : t('settings.title')}>
      {Section ? <Section /> : <Txt v="dim">{t('common.empty')}</Txt>}
    </Screen>
  );
}
