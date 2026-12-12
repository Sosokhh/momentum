import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useRoute } from 'expo-router';
import { createContext, Fragment, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text, TextInput, TIGHT_FONT_SCALE, useLargeText } from '@/components/text';
import { CalendarPicker } from '@/components/date-time-picker';
import { TimePicker } from '@/components/time-picker';
import { FocusStrip } from '@/components/focus-strip';
import { ToolLockPanel } from '@/components/lock-gate';
import { PageBackground, usePageBackground } from '@/components/page-background';
import { AnimatedPressable, useCountUp, usePressScale } from '@/components/motion';

import { at, fromKey, timeOf, toKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { tabFadeHeight } from '@/lib/tab-metrics';
import { radius, space, typeScale, useTheme } from '@/lib/theme';
import { toolForPath, useToolHidden } from '@/lib/tool-lock';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function tap() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
}

export type TxtVariant = keyof typeof typeScale;

export function CountUp({ value, suffix = '', duration, ...rest }: { value: number; suffix?: string; duration?: number } & Omit<ComponentProps<typeof Txt>, 'children'>) {
  const shown = useCountUp(value, duration);
  return (
    <Txt {...rest} style={[{ fontVariant: ['tabular-nums'] }, rest.style]}>
      {Math.round(shown)}
      {suffix}
    </Txt>
  );
}

export function Txt({
  v = 'body',
  style,
  children,
  color,
  numberOfLines,
  center,
  onLayout,
  maxFontSizeMultiplier,
}: {
  v?: TxtVariant;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  color?: string;
  numberOfLines?: number;
  center?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
  maxFontSizeMultiplier?: number;
}) {
  const { c } = useTheme();
  const tone = v === 'caption' ? c.textDim : c.text;
  return (
    <Text numberOfLines={numberOfLines} onLayout={onLayout} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[typeScale[v], { color: color ?? tone }, center ? { textAlign: 'center' } : null, style]}>
      {children}
    </Text>
  );
}

const MIN_TITLE_SCALE = 0.42;
const TITLE_SIZE = 28;
const TITLE_LINE = 32;

const TWO_LINES_BELOW = 0.7;

function breakTitle(text: string): string | null {
  const comma = text.lastIndexOf(', ');
  if (comma > 0) return `${text.slice(0, comma + 1)}\n${text.slice(comma + 2)}`;
  const gap = text.lastIndexOf(' ');
  return gap > 0 ? `${text.slice(0, gap)}\n${text.slice(gap + 1)}` : null;
}

function fitScale(box: number, natural: number) {
  return natural > box ? Math.max(MIN_TITLE_SCALE, box / natural) : 1;
}

function titleFit(text: string, box: number, oneLine: number, twoLines: number) {
  const broken = breakTitle(text);
  if (oneLine <= box || box / oneLine >= TWO_LINES_BELOW || !broken) return { text, scale: fitScale(box, oneLine), lines: 1 };
  return { text: broken, scale: fitScale(box, twoLines), lines: 2 };
}

function MeasureText({ text, onWidth }: { text: string; onWidth: (width: number) => void }) {
  return (
    <View pointerEvents="none" style={styles.measure}>
      <Txt v="title" style={{ flexShrink: 0 }} onLayout={(e) => onWidth(e.nativeEvent.layout.width)}>
        {text}
      </Txt>
    </View>
  );
}

function FitTitle({ text }: { text: string }) {
  const [box, setBox] = useState(0);
  const [oneLine, setOneLine] = useState(0);
  const [twoLines, setTwoLines] = useState(0);
  const fit = titleFit(text, box, oneLine, twoLines);
  const ready = box > 0 && oneLine > 0;
  return (
    <View onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={{ overflow: 'hidden' }}>
      <Txt v="title" numberOfLines={fit.lines} style={{ fontSize: TITLE_SIZE * fit.scale, lineHeight: TITLE_LINE * fit.scale, opacity: ready ? 1 : 0 }}>
        {fit.text}
      </Txt>
      <MeasureText text={text} onWidth={setOneLine} />
      <MeasureText text={breakTitle(text) ?? text} onWidth={setTwoLines} />
    </View>
  );
}

