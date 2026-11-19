import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { UrgeSheet } from '@/components/recovery';
import { Button, Card, Empty, Row, Screen, SheetPresence, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { topicColors } from '@/lib/learn';
import { URGE_WAVE_MIN } from '@/lib/recovery';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/today';
import type { Recovery } from '@/lib/types';

const INHALE_MS = 4000;
const EXHALE_MS = 6000;
const CIRCLE = 220;
const MAX_ALTERNATIVES = 3;

export default function SosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useStore((s) => s.recoveries[id]);
  const { t } = useI18n();
  if (!item) {
    return (
      <Screen back title={t('recovery.sosTitle')}>
        <Empty text={t('recovery.noLogs')} />
      </Screen>
    );
  }
  return <Sos item={item} />;
}

function Sos({ item }: { item: Recovery }) {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const now = useNow(1000);
  const [startedAt] = useState(() => Date.now());
  const [reasonPick] = useState(() => Math.floor(Math.random() * 1000));
  const [logging, setLogging] = useState<'passed' | 'slipped' | null>(null);
  const scale = useSharedValue(0.8);
  const { fg, soft } = topicColors(c, item.color);
  const elapsed = Math.max(0, now - startedAt);
  const left = Math.max(0, URGE_WAVE_MIN * 60000 - elapsed);
  const done = left === 0;
  const inhaling = elapsed % (INHALE_MS + EXHALE_MS) < INHALE_MS;
  const seconds = Math.ceil(left / 1000);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const alternatives = (item.alternatives.length > 0 ? item.alternatives : d.recovery.defaultAlternatives).slice(0, MAX_ALTERNATIVES);
  const reason = item.reasons.length > 0 ? item.reasons[reasonPick % item.reasons.length] : null;

  useEffect(() => {
    scale.set(withRepeat(withSequence(withTiming(1, { duration: INHALE_MS, easing: Easing.inOut(Easing.quad) }), withTiming(0.8, { duration: EXHALE_MS, easing: Easing.inOut(Easing.quad) })), -1));
  }, [scale]);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/recovery/[id]', params: { id: item.id } });
  };

  const breathing = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Screen
      back
      title={t('recovery.sosTitle')}
      footer={
        <Row>
          <Button flex kind="success" icon="checkmark" label={t('recovery.passed')} onPress={() => setLogging('passed')} />
          <Button flex kind="secondary" label={t('recovery.slipped')} onPress={() => setLogging('slipped')} />
        </Row>
      }
    >
      <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.lg }}>
        <View style={{ width: CIRCLE, height: CIRCLE, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, backgroundColor: soft }, breathing]} />
          {done ? (
            <Ionicons name="checkmark-circle" size={64} color={fg} />
          ) : (
            <View style={{ alignItems: 'center' }}>
              <Txt style={{ fontSize: 44, fontWeight: '700', lineHeight: 50, fontVariant: ['tabular-nums'] }}>{clock}</Txt>
              <Txt v="dim">{inhaling ? t('recovery.breatheIn') : t('recovery.breatheOut')}</Txt>
            </View>
          )}
        </View>
        <Txt v="dim" style={{ textAlign: 'center' }}>
          {done ? t('recovery.waveDone') : t('recovery.waveHint')}
        </Txt>
      </View>

      {reason ? (
        <Card style={{ marginTop: space.md }}>
          <Row gap={space.md} style={{ alignItems: 'stretch' }}>
            <View style={{ width: 3, borderRadius: 2, backgroundColor: fg }} />
            <Txt style={{ flex: 1 }}>{reason}</Txt>
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: space.sm, marginTop: space.md }}>
        <Txt v="label">{t('recovery.tryInstead')}</Txt>
        {alternatives.map((text, i) => (
          <Row key={i} style={{ alignItems: 'flex-start' }}>
            <Ionicons name="arrow-forward-circle" size={16} color={fg} style={{ marginTop: 3 }} />
            <Txt style={{ flex: 1 }}>{text}</Txt>
          </Row>
        ))}
      </Card>

      <SheetPresence item={logging}>{(kind) => <UrgeSheet item={item} relapse={kind === 'slipped'} onClose={() => setLogging(null)} onSaved={leave} />}</SheetPresence>
    </Screen>
  );
}
