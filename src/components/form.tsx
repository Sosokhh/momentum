import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, isValidElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type KeyboardTypeOptions, type TextStyle } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { clampKey, dateRange, Glyph, Sheet, Txt, type IconName, tap, Toggle, useAutoGrow, usePicker } from '@/components/ui';
import { at, fromKey, timeOf, toKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { LEARN_COLORS, topicColors } from '@/lib/learn';
import { radius, space, useTheme } from '@/lib/theme';
import type { LearnColor } from '@/lib/types';

const ROW_MIN = 50;
const WEB_NO_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as TextStyle;

export function FormGroup({ title, footer, children, style }: { title?: string; footer?: string; children: ReactNode; style?: object }) {
  const { c } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      {title ? (
        <Txt v="caption" style={{ marginLeft: space.xs, marginBottom: space.sm }}>
          {title}
        </Txt>
      ) : null}
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: space.lg }}>
        {rows.map((row, i) => (
          <View key={i} style={{ borderBottomWidth: i === rows.length - 1 ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }}>
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        <Txt v="caption" style={{ marginHorizontal: space.xs, marginTop: space.sm }}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

export function FormRow({
  label,
  value,
  placeholder,
  onPress,
  icon,
  color,
  chevron = true,
  right,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
  chevron?: boolean;
  right?: ReactNode;
}) {
  const { c } = useTheme();
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={20} color={color ?? c.textDim} /> : null}
      <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 16, color: color ?? c.text }}>
        {label}
      </Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 16, color: value ? c.textDim : c.textFaint }}>
        {value || placeholder || ''}
      </Text>
      {right ? <View>{right}</View> : null}
      {chevron && onPress ? <Ionicons name="chevron-forward" size={16} color={c.textFaint} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

export function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  error,
  onSubmit,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  error?: string | null;
}) {
  const { c } = useTheme();
  const grow = useAutoGrow(multiline);
  const input = (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder ?? (multiline ? '—' : undefined)}
      placeholderTextColor={c.textFaint}
      keyboardType={keyboardType}
      onSubmitEditing={onSubmit}
      returnKeyType={onSubmit ? 'done' : undefined}
      multiline={multiline}
      numberOfLines={grow.numberOfLines}
      onContentSizeChange={grow.onContentSizeChange}
      style={[{ flex: 1, fontSize: 16, color: c.text, textAlign: label && !multiline ? 'right' : 'left', paddingVertical: 0 }, grow.style, WEB_NO_OUTLINE]}
    />
  );
  return (
    <View style={{ paddingVertical: multiline ? space.md : 0, gap: multiline ? space.xs : 0 }}>
      {label && multiline ? (
        <Txt v="caption">{label}</Txt>
      ) : null}
      <View style={[styles.row, multiline ? { alignItems: 'flex-start', minHeight: 0 } : null]}>
        {label && !multiline ? <Text style={{ fontSize: 16, color: c.text }}>{label}</Text> : null}
        {input}
      </View>
      {error ? (
        <Txt v="caption" color={c.danger} style={{ marginBottom: space.sm }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

export function FormSwitch({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.row, hint ? { paddingVertical: space.md } : null]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
        {hint ? <Txt v="caption">{hint}</Txt> : null}
      </View>
      <Toggle value={value} onChange={onChange} label={label} />
    </View>
  );
}

function PickerValueRow({ label, value, placeholder, onPress, showChevron = true }: { label: string; value: string; placeholder: string; onPress: () => void; showChevron?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { flex: 1, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 16, color: c.text }}>
        {label}
      </Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 16, color: value ? c.textDim : c.textFaint, fontVariant: ['tabular-nums'] }}>
        {value || placeholder}
      </Text>
      {showChevron ? <Ionicons name="chevron-forward" size={16} color={c.textFaint} /> : null}
    </Pressable>
  );
}

export function FormTimeRow({ label, value, onChange, onRemove, onClear }: { label: string; value: string; onChange: (v: string) => void; onRemove?: () => void; onClear?: () => void }) {
  const { c } = useTheme();
  const current = value ? at(toKey(new Date()), value) : new Date();
  const { show, sheet } = usePicker('time', current, (d) => onChange(timeOf(d)));
  const clearable = !!onClear && !!value;
  return (
    <View style={styles.row}>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel="−" hitSlop={8} onPress={onRemove}>
          <Ionicons name="remove-circle" size={22} color={c.danger} />
        </Pressable>
      ) : null}
      <PickerValueRow label={label} value={value} placeholder="--:--" onPress={show} showChevron={!clearable} />
      {clearable ? (
        <Pressable accessibilityRole="button" accessibilityLabel="×" hitSlop={8} onPress={onClear}>
          <Ionicons name="close-circle" size={18} color={c.textFaint} />
        </Pressable>
      ) : null}
      {sheet}
    </View>
  );
}

