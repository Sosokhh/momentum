import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useRoute } from 'expo-router';
import { createContext, Fragment, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CalendarPicker } from '@/components/date-time-picker';
import { TimePicker } from '@/components/time-picker';
import { FocusStrip } from '@/components/focus-strip';
import { ToolLockPanel } from '@/components/lock-gate';
import { PageBackground, usePageBackground } from '@/components/page-background';
import { AnimatedPressable, useCountUp, usePressScale } from '@/components/motion';

import { at, fromKey, timeOf, toKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { radius, space, useTheme } from '@/lib/theme';
import { toolForPath, useToolHidden } from '@/lib/tool-lock';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function tap() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
}

type TxtVariant = 'title' | 'h1' | 'h2' | 'h3' | 'body' | 'dim' | 'caption' | 'label' | 'number';

export function CountUp({ value, suffix = '', ...rest }: { value: number; suffix?: string } & Omit<ComponentProps<typeof Txt>, 'children'>) {
  const shown = useCountUp(value);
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
}: {
  v?: TxtVariant;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  color?: string;
  numberOfLines?: number;
  center?: boolean;
}) {
  const { c } = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    title: { fontSize: 28, fontWeight: '700', color: c.text, letterSpacing: -0.6, lineHeight: 32 },
    h1: { fontSize: 28, fontWeight: '700', color: c.text, letterSpacing: -0.6, lineHeight: 32 },
    h2: { fontSize: 20, fontWeight: '600', color: c.text, letterSpacing: -0.2, lineHeight: 26 },
    h3: { fontSize: 16, fontWeight: '600', color: c.text, lineHeight: 22 },
    body: { fontSize: 16, color: c.text, lineHeight: 23 },
    dim: { fontSize: 16, color: c.text, lineHeight: 23 },
    caption: { fontSize: 13, color: c.textDim, lineHeight: 18 },
    label: { fontSize: 13, fontWeight: '600', color: c.text, lineHeight: 18 },
    number: { fontSize: 44, fontWeight: '700', color: c.text, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  };
  return (
    <Text numberOfLines={numberOfLines} style={[base[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}>
      {children}
    </Text>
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

export function Screen({
  title,
  subtitle,
  back,
  right,
  children,
  scroll = true,
  footer,
  contentStyle,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { c, isDark } = useTheme();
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
  const hideable = useSharedValue(0);
  const hidden = useSharedValue(0);
  const lastY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const y = Math.max(0, e.contentOffset.y);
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
          {back ? <IconButton icon="chevron-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
          <View style={{ flex: 1, marginLeft: back ? space.xs : 0 }}>
            {title ? (
              <Txt v={back ? 'h1' : 'title'} numberOfLines={2}>
                {title}
              </Txt>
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
          contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.md, paddingBottom: footer ? space.xl : 132 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          scrollEnabled={!locked}
          {...hideContent}
        >
          {children}
        </Animated.ScrollView>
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
  return (
    <View style={[{ marginTop: space.section }, style]}>
      {title || action ? (
        <View style={[styles.rowBetween, { marginBottom: space.md, gap: space.sm }]}>
          {icon && color ? <Ionicons name={icon} size={20} color={color} /> : null}
          {title ? <Txt v="h2" style={{ flex: 1 }}>{title}</Txt> : <View />}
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

export function IconButton({ icon, onPress, color, size = 22, label, filled }: { icon: IconName; onPress: () => void; color?: string; size?: number; label?: string; filled?: boolean }) {
  const { c } = useTheme();
  const press = usePressScale(0.88);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.iconButton, filled ? { backgroundColor: c.surfaceAlt } : null, press.style]}
    >
      <Ionicons name={icon} size={size} color={color ?? c.text} />
    </AnimatedPressable>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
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
      style={[styles.chip, { backgroundColor: selected ? c.accent : c.surfaceAlt }]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? c.onAccent : c.textDim} /> : null}
      <Text style={{ color: selected ? c.onAccent : c.text, fontSize: 13, fontWeight: selected ? '600' : '500' }}>{label}</Text>
    </Pressable>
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
}: {
  label?: string;
  value: string;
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
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      {label ? <Txt v="dim" style={{ marginBottom: 6, fontSize: 13 }}>{label}</Txt> : null}
      <TextInput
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
      {error ? <Txt v="caption" color={c.danger} style={{ marginTop: 4 }}>{error}</Txt> : null}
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

const TOGGLE_TRAVEL = 18;

export function Toggle({ value, onChange, disabled, label }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  const { c } = useTheme();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(value ? 1 : 0, { duration: 160, easing: Easing.out(Easing.cubic) }));
  }, [value, on]);
  const fill = useAnimatedStyle(() => ({ opacity: on.get() * 0.35 }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: on.get() * TOGGLE_TRAVEL }] }));
  const thumbFill = useAnimatedStyle(() => ({ opacity: on.get() }));
  return (
    <Pressable
      accessibilityRole="switch"
      aria-checked={value}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={{ width: 42, height: 24, justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      <View style={{ height: 18, borderRadius: 9, overflow: 'hidden', backgroundColor: c.textFaint }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.surface }, thumbFill]} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.accent }, fill]} />
      </View>
      <Animated.View style={[styles.toggleThumb, thumb]}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 12, backgroundColor: c.accent }, thumbFill]} />
      </Animated.View>
    </Pressable>
  );
}

