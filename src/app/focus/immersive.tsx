import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/text';
import { EndConfirm } from '@/components/focus-start';
import { FocusBackground } from '@/components/focus-background';
import { usePressScale, AnimatedPressable } from '@/components/motion';
import { Button, ChipGroup, Sheet, Stepper, SwitchRow, Txt, tap, SheetPresence } from '@/components/ui';
import { playBell, setAmbience, stopAmbience } from '@/lib/ambience';
import { pickBackground, resetBackground } from '@/lib/backgrounds';
import { formatClock, timeOf } from '@/lib/dates';
import { endSession, pauseFocus, reconcileFocus, remainingMs, resumeFocus, startFocus } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space } from '@/lib/theme';
import type { Settings } from '@/lib/types';

function RoundButton({ icon, onPress, size = 76, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void; size?: number; label: string }) {
  const press = usePressScale(0.9);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }, press.style]}
    >
      <Ionicons name={icon} size={size * 0.42} color="#FFFFFF" />
    </AnimatedPressable>
  );
}

export default function ImmersiveFocus() {
  const { t, d } = useI18n();
  const insets = useSafeAreaInsets();
  const settings = useStore((s) => s.settings);
  const selections = useStore((s) => s.blockSelections);
  const timer = settings.focusTimer;
  const [now, setNow] = useState(() => Date.now());
  const [atmosphere, setAtmosphere] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const lastStatus = useRef(timer.status);
  const running = timer.status === 'running';
  const navigation = useNavigation();
  const shown = useSharedValue(0);
  const { height } = useWindowDimensions();
  const leaving = useRef(false);
  const [exitAction, setExitAction] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);

  useEffect(() => {
    shown.set(withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) }));
  }, [shown]);

  usePreventRemove(exitAction === null, ({ data }) => {
    if (leaving.current) return;
    leaving.current = true;
    shown.set(withTiming(0, { duration: 360, easing: Easing.in(Easing.cubic) }, () => scheduleOnRN(setExitAction, data.action)));
  });

  useEffect(() => {
    if (exitAction) navigation.dispatch(exitAction);
  }, [exitAction, navigation]);

  const screenStyle = useAnimatedStyle(() => ({ transform: [{ translateY: height * (1 - shown.get()) }] }));

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      const finished = reconcileFocus();
      if (finished && getState().settings.focusBells) playBell(getState().settings.focusVolume);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setAmbience(settings.focusSound, settings.focusVolume, running);
  }, [settings.focusSound, settings.focusVolume, running]);

  useEffect(() => () => stopAmbience(), []);

  useEffect(() => {
    if (lastStatus.current === 'idle' && timer.status === 'running' && settings.focusBells) playBell(settings.focusVolume);
    lastStatus.current = timer.status;
  }, [timer.status, settings.focusBells, settings.focusVolume]);

  const remaining = remainingMs(timer, now);
  const total = timer.plannedMin * 60000;
  const idle = timer.status === 'idle';
  const isBreak = timer.phase === 'break';
  const set = (patch: Partial<Settings>) => getState().updateSettings(patch);

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: '#05060F', overflow: 'hidden' }, screenStyle]}>
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill}>
        <FocusBackground settings={settings} />
      </View>

      <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.gutter, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace('/focus'))} style={styles.chip}>
          <Ionicons name="chevron-down" size={22} color="#FFFFFF" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('focus.atmosphere')} hitSlop={10} onPress={() => setAtmosphere(true)} style={styles.pill}>
          <Ionicons name={settings.focusSound === 'none' ? 'volume-mute' : 'musical-notes'} size={18} color="#FFFFFF" />
          <Text style={styles.chipText}>{d.focus.sounds[settings.focusSound]}</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.gutter }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Text style={styles.caption}>{timer.status === 'paused' ? t('focus.ongoingPaused') : isBreak ? t('focus.break') : timer.mode === 'deep' ? d.focus.modes.deep : t('focus.focus')}</Text>
          {timer.task ? (
            <Text style={styles.task} numberOfLines={2}>
              {timer.task}
            </Text>
          ) : null}
          <Text style={styles.clock}>{formatClock(remaining)}</Text>
          <View style={{ width: 220, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
            <View style={{ width: `${total && !idle ? Math.min(100, (1 - remaining / total) * 100) : 0}%`, height: 3, backgroundColor: '#FFFFFF' }} />
          </View>
          {!idle && timer.endsAt ? <Text style={styles.caption}>→ {timeOf(timer.endsAt)}</Text> : null}
          {timer.block ? (
            <Animated.View entering={FadeIn} style={[styles.pill, { marginTop: space.sm }]}>
              <Ionicons name="shield-checkmark" size={16} color="#FFFFFF" />
              <Text style={styles.chipText}>{selections[timer.block.selectionId]?.name ?? t('focus.homeBlocked')}</Text>
            </Animated.View>
          ) : null}
        </View>
      </View>

      <View style={{ paddingBottom: insets.bottom + space.xl, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.xl }}>
        {!idle ? <RoundButton icon="stop" size={56} label={t('focus.end')} onPress={() => (isBreak ? endSession() : setConfirmEnd(true))} /> : null}
        {running ? <RoundButton icon="pause" label={t('focus.pause')} onPress={pauseFocus} /> : null}
        {timer.status === 'paused' ? <RoundButton icon="play" label={t('focus.resume')} onPress={() => void resumeFocus()} /> : null}
        {idle ? <RoundButton icon="play" label={t('common.start')} onPress={() => (isBreak ? startFocus() : router.replace('/focus/start'))} /> : null}
      </View>

      {atmosphere ? (
        <Sheet visible onClose={() => setAtmosphere(false)} title={t('focus.atmosphere')}>
          <View style={{ gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <Txt v="label">{t('focus.sound')}</Txt>
              <ChipGroup<Settings['focusSound']> value={settings.focusSound} onChange={(focusSound) => set({ focusSound })} options={(['none', 'rain', 'ocean', 'brown'] as const).map((v) => ({ value: v, label: d.focus.sounds[v] }))} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt>{t('focus.volume')}</Txt>
              <Stepper value={Math.round(settings.focusVolume * 100)} min={0} max={100} step={10} onChange={(v) => set({ focusVolume: v / 100 })} suffix="%" />
            </View>
            <View style={{ gap: space.sm }}>
              <Txt v="label">{t('focus.scene')}</Txt>
              <ChipGroup<string>
                value={settings.focusBgType === 'scene' ? settings.focusScene : settings.focusBgType}
                onChange={(v) => {
                  if (v === 'image' || v === 'video') return;
                  set({ focusScene: v as Settings['focusScene'], focusBgType: 'scene', focusBgUri: '' });
                }}
                options={[
                  ...(['ocean', 'forest', 'night', 'sunset'] as const).map((v) => ({ value: v, label: d.focus.scenes[v] })),
                  ...(settings.focusBgType !== 'scene' ? [{ value: settings.focusBgType, label: settings.focusBgType === 'video' ? t('focus.bgVideo') : t('focus.bgPhoto') }] : []),
                ]}
              />
              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
                <Button small kind="secondary" icon="image-outline" label={t('focus.bgPickPhoto')} onPress={() => void pickBackground('image')} />
                <Button small kind="secondary" icon="videocam-outline" label={t('focus.bgPickVideo')} onPress={() => void pickBackground('video')} />
              </View>
              {settings.focusBgType !== 'scene' ? <Button small kind="ghost" label={t('focus.bgReset')} onPress={resetBackground} /> : null}
              <Txt v="caption">{t('focus.bgHint')}</Txt>
            </View>
            <SwitchRow label={t('focus.bells')} value={settings.focusBells} onChange={(focusBells) => set({ focusBells })} />
            <SwitchRow label={t('focus.autoImmersive')} value={settings.focusImmersive} onChange={(focusImmersive) => set({ focusImmersive })} />
          </View>
        </Sheet>
      ) : null}

      <SheetPresence item={confirmEnd}>
        {() => (
        <EndConfirm
          doneMin={Math.max(0, Math.floor((total - remaining) / 60000))}
          blocked={!!timer.block}
          onKeep={() => setConfirmEnd(false)}
          onEnd={() => {
            setConfirmEnd(false);
            endSession();
            if (router.canGoBack()) router.back();
            else router.replace('/focus');
          }}
        />
        )}
      </SheetPresence>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: { height: 40, width: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  pill: { height: 40, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, backgroundColor: 'rgba(255,255,255,0.16)' },
  chipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  caption: { color: 'rgba(255,255,255,0.9)', fontSize: 16, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8 },
  task: { color: '#FFFFFF', fontSize: 20, fontWeight: '600', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8 },
  clock: { color: '#FFFFFF', fontSize: 88, fontWeight: '300', fontVariant: ['tabular-nums'], letterSpacing: -2, marginVertical: space.sm, textShadowColor: 'rgba(0,0,0,0.3)', textShadowRadius: 12 },
});
