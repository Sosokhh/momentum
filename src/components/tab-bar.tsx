import Ionicons from "@expo/vector-icons/Ionicons";
import { BlurView } from "expo-blur";
import { router, type Href } from "expo-router";
import type { Tabs } from "expo-router/js-tabs";
import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TIGHT_FONT_SCALE } from "@/components/text";
import { tap, type IconName } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { cleanBar, navItem } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { TAB_BAR_HEIGHT, tabBarBottom } from "@/lib/tab-metrics";
import { space, useTheme } from "@/lib/theme";

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const HEIGHT = TAB_BAR_HEIGHT;
const INSET = 8;
const BAR_MARGIN = space.gutter + space.sm;
const PILL_GAP = 4;
const SIDE = 5;
const SPRING = { damping: 20, stiffness: 220, mass: 0.7 };

function TabItem({
  focused,
  label,
  renderIcon,
  onPress,
  onLongPress,
}: {
  focused: boolean;
  label: string;
  renderIcon: (focused: boolean, color: string) => React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { c } = useTheme();
  const active = useSharedValue(focused ? 1 : 0);
  const scale = useSharedValue(1);
  useEffect(() => {
    active.set(withTiming(focused ? 1 : 0, { duration: 220 }));
    if (focused)
      scale.set(
        withSequence(
          withSpring(1.14, { damping: 8, stiffness: 400 }),
          withSpring(1, SPRING),
        ),
      );
  }, [focused, active, scale]);
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }, { translateY: -2 * active.get() }],
  }));
  const onStyle = useAnimatedStyle(() => ({ opacity: active.get() }));
  const offStyle = useAnimatedStyle(() => ({ opacity: 1 - active.get() }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(active.get(), [0, 1], [c.tabInactive, c.tabActive]),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => scale.set(withSpring(0.88, SPRING))}
      onPressOut={() => scale.set(withSpring(1, SPRING))}
      style={styles.item}
    >
      <Animated.View style={[styles.icon, iconStyle]}>
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.center, offStyle]}
        >
          {renderIcon(false, c.tabInactive)}
        </Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.center, onStyle]}
        >
          {renderIcon(true, c.tabActive)}
        </Animated.View>
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        maxFontSizeMultiplier={TIGHT_FONT_SCALE}
        style={[
          styles.label,
          { fontWeight: focused ? "600" : "500" },
          labelStyle,
        ]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function FloatingTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const { c, isDark } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const saved = useStore((s) => s.settings.tabBar);
  const tools = useStore((s) => s.settings.tools);
  const items = cleanBar(saved, tools).map((id) => navItem(id)!);
  const [width, setWidth] = useState(0);
  const slot = width > 0 ? (width - SIDE * 2) / items.length : 0;
  const current = state.routes[state.index]?.name;
  const activeIndex = items.findIndex(
    (i) => i.kind === "tab" && i.id === current,
  );
  const x = useSharedValue(0);
  const stretch = useSharedValue(1);
  const visible = useSharedValue(activeIndex >= 0 ? 1 : 0);
  useEffect(() => {
    if (!slot) return;
    visible.set(withTiming(activeIndex >= 0 ? 1 : 0, { duration: 180 }));
    if (activeIndex < 0) return;
    x.set(withSpring(activeIndex * slot, SPRING));
    stretch.set(
      withSequence(withTiming(1.12, { duration: 120 }), withSpring(1, SPRING)),
    );
  }, [activeIndex, slot, x, stretch, visible]);
  const pill = useAnimatedStyle(() => ({
    opacity: visible.get(),
    transform: [{ translateX: x.get() }, { scaleX: stretch.get() }],
  }));
  const edit = () => {
    tap();
    router.push("/navigation");
  };

  const bottom = tabBarBottom(insets.bottom);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom }]}
    >
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[
          styles.bar,
          {
            borderColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.9)",
            borderWidth: StyleSheet.hairlineWidth,
            shadowColor: "#000",
            shadowOpacity: isDark ? 0.4 : 0.1,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10,
          },
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: HEIGHT / 2, overflow: "hidden" },
          ]}
        >
          <BlurView
            intensity={40}
            tint={isDark ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar }]}
          />
        </View>
        {slot ? (
          <Animated.View
            style={[
              styles.pill,
              { width: slot - PILL_GAP * 2, backgroundColor: c.tabPill },
              pill,
            ]}
          />
        ) : null}
        <LayoutAnimationConfig skipEntering>
          {items.map((item) => {
            const route =
              item.kind === "tab"
                ? state.routes.find((r) => r.name === item.id)
                : undefined;
            const focused = !!route && route.name === current;
            return (
              <Animated.View
                key={item.id}
                entering={ZoomIn.springify().damping(14)}
                exiting={ZoomOut.duration(150)}
                style={{ flex: 1, height: "100%" }}
              >
                <TabItem
                  focused={focused}
                  label={t(item.label)}
                  renderIcon={(f, color) => (
                    <Ionicons
                      name={(f ? item.activeIcon : item.icon) as IconName}
                      size={24}
                      color={color}
                    />
                  )}
                  onPress={() => {
                    if (!route) {
                      tap();
                      router.push(item.href as Href);
                      return;
                    }
                    const event = emitter.emit({
                      type: "tabPress",
                      target: route.key,
                      canPreventDefault: true,
                    });
                    if (!focused && !event.defaultPrevented) {
                      tap();
                      navigateToTab(route.key);
                    }
                  }}
                  onLongPress={edit}
                />
              </Animated.View>
            );
          })}
        </LayoutAnimationConfig>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: BAR_MARGIN, right: BAR_MARGIN },
  bar: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SIDE,
  },
  pill: {
    position: "absolute",
    left: SIDE + PILL_GAP,
    top: INSET,
    bottom: INSET,
    borderRadius: (HEIGHT - INSET * 2) / 2,
  },
  item: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.xs },
  icon: { width: 26, height: 26 },
  center: { alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, lineHeight: 14 },
});