export function useAutoGrow(multiline?: boolean) {
  const [height, setHeight] = useState(0);
  if (!multiline || Platform.OS !== 'web') return {};
  return {
    numberOfLines: 1,
    onContentSizeChange: (e: { nativeEvent: { contentSize: { height: number } } }) => setHeight(e.nativeEvent.contentSize.height),
    style: height > 0 ? { height } : undefined,
  };
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

export const InTabs = createContext(false);

const SCREEN_BOTTOM_PAD = 132;
const TAB_FADE_MS = 160;

function useTabFade(fadeHeight: number) {
  const contentHeight = useSharedValue(0);
  const viewHeight = useSharedValue(0);
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    const remaining = contentHeight.get() - viewHeight.get() - offset.get();
    const covered = remaining + SCREEN_BOTTOM_PAD - fadeHeight > 0;
    return { opacity: withTiming(covered ? 1 : 0, { duration: TAB_FADE_MS }) };
  });
  const onContentSizeChange = (_: number, height: number) => contentHeight.set(height);
  const onLayout = (e: LayoutChangeEvent) => viewHeight.set(e.nativeEvent.layout.height);
  return { offset, style, onContentSizeChange, onLayout };
}

export function Screen({
  title,
  titleIcon,
  fitTitle,
  subtitle,
  back,
  right,
  children,
  scroll = true,
  footer,
  contentStyle,
}: {
  title?: string;
  titleIcon?: ReactNode;
  fitTitle?: boolean;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { c, isDark } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const hasBg = usePageBackground() !== 'none';
  const keyboardOpen = useKeyboardOpen();
  const tool = toolForPath(`/${useRoute().name}`);
  const toolHidden = useToolHidden();
  const locked = !!tool && toolHidden(tool);
  if (locked) {
    right = undefined;
    footer = undefined;
  }
  const frost = hasBg ? (
    <>
      <BlurView intensity={30} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, opacity: 0.72 }]} />
    </>
  ) : null;
  const [headerHeight, setHeaderHeight] = useState(0);
  const inTabs = useContext(InTabs);
  const fadeHeight = tabFadeHeight(insets.bottom);
  const tabFade = useTabFade(fadeHeight);
  const fadeOffset = tabFade.offset;
  const hideable = useSharedValue(0);
  const hidden = useSharedValue(0);
  const lastY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const y = Math.max(0, e.contentOffset.y);
      fadeOffset.set(y);
      hidden.set(y <= 0 ? 0 : Math.min(Math.max(hidden.get() + y - lastY.get(), 0), hideable.get()));
      lastY.set(y);
    },
    onEndDrag: (e) => {
      const snapHidden = hidden.get() > hideable.get() / 2 && e.contentOffset.y > hideable.get();
      hidden.set(withTiming(snapHidden ? hideable.get() : 0, { duration: 200, easing: Easing.out(Easing.cubic) }));
    },
  });
  const headerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -hidden.get() }] }));
  const lockCover = (top: number) =>
    tool && locked ? (
      <Animated.View exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, styles.content, { top, backgroundColor: c.bg }]}>
        <PageBackground />
        <ToolLockPanel tool={tool} />
      </Animated.View>
    ) : null;
  const hideContent = { accessibilityElementsHidden: locked, importantForAccessibility: locked ? ('no-hide-descendants' as const) : ('auto' as const) };
  const header =
    title || back || right ? (
      <View style={[styles.header, { paddingTop: insets.top + space.xl }]}>
        <View style={styles.headerRow}>
          {back ? <IconButton icon="chevron-back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
          <View style={{ flex: 1, marginLeft: back ? space.xs : 0 }}>
            {title && fitTitle ? <FitTitle text={title} /> : null}
            {title && !fitTitle ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                {titleIcon}
                <Txt v={back ? 'h1' : 'title'} numberOfLines={2} style={{ flexShrink: 1 }}>
                  {title}
                </Txt>
              </View>
            ) : null}
            {subtitle ? <Txt v="dim">{subtitle}</Txt> : null}
          </View>
          {right ? <View style={styles.headerRight}>{right}</View> : null}
        </View>
      </View>
    ) : (
      <View style={{ height: insets.top }} />
    );
  if (!scroll) {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <PageBackground />
        {header}
        <FocusStrip />
        <View style={{ flex: 1 }}>
          <View style={[styles.content, { flex: 1 }, contentStyle]} {...hideContent}>
            {children}
          </View>
          {lockCover(0)}
        </View>
        {footer && !keyboardOpen ? (
          <View style={[styles.footer, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.md }]}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1 }}>
        <PageBackground />
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={Platform.OS !== 'web'}
          onContentSizeChange={tabFade.onContentSizeChange}
          onLayout={tabFade.onLayout}
          contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.md, paddingBottom: footer ? space.xl : SCREEN_BOTTOM_PAD }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          scrollEnabled={!locked}
          {...hideContent}
        >
          {children}
        </Animated.ScrollView>
        {inTabs && !footer ? (
          <Animated.View pointerEvents="none" style={[styles.tabFade, { height: fadeHeight }, tabFade.style]}>
            <FadeGradient side="end" vertical />
          </Animated.View>
        ) : null}
        {lockCover(headerHeight)}
        <Animated.View
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: hasBg ? 'transparent' : c.bg }, headerStyle]}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            setHeaderHeight(h);
            hideable.set(Math.max(0, h - insets.top));
          }}
        >
          {frost}
          {header}
          <FocusStrip />
        </Animated.View>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: hasBg ? 'transparent' : c.bg }}>{frost}</View>
      </View>
      {footer && !keyboardOpen ? (
        <View style={[styles.footer, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.md }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({
  children,
  style,
  onPress,
  tone,
  list,
  bg,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  tone?: 'accent' | 'warning' | 'info' | 'danger';
  list?: boolean;
  bg?: string;
}) {
  const { c } = useTheme();
  const press = usePressScale(0.98);
  const fill = bg ?? (tone === 'accent' ? c.accentSoft : tone === 'warning' ? c.warningSoft : tone === 'info' ? c.infoSoft : tone === 'danger' ? c.dangerSoft : c.surface);
  const cardStyle = [styles.card, { backgroundColor: fill }, list ? { paddingVertical: space.xs } : null, style];
  if (!onPress) return <View style={cardStyle}>{children}</View>;
  return (
    <AnimatedPressable onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={[cardStyle, press.style]}>
      {children}
    </AnimatedPressable>
  );
}

export function Glyph({ name, size, color }: { name: string; size: number; color: string }) {
  if (name.startsWith('mci:')) return <MaterialCommunityIcons name={name.slice(4) as ComponentProps<typeof MaterialCommunityIcons>['name']} size={size} color={color} />;
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

export function IconBadge({ icon, color, bg, size = 32 }: { icon: string; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={icon} size={Math.round(size * 0.55)} color={color} />
    </View>
  );
}

export function Section({
  title,
  action,
  children,
  style,
  icon,
  color,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  color?: string;
}) {
  const stacked = useLargeText() && !!title && !!action;
  const heading = (
    <>
      {icon && color ? <Ionicons name={icon} size={20} color={color} /> : null}
      {title ? (
        <Txt v="h2" style={{ flex: 1 }} maxFontSizeMultiplier={TIGHT_FONT_SCALE}>
          {title}
        </Txt>
      ) : (
        <View />
      )}
    </>
  );
  return (
    <View style={[{ marginTop: space.section }, style]}>
      {stacked ? (
        <View style={styles.stackedHead}>
          <View style={[styles.rowBetween, { gap: space.sm }]}>{heading}</View>
          <View style={{ alignSelf: 'flex-end' }}>{action}</View>
        </View>
      ) : title || action ? (
        <View style={[styles.rowBetween, { marginBottom: space.md, gap: space.sm }]}>
          {heading}
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  small,
  style,
  flex,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  flex?: boolean;
}) {
  const { c } = useTheme();
  const palette: Record<ButtonKind, { bg: string; fg: string }> = {
    primary: { bg: c.accent, fg: c.onAccent },
    secondary: { bg: c.surfaceAlt, fg: c.text },
    ghost: { bg: 'transparent', fg: c.accent },
    danger: { bg: c.dangerSoft, fg: c.danger },
    success: { bg: c.successSoft, fg: c.success },
  };
  const p = palette[kind];
  const press = usePressScale();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.button, small ? styles.buttonSmall : null, { backgroundColor: p.bg, opacity: disabled ? 0.45 : 1 }, flex ? { flex: 1 } : null, style, press.style]}
    >
      {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={p.fg} /> : null}
      <Text style={{ color: p.fg, fontWeight: '600', fontSize: small ? 13 : 16 }} numberOfLines={1}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 22,
  label,
  filled,
  disabled,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  label?: string;
  filled?: boolean;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const press = usePressScale(0.88);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.iconButton, filled ? { backgroundColor: c.surfaceAlt } : null, disabled ? { opacity: 0.3 } : null, press.style]}
    >
      <Ionicons name={icon} size={size} color={color ?? c.text} />
    </AnimatedPressable>
  );
}

export function Chip({ label, selected, onPress, icon, small }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; small?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={
        onPress
          ? () => {
              tap();
              onPress();
            }
          : undefined
      }
      style={[styles.chip, small ? styles.chipSmall : null, { backgroundColor: selected ? c.accent : c.surfaceAlt }]}
    >
      {icon ? <Ionicons name={icon} size={small ? 13 : 14} color={selected ? c.onAccent : c.textDim} /> : null}
      <Text style={{ color: selected ? c.onAccent : c.text, fontSize: small ? 12 : 13, fontWeight: selected ? '600' : '500' }}>{label}</Text>
    </Pressable>
  );
}