export function SwitchRow({ label, value, onChange, hint, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <View style={[styles.rowBetween, { paddingVertical: space.sm, gap: space.md }]}>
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
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  iconBg?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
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
  const closing = useContext(SheetClosing);
  const visible = visibleProp && !closing;
  const [title, setTitle] = useState(titleProp);
  if (visible && titleProp !== title) setTitle(titleProp);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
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
              <IconButton icon="close" onPress={onClose} filled size={18} />
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ marginTop: space.md }}>{footer}</View> : null}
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

export function TimeField({ label, value, onChange, placeholder, clearable }: { label?: string; value: string; onChange: (v: string) => void; placeholder?: string; clearable?: boolean }) {
  const { c } = useTheme();
  const current = value ? at(toKey(new Date()), value) : (() => { const d = new Date(); d.setMinutes(0, 0, 0); return d; })();
  const { show, sheet } = usePicker('time', current, (d) => onChange(timeOf(d)));
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Txt v="dim" style={{ marginBottom: 6, fontSize: 13 }}>{label}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Pressable onPress={show} style={[styles.input, styles.pickerBox, { backgroundColor: c.surface, borderColor: c.border, flex: 1 }]}>
          <Ionicons name="time-outline" size={18} color={c.textDim} />
          <Text style={{ color: value ? c.text : c.textFaint, fontSize: 16, fontVariant: ['tabular-nums'] }}>{value || placeholder || '--:--'}</Text>
        </Pressable>
        {clearable && value ? <IconButton icon="close-circle" color={c.textFaint} onPress={() => onChange('')} /> : null}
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
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  clearable?: boolean;
  min?: string;
  max?: string;
}) {
  const { c } = useTheme();
  const { fmtDate } = useI18n();
  const current = value ? fromKey(value) : new Date();
  const { show, sheet } = usePicker('date', current, (d) => onChange(clampKey(toKey(d), min, max)), dateRange(min, max));
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Txt v="dim" style={{ marginBottom: 6, fontSize: 13 }}>{label}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Pressable onPress={show} style={[styles.input, styles.pickerBox, { backgroundColor: c.surface, borderColor: c.border, flex: 1 }]}>
          <Ionicons name="calendar-outline" size={18} color={c.textDim} />
          <Text style={{ color: value ? c.text : c.textFaint, fontSize: 16 }}>{value ? fmtDate(value) : placeholder || '—'}</Text>
        </Pressable>
        {clearable && value ? <IconButton icon="close-circle" color={c.textFaint} onPress={() => onChange('')} /> : null}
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
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.sm }}>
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

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt v="caption">{label}</Txt>
      <Txt v="h2" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
      {sub ? <Txt v="caption">{sub}</Txt> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingBottom: space.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginLeft: space.sm },
  content: { paddingHorizontal: space.gutter, paddingTop: space.md },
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 36, borderRadius: radius.pill },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: radius.sm, paddingHorizontal: 6 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, fontSize: 16 },
  pickerBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm, borderWidth: 1, alignSelf: 'flex-start', paddingHorizontal: 2 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 52 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  toggleThumb: { position: 'absolute', left: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FAFAFA', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, flexShrink: 1, paddingHorizontal: space.gutter, paddingTop: space.sm },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: space.md },
});
