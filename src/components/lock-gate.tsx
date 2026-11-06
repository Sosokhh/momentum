import Ionicons from '@expo/vector-icons/Ionicons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { PinDots, PinPad } from '@/components/pin-pad';
import { Button, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { navItem, type NavId } from '@/lib/nav';
import { checkPin, COOLDOWN_MS, MAX_TRIES } from '@/lib/pin';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { relockTools, unlockTool } from '@/lib/tool-lock';

export async function authenticate(prompt: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: prompt, disableDeviceFallback: false });
    return res.success;
  } catch {
    return false;
  }
}

export async function canUseLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

const attempts = { tries: 0, blockedUntil: 0 };

export function UnlockPanel({ title, onUnlock, onBiometric }: { title: string; onUnlock: () => void; onBiometric: () => void }) {
  const pinSet = useStore((s) => s.settings.pinHash !== '');
  const pinLength = useStore((s) => s.settings.pinLength);
  const biometric = useStore((s) => s.settings.lockBiometric);
  const { t } = useI18n();
  const { c } = useTheme();
  const [pin, setPinValue] = useState('');
  const [errors, setErrors] = useState(0);
  const [tries, setTries] = useState(attempts.tries);
  const [blockedUntil, setBlockedUntil] = useState(attempts.blockedUntil);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (blockedUntil <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= blockedUntil) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [blockedUntil]);

  const onPin = (value: string) => {
    if (blockedUntil > Date.now()) return;
    setPinValue(value);
    if (value.length < pinLength) return;
    void checkPin(value).then((ok) => {
      setPinValue('');
      if (ok) {
        attempts.tries = 0;
        setTries(0);
        onUnlock();
        return;
      }
      const next = tries + 1;
      setErrors((e) => e + 1);
      if (next >= MAX_TRIES) {
        attempts.blockedUntil = Date.now() + COOLDOWN_MS;
        attempts.tries = 0;
        setBlockedUntil(attempts.blockedUntil);
        setNow(Date.now());
        setTries(0);
        return;
      }
      attempts.tries = next;
      setTries(next);
    });
  };

  const wait = Math.max(0, Math.ceil((blockedUntil - now) / 1000));

  return (
    <View style={{ alignItems: 'center', gap: space.xl }}>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <Ionicons name="lock-closed" size={32} color={c.accent} />
        <Txt v="title" center>
          {title}
        </Txt>
        <Txt v="caption" center>
          {pinSet ? t('lock.enterPin') : t('lock.useBiometric')}
        </Txt>
      </View>
      {pinSet ? (
        <>
          <PinDots length={pinLength} filled={pin.length} error={errors} />
          {wait > 0 ? (
            <Txt v="caption" color={c.danger}>
              {t('lock.tooMany', { seconds: wait })}
            </Txt>
          ) : tries > 0 ? (
            <Txt v="caption" color={c.danger}>
              {t('lock.wrong', { left: MAX_TRIES - tries })}
            </Txt>
          ) : (
            <View style={{ height: 18 }} />
          )}
          <PinPad
            value={pin}
            maxLength={pinLength}
            onChange={onPin}
            onBiometric={biometric && Platform.OS !== 'web' ? onBiometric : undefined}
            biometricLabel={t('lock.biometric')}
            deleteLabel={t('lock.delete')}
          />
          {Platform.OS !== 'web' && !biometric ? <Button kind="ghost" label={t('lock.forgot')} onPress={onBiometric} /> : null}
        </>
      ) : (
        <Button label={t('lock.unlock')} icon="scan-outline" onPress={onBiometric} />
      )}
    </View>
  );
}

export function useBiometricUnlock(prompt: string, onUnlock: () => void): () => void {
  const authing = useRef(false);
  return useCallback(() => {
    if (authing.current) return;
    authing.current = true;
    void authenticate(prompt).then((ok) => {
      authing.current = false;
      if (ok) onUnlock();
    });
  }, [prompt, onUnlock]);
}

export function ToolLockPanel({ tool }: { tool: NavId }) {
  const { t } = useI18n();
  const biometric = useStore((s) => s.settings.lockBiometric);
  const name = t(navItem(tool)!.label);
  const unlock = useCallback(() => unlockTool(tool), [tool]);
  const unlockBiometric = useBiometricUnlock(t('lock.toolPrompt', { name }), unlock);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current || !biometric || Platform.OS === 'web') return;
    asked.current = true;
    unlockBiometric();
  }, [biometric, unlockBiometric]);

  return (
    <View style={{ paddingTop: space.xl }}>
      <UnlockPanel title={t('lock.toolLocked', { name })} onUnlock={unlock} onBiometric={unlockBiometric} />
    </View>
  );
}

export function LockGate({ children }: { children: ReactNode }) {
  const enabled = useStore((s) => s.settings.appLock);
  const pinSet = useStore((s) => s.settings.pinHash !== '');
  const biometric = useStore((s) => s.settings.lockBiometric);
  const name = useStore((s) => s.settings.userName);
  const { t } = useI18n();
  const { c } = useTheme();
  const [locked, setLocked] = useState(enabled);
  const lockedRef = useRef(locked);
  const useBio = biometric || !pinSet;
  const unlock = useCallback(() => setLocked(false), []);
  const unlockBiometric = useBiometricUnlock(t('lock.unlockPrompt'), unlock);

  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') relockTools();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (lockedRef.current && AppState.currentState === 'active' && useBio) unlockBiometric();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') setLocked(true);
      if (s === 'active' && lockedRef.current && useBio) unlockBiometric();
    });
    return () => sub.remove();
  }, [enabled, useBio, unlockBiometric]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={enabled && locked} importantForAccessibility={enabled && locked ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {enabled && locked ? (
        <Animated.View exiting={FadeOut.duration(250)} style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl }]}>
          <UnlockPanel title={name ? t('lock.helloName', { name }) : t('lock.hello')} onUnlock={unlock} onBiometric={unlockBiometric} />
        </Animated.View>
      ) : null}
    </View>
  );
}
