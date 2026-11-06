import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Button, Sheet, Txt, tap } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { space, useTheme } from '@/lib/theme';

const ACTION_WIDTH = 80;
const DANGER_LIGHT = '#A8322A';
const DANGER_DARK = '#B8443A';

function DeleteAction({ progress, onPress }: { progress: SharedValue<number>; onPress: () => void }) {
  const { t } = useI18n();
  const { isDark } = useTheme();
  const fill = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, 0.15], [0, 1], Extrapolation.CLAMP) }));
  const icon = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [0.2, 0.7], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(p, [0.2, 0.85, 1], [0.4, 1.12, 1], Extrapolation.CLAMP) }, { rotate: `${interpolate(p, [0.2, 1], [-25, 0], Extrapolation.CLAMP)}deg` }],
    };
  });
  return (
    <Animated.View style={[{ width: ACTION_WIDTH, backgroundColor: isDark ? DANGER_DARK : DANGER_LIGHT }, fill]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={onPress} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={icon}>
          <Ionicons name="trash" size={24} color="#FFFFFF" />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export function SwipeToDelete({ name, body, onDelete, enabled = true, children }: { name: string; body?: string; onDelete: () => void; enabled?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const swipe = useRef<SwipeableMethods>(null);
  const confirmed = useRef(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const height = useSharedValue(0);
  const gone = useSharedValue(0);
  const collapse = useAnimatedStyle(() => {
    const p = gone.get();
    return { height: height.get() * (1 - p), opacity: 1 - p, transform: [{ translateX: -p * 60 }] };
  });
  const finish = () => {
    onDelete();
    gone.set(0);
    setRemoving(false);
    swipe.current?.reset();
  };
  const ask = () => {
    tap();
    setAsking(true);
  };
  const cancel = () => {
    setAsking(false);
    swipe.current?.close();
  };
  const confirm = () => {
    confirmed.current = true;
    setAsking(false);
  };
  const hidden = () => {
    if (!confirmed.current) return;
    confirmed.current = false;
    setRemoving(true);
    gone.set(
      withTiming(1, { duration: 280, easing: Easing.inOut(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
  };
  return (
    <>
      <Animated.View
        onLayout={(e) => {
          if (!removing) height.set(e.nativeEvent.layout.height);
        }}
        style={removing ? [{ overflow: 'hidden' }, collapse] : null}
      >
      <ReanimatedSwipeable
        ref={swipe}
        enabled={enabled}
        friction={1.6}
        rightThreshold={ACTION_WIDTH / 2}
        overshootRight={false}
        onSwipeableOpen={ask}
        childrenContainerStyle={{ backgroundColor: c.surface }}
        renderRightActions={(progress) => <DeleteAction progress={progress} onPress={ask} />}
      >
        {children}
      </ReanimatedSwipeable>
      </Animated.View>
      <Sheet
        visible={asking}
        onClose={cancel}
        onHidden={hidden}
        fit
        title={t('common.deleteNamed', { name })}
        footer={
          <View style={{ gap: space.sm }}>
            <Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={confirm} />
            <Button kind="secondary" label={t('common.cancel')} onPress={cancel} />
          </View>
        }
      >
        <Txt v="dim">{body ?? t('common.deleteConfirmBody')}</Txt>
      </Sheet>
    </>
  );
}