export function FormDateRow({ label, value, onChange, placeholder, min, max }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; min?: string; max?: string }) {
  const { c } = useTheme();
  const { fmtDate } = useI18n();
  const { show, sheet } = usePicker('date', value ? fromKey(value) : new Date(), (d) => onChange(clampKey(toKey(d), min, max)), dateRange(min, max));
  const clearable = !!value && !!placeholder;
  return (
    <View style={styles.row}>
      <PickerValueRow label={label} value={value ? fmtDate(value) : ''} placeholder={placeholder || '—'} onPress={show} showChevron={!clearable} />
      {clearable ? (
        <Pressable accessibilityRole="button" accessibilityLabel="×" hitSlop={8} onPress={() => onChange('')}>
          <Ionicons name="close-circle" size={18} color={c.textFaint} />
        </Pressable>
      ) : null}
      {sheet}
    </View>
  );
}

export type PickerOption<T> = { value: T; label: string; icon?: IconName; leading?: ReactNode; hint?: string };

export function PickerSheet<T extends string | number>({
  visible,
  title,
  options,
  value,
  onChange,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  options: PickerOption<T>[];
  value: T;
  onChange: (v: T) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: space.lg }}>
        {options.map((o, i) => (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: o.value === value }}
            onPress={() => {
              tap();
              onChange(o.value);
              onClose();
            }}
            style={[styles.row, { borderBottomWidth: i === options.length - 1 ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }]}
          >
            {o.leading ?? (o.icon ? <Ionicons name={o.icon} size={20} color={c.textDim} /> : null)}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 16, color: c.text }}>{o.label}</Text>
              {o.hint ? <Txt v="caption">{o.hint}</Txt> : null}
            </View>
            {o.value === value ? <Ionicons name="checkmark" size={20} color={c.accent} /> : null}
          </Pressable>
        ))}
      </View>
      {children}
    </Sheet>
  );
}

export function FormPicker<T extends string | number>({ label, value, options, onChange, title, placeholder }: { placeholder?: string; label: string; value: T; options: PickerOption<T>[]; onChange: (v: T) => void; title?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <FormRow label={label} value={current?.label} placeholder={placeholder} onPress={() => setOpen(true)} />
      <PickerSheet visible={open} title={title ?? label} options={options} value={value} onChange={onChange} onClose={() => setOpen(false)} />
    </>
  );
}

export function FormMore({ label, summary, children }: { label: string; summary?: string; children: ReactNode }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <FormGroup>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.row}>
        <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
        <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 14, color: c.textFaint }}>
          {open ? '' : summary}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={c.textFaint} />
      </Pressable>
      {open ? Children.toArray(children) : null}
    </FormGroup>
  );
}

export type IconTint = (icon: string) => { color: string; bg: string };

export type IconGroup = { title: string; icons: readonly string[] };

export function IconPicker({
  icons,
  groups,
  value,
  color,
  tintFor,
  onChange,
}: {
  icons: readonly string[];
  groups?: IconGroup[];
  value: string;
  color: LearnColor;
  tintFor?: IconTint;
  onChange: (icon: string) => void;
}) {
  const { c } = useTheme();
  const { fg, soft } = topicColors(c, color);
  const grid = (list: readonly string[]) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {list.map((icon) => {
        const on = icon === value;
        const tint = tintFor?.(icon);
        const iconColor = tint ? tint.color : on ? fg : c.textDim;
        return (
          <Pressable
            key={icon}
            accessibilityRole="button"
            accessibilityLabel={icon}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(icon)}
            style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tint ? tint.bg : on ? soft : c.surface, borderWidth: 2, borderColor: on ? (tint ? tint.color : fg) : 'transparent' }}
          >
            <Glyph name={icon} size={20} color={iconColor} />
          </Pressable>
        );
      })}
    </View>
  );
  if (!groups) return <View style={{ marginBottom: space.lg }}>{grid(icons)}</View>;
  return (
    <View style={{ gap: space.lg, marginBottom: space.lg }}>
      {groups.map((group) => (
        <View key={group.title} style={{ gap: space.sm }}>
          <Txt v="caption">{group.title}</Txt>
          {grid(group.icons)}
        </View>
      ))}
    </View>
  );
}

export function ColorPicker({ value, onChange }: { value: LearnColor; onChange: (color: LearnColor) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.lg }}>
      {LEARN_COLORS.map((color) => {
        const on = color === value;
        return (
          <Pressable
            key={color}
            accessibilityRole="button"
            accessibilityLabel={color}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(color)}
            style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: c[color], borderWidth: 3, borderColor: on ? c.text : 'transparent' }}
          >
            {on ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function FormIconRow({ label, icons, groups, value, color, tintFor, onChange }: { label: string; icons: readonly string[]; groups?: IconGroup[]; value: string; color: LearnColor; tintFor?: IconTint; onChange: (icon: string) => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const { fg } = topicColors(c, color);
  return (
    <>
      <FormRow label={label} onPress={() => setOpen(true)} right={<Glyph name={value} size={22} color={tintFor ? tintFor(value).color : fg} />} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <IconPicker
          icons={icons}
          value={value}
          color={color}
          tintFor={tintFor}
          groups={groups}
          onChange={(icon) => {
            onChange(icon);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

export function FormColorRow({ label, value, onChange }: { label: string; value: LearnColor; onChange: (color: LearnColor) => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <FormRow label={label} onPress={() => setOpen(true)} right={<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c[value] }} />} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <ColorPicker
          value={value}
          onChange={(color) => {
            onChange(color);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: ROW_MIN },
});