const EDGE_FADE_MS = 160;

const EDGE_STOPS = [
  { offset: 0, opacity: 1 },
  { offset: 0.5, opacity: 0.55 },
  { offset: 1, opacity: 0 },
];

function edgeStops(side: 'start' | 'end') {
  if (side === 'start') return EDGE_STOPS;
  return EDGE_STOPS.map((stop) => ({ offset: 1 - stop.offset, opacity: stop.opacity })).reverse();
}

export function FadeGradient({ side, vertical }: { side: 'start' | 'end'; vertical?: boolean }) {
  const { c } = useTheme();
  const id = useId();
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2={vertical ? '1' : '0'}>
          {edgeStops(side).map((stop) => (
            <Stop key={stop.offset} offset={stop.offset} stopColor={c.bg} stopOpacity={stop.opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function EdgeFade({ side }: { side: 'start' | 'end' }) {
  return (
    <Animated.View pointerEvents="none" entering={FadeIn.duration(EDGE_FADE_MS)} exiting={FadeOut.duration(EDGE_FADE_MS)} style={[styles.edgeFade, side === 'start' ? styles.edgeStart : styles.edgeEnd]}>
      <FadeGradient side={side} />
    </Animated.View>
  );
}

function useScrollEdges() {
  const size = useRef({ offset: 0, view: 0, content: 0 });
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);
  const update = () => {
    const { offset, view, content } = size.current;
    setAtStart(offset <= 1);
    setAtEnd(offset + view >= content - 1);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    size.current.offset = e.nativeEvent.contentOffset.x;
    update();
  };
  const onLayout = (e: LayoutChangeEvent) => {
    size.current.view = e.nativeEvent.layout.width;
    update();
  };
  const onContentSizeChange = (width: number) => {
    size.current.content = width;
    update();
  };
  return { atStart, atEnd, onScroll, onLayout, onContentSizeChange };
}

export function FadeScroll({ children, style, contentContainerStyle }: { children: ReactNode; style?: StyleProp<ViewStyle>; contentContainerStyle?: StyleProp<ViewStyle> }) {
  const { atStart, atEnd, onScroll, onLayout, onContentSizeChange } = useScrollEdges();
  return (
    <View style={style}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll} onLayout={onLayout} onContentSizeChange={onContentSizeChange} contentContainerStyle={contentContainerStyle}>
        {children}
      </ScrollView>
      {atStart ? null : <EdgeFade side="start" />}
      {atEnd ? null : <EdgeFade side="end" />}
    </View>
  );
}

export function ChipGroup<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip key={String(o.value)} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: c.surfaceAlt }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={[styles.segment, active ? { backgroundColor: c.surface } : null]}
          >
            <Text style={{ color: c.text, fontWeight: active ? '600' : '500', fontSize: 13 }} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FieldLabel({ text }: { text: string }) {
  return (
    <Txt v="fieldLabel" style={{ marginBottom: space.sm }}>
      {text}
    </Txt>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  multiline,
  keyboardType,
  style,
  onSubmitEditing,
  autoFocus,
}: {
  label?: string;
  value: string;
  autoFocus?: boolean;
  onChangeText: (t: string) => void;
  placeholder?: string;
  error?: string | null;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'number-pad' | 'url';
  style?: StyleProp<ViewStyle>;
  onSubmitEditing?: () => void;
}) {
  const { c } = useTheme();
  const grow = useAutoGrow(multiline);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const settled = useContext(SheetOpened);
  useEffect(() => {
    if (autoFocus && settled) input.current?.focus();
  }, [autoFocus, settled]);
  return (
    <View style={[{ marginBottom: space.lg }, style]}>
      {label ? <FieldLabel text={label} /> : null}
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textFaint}
        multiline={multiline}
        keyboardType={keyboardType}
        numberOfLines={grow.numberOfLines}
        onContentSizeChange={grow.onContentSizeChange}
        autoCapitalize={keyboardType === 'url' ? 'none' : 'sentences'}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={multiline ? 'default' : 'done'}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.surface, borderColor: error ? c.danger : c.border },
          multiline ? { textAlignVertical: 'top', paddingTop: 12, paddingBottom: 12 } : null,
          grow.style,
        ]}
      />
      {error ? <Txt v="caption" color={c.danger} style={{ marginTop: space.sm }}>{error}</Txt> : null}
    </View>
  );
}

