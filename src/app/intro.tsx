import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { type FlatList, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  interpolateColor,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { IntroArt, type IntroArtKind } from '@/components/intro-art';
import { Button, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { requestPermission } from '@/lib/notifications';
import { getState } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

const SLIDES: IntroArtKind[] = ['welcome', 'habits', 'training', 'focus', 'progress'];

function Dot({ index, x, width, active, idle, onPress }: { index: number; x: SharedValue<number>; width: number; active: string; idle: string; onPress: () => void }) {
  const style = useAnimatedStyle(() => {
    const distance = Math.min(Math.abs(x.get() / width - index), 1);
    return { width: 7 + 11 * (1 - distance), backgroundColor: interpolateColor(distance, [0, 1], [active, idle]) };
  });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${index + 1} / ${SLIDES.length}`} hitSlop={8} onPress={onPress}>
      <Animated.View style={[{ height: 7, borderRadius: 4 }, style]} />
    </Pressable>
  );
}

function Parallax({ index, x, width, children }: { index: number; x: SharedValue<number>; width: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const offset = x.get() - index * width;
    const away = Math.min(Math.abs(offset) / width, 1);
    return { opacity: 1 - away * 0.7, transform: [{ translateX: offset * 0.35 }, { scale: 1 - away * 0.08 }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

export default function Intro() {
  const { d, t } = useI18n();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [asking, setAsking] = useState(false);
  const [listHeight, setListHeight] = useState(0);
  const list = useRef<FlatList<IntroArtKind>>(null);
  const x = useSharedValue(0);
  const art = Math.min(width - space.gutter * 2, 340);
  const last = page === SLIDES.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  useAnimatedReaction(
    () => Math.round(x.get() / width),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setPage, current);
    },
  );

  const finish = () => {
    const { onboarded } = getState().settings;
    getState().updateSettings({ introSeen: true });
    router.replace(onboarded ? '/' : '/onboarding');
  };

  const enableNotifications = () => {
    if (Platform.OS === 'web') return finish();
    void requestPermission().then(finish);
  };

  if (asking) {
    return (
      <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.gutter }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
          <IntroArt kind="notify" size={art} />
          <Txt v="title" center>
            {t('intro.notifyTitle')}
          </Txt>
          <Txt v="dim" center color={c.textDim}>
            {t('intro.notifyBody')}
          </Txt>
        </View>
        <View style={{ gap: space.sm }}>
          <Button label={t('intro.notifyEnable')} icon="notifications-outline" onPress={enableNotifications} />
          <Button kind="ghost" label={t('intro.notifyNo')} onPress={finish} />
        </View>
      </Animated.View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }}>
      <View style={{ height: 48, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: space.gutter }}>
        {!last ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setAsking(true)}>
            <Txt v="caption" color={c.textDim}>
              {t('intro.skip')}
            </Txt>
          </Pressable>
        ) : null}
      </View>
      <Animated.FlatList
        ref={list}
        data={SLIDES}
        keyExtractor={(kind) => kind}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setListHeight(e.nativeEvent.layout.height)}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item, index }) => (
          <View style={{ width, height: listHeight, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: space.gutter * 1.5 }}>
            <Parallax index={index} x={x} width={width}>
              <IntroArt kind={item} size={art} />
            </Parallax>
            <Txt v="title" center>
              {d.intro[`${item}Title` as keyof typeof d.intro]}
            </Txt>
            <Txt v="dim" center color={c.textDim}>
              {d.intro[`${item}Body` as keyof typeof d.intro]}
            </Txt>
          </View>
        )}
      />
      <View style={{ paddingHorizontal: space.gutter, gap: space.lg }}>
        <View style={{ height: 52, justifyContent: 'center' }}>
          {last ? (
            <Animated.View entering={FadeIn.duration(250)}>
              <Button label={t('intro.getStarted')} onPress={() => setAsking(true)} />
            </Animated.View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm }}>
          {SLIDES.map((kind, i) => (
            <Dot key={kind} index={i} x={x} width={width} active={c.text} idle={c.textFaint} onPress={() => list.current?.scrollToIndex({ index: i, animated: true })} />
          ))}
        </View>
      </View>
    </View>
  );
}