export function parseNum(text: string): number | null {
  const t = text.replace(',', '.').trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

function StepperButton({ icon, disabled, onPress, label }: { icon: 'remove' | 'add'; disabled: boolean; onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 30, height: 30, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={18} color={c.accent} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0, max = 9999, step = 1, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.stepper, { backgroundColor: c.surface, borderColor: c.border }]}>
      <StepperButton icon="remove" label="−" disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text style={{ color: c.accent, fontSize: 16, fontWeight: '700', minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {value}
        {suffix ? ` ${suffix}` : ''}
      </Text>
      <StepperButton icon="add" label="+" disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

export function Toggle({ value, onChange, disabled, label }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  const { c } = useTheme();
  return (
    <Switch
      value={value}
      disabled={disabled}
      accessibilityLabel={label}
      onValueChange={(next) => {
        tap();
        onChange(next);
      }}
      {...(Platform.OS === 'ios' ? {} : { trackColor: { false: c.textFaint, true: c.accent }, thumbColor: c.surface, activeThumbColor: c.surface })}
    />
  );
}

export function SwitchRow({ label, value, onChange, hint, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <View style={[styles.rowBetween, { paddingVertical: space.md, gap: space.md }]}>
      <View style={{ flex: 1 }}>
        <Txt>{label}</Txt>
        {hint ? <Txt v="caption">{hint}</Txt> : null}
      </View>
      <Toggle value={value} onChange={onChange} disabled={disabled} label={label} />
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  icon,
  iconColor,
  iconBg,
  right,
  onPress,
  selected,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  iconBg?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  selected?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.7 : 1 }]}
    >
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: iconBg ?? c.surfaceAlt }]}>
          <Ionicons name={icon} size={18} color={iconColor ?? c.textDim} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={2}>{title}</Txt>
        {subtitle ? <Txt v="caption" numberOfLines={2}>{subtitle}</Txt> : null}
      </View>
      {right}
      {onPress && !right ? <Ionicons name="chevron-forward" size={18} color={c.textFaint} /> : null}
    </Pressable>
  );
}

export function Empty({ icon = 'leaf-outline', text, action }: { icon?: IconName; text: string; action?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
      <Ionicons name={icon} size={28} color={c.textFaint} />
      <Txt v="dim" center>
        {text}
      </Txt>
      {action}
    </View>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' }) {
  const { c } = useTheme();
  const map = {
    neutral: [c.surfaceAlt, c.textDim],
    accent: [c.accentSoft, c.accent],
    success: [c.successSoft, c.success],
    warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger],
    info: [c.infoSoft, c.info],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const SHEET_MIN_HEIGHT = 0.5;
const SHEET_MAX_HEIGHT = 0.9;

const SheetClosing = createContext(false);
const SheetOpened = createContext(true);

function hideSheet(setMounted: (mounted: boolean) => void, hidden: { current?: () => void }) {
  setMounted(false);
  hidden.current?.();
}

export function SheetPresence<T>({ item, children }: { item: T | null | undefined | false; children: (item: T) => ReactNode }) {
  const open = !!item;
  const [held, setHeld] = useState<T | null>(open ? (item as T) : null);
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession(session + 1);
  }
  if (open && item !== held) setHeld(item as T);
  const current = open ? (item as T) : held;
  if (current === null) return null;
  return (
    <SheetClosing.Provider value={!open}>
      <Fragment key={session}>{children(current)}</Fragment>
    </SheetClosing.Provider>
  );
}

export function Sheet({ visible: visibleProp, onClose, onHidden, title: titleProp, children, footer, fit }: { visible: boolean; onClose: () => void; onHidden?: () => void; title?: string; children: ReactNode; footer?: ReactNode; fit?: boolean }) {
  const { c } = useTheme();
  const { t } = useI18n();
  const closing = useContext(SheetClosing);
  const visible = visibleProp && !closing;
  const [title, setTitle] = useState(titleProp);
  if (visible && titleProp !== title) setTitle(titleProp);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [opened, setOpened] = useState(false);
  const shown = useSharedValue(0);
  if (visible && !mounted) setMounted(true);

  const hiddenRef = useRef(onHidden);
  useEffect(() => {
    hiddenRef.current = onHidden;
  }, [onHidden]);

  useEffect(() => {
    if (!mounted) return;
    shown.set(
      withTiming(visible ? 1 : 0, { duration: visible ? 280 : 220, easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic) }, (finished) => {
        if (finished && visible) scheduleOnRN(setOpened, true);
        if (finished && !visible) scheduleOnRN(hideSheet, setMounted, hiddenRef);
      })
    );
  }, [visible, mounted, shown]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - shown.get()) * height }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }, backdropStyle]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Animated.View
          style={[styles.sheet, { backgroundColor: c.bg, marginTop: insets.top, minHeight: fit ? undefined : height * SHEET_MIN_HEIGHT, maxHeight: height * SHEET_MAX_HEIGHT, paddingBottom: insets.bottom + space.md }, panelStyle]}
        >
          <View style={[styles.grabber, { backgroundColor: c.border }]} />
          {title ? (
            <View style={[styles.rowBetween, { marginBottom: space.md }]}>
              <Txt v="h2" style={{ flex: 1 }}>
                {title}
              </Txt>
              <IconButton icon="close" label={t('common.close')} onPress={onClose} filled size={18} />
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled">
            <SheetOpened.Provider value={opened}>{children}</SheetOpened.Provider>
          </ScrollView>
          {footer ? <View style={{ marginTop: space.xl }}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PickerSheet({ visible, onClose, mode, value, onChange, range }: { visible: boolean; onClose: () => void; mode: 'time' | 'date'; value: Date; onChange: (d: Date) => void; range?: PickerRange }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(value);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      fit
      title={mode === 'time' ? t('common.time') : undefined}
      footer={
        <Button
          label={t('common.done')}
          onPress={() => {
            onChange(draft);
            onClose();
          }}
        />
      }
    >
      {mode === 'date' ? (
        <CalendarPicker value={toKey(draft)} onChange={(key) => setDraft(fromKey(key))} min={range?.min ? toKey(range.min) : undefined} max={range?.max ? toKey(range.max) : undefined} />
      ) : (
        <TimePicker hour={draft.getHours()} minute={draft.getMinutes()} onChange={(h, m) => setDraft(at(toKey(draft), `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`))} />
      )}
    </Sheet>
  );
}

export type PickerRange = { min?: Date; max?: Date };

export function usePicker(mode: 'time' | 'date', current: Date, apply: (d: Date) => void, range?: PickerRange) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const show = () => {
    tap();
    setSession((n) => n + 1);
    setOpen(true);
  };
  const sheet = session > 0 ? <PickerSheet key={session} visible={open} onClose={() => setOpen(false)} mode={mode} value={current} onChange={apply} range={range} /> : null;
  return { show, sheet };
}

export function TimeField({ label, value, onChange, placeholder, clearable, style }: { label?: string; value: string; onChange: (v: string) => void; placeholder?: string; clearable?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { t } = useI18n();
  const current = value ? at(toKey(new Date()), value) : (() => { const d = new Date(); d.setMinutes(0, 0, 0); return d; })();
  const { show, sheet } = usePicker('time', current, (d) => onChange(timeOf(d)));
  return (
    <View style={[{ marginBottom: space.lg }, style]}>
      {label ? <FieldLabel text={label} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Pressable onPress={show} style={[styles.input, styles.pickerBox, { backgroundColor: c.surface, borderColor: c.border, flex: 1 }]}>
          <Ionicons name="time-outline" size={18} color={c.textDim} />
          <Text style={{ color: value ? c.text : c.textFaint, fontSize: 16, fontVariant: ['tabular-nums'] }}>{value || placeholder || '--:--'}</Text>
        </Pressable>
        {clearable && value ? <IconButton icon="close-circle" label={t('common.clear')} color={c.textFaint} onPress={() => onChange('')} /> : null}
      </View>
      {sheet}
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  placeholder,
  clearable,
  min,
  max,
  style,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  clearable?: boolean;
  min?: string;
  max?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const { t, fmtDate } = useI18n();
  const current = value ? fromKey(value) : new Date();
  const { show, sheet } = usePicker('date', current, (d) => onChange(clampKey(toKey(d), min, max)), dateRange(min, max));
  return (
    <View style={[{ marginBottom: space.lg }, style]}>
      {label ? <FieldLabel text={label} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Pressable onPress={show} style={[styles.input, styles.pickerBox, { backgroundColor: c.surface, borderColor: c.border, flex: 1 }]}>
          <Ionicons name="calendar-outline" size={18} color={c.textDim} />
          <Text style={{ color: value ? c.text : c.textFaint, fontSize: 16 }}>{value ? fmtDate(value) : placeholder || '—'}</Text>
        </Pressable>
        {clearable && value ? <IconButton icon="close-circle" label={t('common.clear')} color={c.textFaint} onPress={() => onChange('')} /> : null}
      </View>
      {sheet}
    </View>
  );
}

export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { d } = useI18n();
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: space.lg }}>
      {d.weekdays.map((label, i) => {
        const selected = value.includes(i);
        return (
          <Pressable
            key={label}
            accessibilityRole="checkbox"
            aria-checked={selected}
            onPress={() => {
              tap();
              onChange(selected ? value.filter((x) => x !== i) : [...value, i].sort());
            }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: space.md,
              borderBottomWidth: i === d.weekdays.length - 1 ? 0 : StyleSheet.hairlineWidth,
              borderColor: c.border,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
            <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? c.accent : c.textFaint} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function clampKey(key: string, min?: string, max?: string): string {
  if (min && key < min) return min;
  if (max && key > max) return max;
  return key;
}

export function dateRange(min?: string, max?: string): PickerRange | undefined {
  if (!min && !max) return undefined;
  return { min: min ? fromKey(min) : undefined, max: max ? fromKey(max) : undefined };
}

export function DayLockedNote() {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.sm }}>
      <Ionicons name="lock-closed" size={14} color={c.textFaint} />
      <Txt v="caption">{t('common.readOnly')}</Txt>
    </View>
  );
}

export function Banner({ text, action, onPress, tone = 'info', icon = 'information-circle-outline' }: { text: string; action?: string; onPress?: () => void; tone?: 'info' | 'warning' | 'accent'; icon?: IconName }) {
  const { c } = useTheme();
  const fg = tone === 'warning' ? c.warning : tone === 'accent' ? c.accent : c.info;
  return (
    <Card tone={tone} onPress={onPress} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={20} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt>{text}</Txt>
        {action ? <Txt style={{ fontWeight: '600' }} color={fg}>{action}</Txt> : null}
      </View>
    </Card>
  );
}

export function Row({ children, gap = space.sm, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: space.xs }} />;
}

export function Stat({ label, value, sub, style }: { label: string; value: string; sub?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1, gap: 2 }, style]}>
      <Txt v="caption">{label}</Txt>
      <Txt v="h2" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
      {sub ? <Txt v="caption">{sub}</Txt> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  stackedHead: { marginBottom: space.md, gap: space.xs },
  header: { paddingHorizontal: space.gutter, paddingBottom: space.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginLeft: space.sm },
  content: { paddingHorizontal: space.gutter, paddingTop: space.md },
  measure: { position: 'absolute', left: 0, top: 0, width: 4000, flexDirection: 'row', opacity: 0 },
  footer: { paddingHorizontal: space.gutter, paddingTop: space.md },
  card: { borderRadius: radius.lg, paddingHorizontal: space.gutter, paddingVertical: space.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.lg, minHeight: 36, borderRadius: radius.pill },
  chipSmall: { paddingHorizontal: space.md, minHeight: 30 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tabFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  edgeFade: { position: 'absolute', top: 0, bottom: 0, width: space.section },
  edgeStart: { left: 0 },
  edgeEnd: { right: 0 },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: space.xs },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: radius.sm, paddingHorizontal: space.sm },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, fontSize: 16 },
  pickerBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm, borderWidth: 1, alignSelf: 'flex-start', paddingHorizontal: 2 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 52 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.pill, alignSelf: 'flex-start' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, flexShrink: 1, paddingHorizontal: space.gutter, paddingTop: space.sm },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: space.md },
});
