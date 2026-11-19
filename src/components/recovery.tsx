import { router } from 'expo-router';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { FormColorRow, FormDateRow, FormGroup, FormIconRow, FormInput, FormRow } from '@/components/form';
import { SwipeToDelete } from '@/components/swipe-delete';
import { Button, Card, Chip, ChipGroup, Field, IconButton, parseNum, Row, Sheet, Txt } from '@/components/ui';
import { todayKey, toKey } from '@/lib/dates';
import { dict, useI18n } from '@/lib/i18n';
import { addCustomTrigger, deleteRecovery, KIND_SAVINGS, kindFromName, savingFields, type SavingField, INTENSITY_LEVELS, isBuiltInTrigger, logUrge, RECOVERY_ICONS, RECOVERY_PRESETS, splitDuration, startFrom, streakStart, URGE_TRIGGER_CHOICES } from '@/lib/recovery';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Dictionary } from '@/lib/i18n/ka';
import { fmtMoney } from '@/lib/finance';
import type { Currency, Recovery, RecoveryKind, RecoveryPerDay } from '@/lib/types';

export function triggerLabel(d: Dictionary, trigger: string): string {
  return isBuiltInTrigger(trigger) ? d.recovery.triggerNames[trigger] : trigger;
}

function numText(value: number | undefined): string {
  return value ? String(value) : '';
}

interface SavingInput {
  money: string;
  minutes: string;
  count: string;
  price: string;
  unit: string;
}

function positive(text: string): number | null {
  const n = parseNum(text);
  return n && n > 0 ? n : null;
}

function perDayFrom(input: SavingInput, fields: SavingField[], perPack = 1): RecoveryPerDay | undefined {
  const per: RecoveryPerDay = {};
  const money = fields.includes('money') ? positive(input.money) : null;
  const minutes = fields.includes('minutes') ? positive(input.minutes) : null;
  const count = fields.includes('count') ? positive(input.count) : null;
  const price = fields.includes('unitPrice') ? positive(input.price) : null;
  if (money) per.money = money;
  if (minutes) per.minutes = Math.round(minutes);
  if (count) {
    per.count = count;
    if (input.unit.trim()) per.unit = input.unit.trim();
    if (price) per.unitPrice = price / perPack;
  }
  return Object.keys(per).length ? per : undefined;
}

export function recoveryKind(item: Pick<Recovery, 'kind' | 'name'>): RecoveryKind | undefined {
  return item.kind ?? kindFromName(item.name, [dict('ka').recovery.presets, dict('en').recovery.presets]);
}

type Panel = 'saving' | 'reasons' | 'alternatives' | 'triggers' | null;

function countText(items: string[] | undefined): string {
  return items?.length ? String(items.length) : '';
}

function summarizeSaving(per: RecoveryPerDay | undefined, currency: Currency, fmtMin: (n: number) => string): string {
  if (!per) return '';
  const money = (per.money ?? 0) + (per.count ?? 0) * (per.unitPrice ?? 0);
  return [money ? fmtMoney(Math.round(money * 100), currency) : null, per.minutes ? fmtMin(per.minutes) : null, per.count ? [per.count, per.unit].filter(Boolean).join(' ') : null].filter(Boolean).join(' · ');
}

export function SavingsSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, d } = useI18n();
  const item = useStore((s) => s.recoveries[id]);
  const kind = item ? recoveryKind(item) : undefined;
  const fields = savingFields(kind);
  const perPack = kind ? (KIND_SAVINGS[kind].perPack ?? 1) : 1;
  const per = item?.perDay;
  const [input, setInput] = useState<SavingInput>({
    money: numText(per?.money),
    minutes: numText(per?.minutes),
    count: numText(per?.count),
    price: numText(per?.unitPrice ? Math.round(per.unitPrice * perPack * 100) / 100 : undefined),
    unit: per?.unit ?? '',
  });
  const set = (patch: Partial<SavingInput>) => setInput({ ...input, ...patch });
  const kindUnit = kind ? (d.recovery.kindUnits as Record<string, string>)[kind] : undefined;
  const countLabel = (kind && (d.recovery.countLabels as Record<string, string>)[kind]) || t('recovery.countPerDay');
  const priceLabel = kind ? (d.recovery.priceLabels as Record<string, string>)[kind] : undefined;
  const hint = kind === 'smoking' ? t('recovery.packHint') : kind ? t('recovery.kindSavingHint') : t('recovery.savingHint');

  const done = () => {
    const current = getState().recoveries[id];
    if (current) getState().put('recoveries', { ...current, kind, perDay: perDayFrom({ ...input, unit: kindUnit ?? input.unit }, fields, perPack) });
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title={t('recovery.saving')} footer={<Button label={t('common.done')} onPress={done} />}>
      <FormGroup style={{ marginTop: 0 }} footer={hint}>
        {fields.includes('count') ? <FormInput label={countLabel} value={input.count} onChangeText={(count) => set({ count })} placeholder="0" keyboardType="decimal-pad" /> : null}
        {fields.includes('unitPrice') && priceLabel ? <FormInput label={priceLabel} value={input.price} onChangeText={(price) => set({ price })} placeholder="0" keyboardType="decimal-pad" /> : null}
        {fields.includes('minutes') ? <FormInput label={t('recovery.minutesPerDay')} value={input.minutes} onChangeText={(minutes) => set({ minutes })} placeholder="0" keyboardType="number-pad" /> : null}
        {fields.includes('money') ? <FormInput label={t('recovery.moneyPerDay')} value={input.money} onChangeText={(money) => set({ money })} placeholder="0" keyboardType="decimal-pad" /> : null}
        {!kind && parseNum(input.count) ? <FormInput label={t('recovery.unit')} value={input.unit} onChangeText={(unit) => set({ unit })} placeholder={t('recovery.unitPlaceholder')} /> : null}
      </FormGroup>
    </Sheet>
  );
}

function ListPanel({ visible, title, items, onChange, placeholder, hint, onClose }: { visible: boolean; title: string; items: string[]; onChange: (items: string[]) => void; placeholder: string; hint: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={<Button label={t('common.done')} onPress={onClose} />}>
      <TextListEditor items={items} onChange={onChange} placeholder={placeholder} />
      <Txt v="caption" style={{ marginTop: space.sm, marginHorizontal: space.xs }}>
        {hint}
      </Txt>
    </Sheet>
  );
}

export function openSos(id: string) {
  router.push({ pathname: '/recovery/sos', params: { id } });
}

export function RecoverySheet({ item, onClose, onCreated }: { item: Recovery; onClose: () => void; onCreated?: (item: Recovery) => void }) {
  const { t, d, fmtMin } = useI18n();
  const stored = useStore((s) => s.recoveries[item.id]);
  const currency = useStore((s) => s.settings.displayCurrency);
  const [form, setForm] = useState<Recovery>(item);
  const [since, setSince] = useState(() => toKey(new Date(item.startedAt)));
  const [panel, setPanel] = useState<Panel>(null);
  const closePanel = () => setPanel(null);
  const set = (patch: Partial<Recovery>) => setForm({ ...form, ...patch });
  const savingSummary = summarizeSaving(stored?.perDay, currency, fmtMin);

  const save = () => {
    if (!form.name.trim()) return;
    const startedAt = since === toKey(new Date(form.startedAt)) ? form.startedAt : startFrom(since);
    const saved = { ...form, name: form.name.trim(), startedAt, perDay: getState().recoveries[form.id]?.perDay };
    getState().put('recoveries', saved);
    onClose();
    if (!stored) onCreated?.(saved);
  };

  const remove = () => {
    const run = () => {
      deleteRecovery(form.id);
      onClose();
      router.replace('/recovery');
    };
    const body = t('recovery.deleteBody', { name: form.name });
    if (Platform.OS === 'web') return run();
    Alert.alert(t('recovery.deleteTitle'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={stored ? t('recovery.editTitle') : t('recovery.newTitle')}
      footer={
        <Row>
          {stored ? <Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={remove} /> : null}
          <Button flex label={t('common.save')} onPress={save} disabled={!form.name.trim()} />
        </Row>
      }
    >
      {!stored ? (
        <View style={{ gap: space.sm, marginBottom: space.lg }}>
          <Txt v="label">{t('recovery.quickStart')}</Txt>
          <ChipGroup<string>
            value=""
            onChange={(key) => {
              const p = RECOVERY_PRESETS.find((x) => x.key === key);
              if (!p) return;
              set({
                kind: p.key,
                name: d.recovery.presets[p.key],
                icon: p.icon,
                color: p.color,
                alternatives: form.alternatives.length ? form.alternatives : [...d.recovery.presetTips[p.key]],
                customTriggers: form.customTriggers?.length ? form.customTriggers : [...d.recovery.presetTriggers[p.key]],
              });
            }}
            options={RECOVERY_PRESETS.map((p) => ({ value: p.key, label: d.recovery.presets[p.key] }))}
          />
        </View>
      ) : null}
      <FormGroup style={{ marginTop: 0 }} footer={t('recovery.freeSinceHint')}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('recovery.namePlaceholder')} />
        {stored ? <FormIconRow label={t('recovery.icon')} icons={RECOVERY_ICONS} value={form.icon} color={form.color} onChange={(icon) => set({ icon })} /> : null}
        {stored ? <FormColorRow label={t('recovery.color')} value={form.color} onChange={(color) => set({ color })} /> : null}
        <FormDateRow label={t('recovery.freeSince')} value={since} onChange={setSince} max={todayKey()} />
      </FormGroup>
      {stored ? (
        <FormGroup>
          <FormRow label={t('recovery.saving')} value={savingSummary} placeholder="—" onPress={() => setPanel('saving')} />
          <FormRow label={t('recovery.reasons')} value={countText(form.reasons)} placeholder="—" onPress={() => setPanel('reasons')} />
          <FormRow label={t('recovery.alternatives')} value={countText(form.alternatives)} placeholder="—" onPress={() => setPanel('alternatives')} />
          <FormRow label={t('recovery.customTriggers')} value={countText(form.customTriggers)} placeholder="—" onPress={() => setPanel('triggers')} />
        </FormGroup>
      ) : null}
      {panel === 'saving' ? <SavingsSheet id={item.id} onClose={closePanel} /> : null}
      <ListPanel visible={panel === 'reasons'} title={t('recovery.reasons')} items={form.reasons} onChange={(reasons) => set({ reasons })} placeholder={t('recovery.reasonPlaceholder')} hint={t('recovery.reasonsHint')} onClose={closePanel} />
      <ListPanel visible={panel === 'alternatives'} title={t('recovery.alternatives')} items={form.alternatives} onChange={(alternatives) => set({ alternatives })} placeholder={t('recovery.alternativePlaceholder')} hint={t('recovery.alternativesHint')} onClose={closePanel} />
      <ListPanel visible={panel === 'triggers'} title={t('recovery.customTriggers')} items={form.customTriggers ?? []} onChange={(customTriggers) => set({ customTriggers })} placeholder={t('recovery.customTriggerPlaceholder')} hint={t('recovery.customTriggersHint')} onClose={closePanel} />
    </Sheet>
  );
}

export function UrgeSheet({ item, relapse, onClose, onSaved }: { item: Recovery; relapse: boolean; onClose: () => void; onSaved?: () => void }) {
  const { t, d } = useI18n();
  const logs = useStore((s) => s.urgeLogs);
  const custom = useStore((s) => s.recoveries[item.id]?.customTriggers ?? []);
  const [intensity, setIntensity] = useState(INTENSITY_LEVELS[1].value);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const freeDays = splitDuration(openedAt - streakStart(item, Object.values(logs).filter((l) => l.recoveryId === item.id))).days;
  const toggle = (tr: string) => setTriggers((list) => (list.includes(tr) ? list.filter((x) => x !== tr) : [...list, tr]));
  const addTrigger = () => {
    const stored = getState().recoveries[item.id] ?? item;
    const name = addCustomTrigger(stored, draft);
    if (name && !triggers.includes(name)) setTriggers([...triggers, name]);
    setDraft('');
  };

  const save = () => {
    logUrge(item, { relapse, intensity, triggers, note });
    onClose();
    onSaved?.();
  };

  return (
    <Sheet visible onClose={onClose} title={relapse ? t('recovery.slipTitle') : t('recovery.urgeTitle')} footer={<Button label={t('common.save')} onPress={save} />}>
      {relapse ? (
        <Card tone="info" style={{ marginBottom: space.lg }}>
          <Txt>{t('recovery.slipComfort', { days: freeDays })}</Txt>
        </Card>
      ) : null}
      <View style={{ gap: space.sm, marginBottom: space.lg }}>
        <Txt v="label">{t('recovery.intensity')}</Txt>
        <ChipGroup<number> value={intensity} onChange={setIntensity} options={INTENSITY_LEVELS.map(({ level, value }) => ({ value, label: d.recovery.levels[level] }))} />
      </View>
      <View style={{ gap: space.sm, marginBottom: space.lg }}>
        <Txt v="label">{t('recovery.whatTriggered')}</Txt>
        <Row wrap>
          {[...custom, ...URGE_TRIGGER_CHOICES].map((tr) => (
            <Chip key={tr} label={triggerLabel(d, tr)} selected={triggers.includes(tr)} onPress={() => toggle(tr)} />
          ))}
        </Row>
        <Row>
          <Field value={draft} onChangeText={setDraft} placeholder={t('recovery.customTriggerPlaceholder')} onSubmitEditing={addTrigger} style={{ flex: 1, marginBottom: 0 }} />
          <IconButton icon="add" filled onPress={addTrigger} label={t('common.add')} />
        </Row>
      </View>
      {noteOpen ? (
        <Field label={t('recovery.note')} value={note} onChangeText={setNote} placeholder={t('recovery.notePlaceholder')} multiline style={{ marginBottom: 0 }} />
      ) : (
        <Button small kind="ghost" icon="add" label={t('recovery.addNote')} onPress={() => setNoteOpen(true)} />
      )}
    </Sheet>
  );
}

const VISIBLE_REASONS = 8;
const REASON_LINE = 24;

function rowOffsets(heights: number[], gap: number): number[] {
  const out = [0];
  for (const h of heights) out.push(out[out.length - 1] + h + gap);
  return out;
}

export function ReasonsList({ reasons, color }: { reasons: string[]; color: string }) {
  const { c } = useTheme();
  const gap = space.md;
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [edge, setEdge] = useState({ top: true, bottom: false });
  const rowKey = (i: number) => `${i}-${reasons[i]}`;
  const sized = reasons.map((_, i) => heights[rowKey(i)] || REASON_LINE + 4);
  const offsets = rowOffsets(sized, gap);
  const scrollable = reasons.length > VISIBLE_REASONS;
  const maxHeight = scrollable ? offsets[VISIBLE_REASONS] - gap : undefined;
  const measure = (key: string, h: number) => setHeights((prev) => (prev[key] === h ? prev : { ...prev, [key]: h }));
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    const next = { top: contentOffset.y <= 1, bottom: contentOffset.y + layoutMeasurement.height >= contentSize.height - 1 };
    if (next.top !== edge.top || next.bottom !== edge.bottom) setEdge(next);
  };
  const shade = (side: 'top' | 'bottom') => ({
    position: 'absolute' as const,
    left: 0,
    right: 0,
    [side]: 0,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: c.border,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: side === 'top' ? 3 : -3 },
    elevation: 3,
  });
  return (
    <View>
      <ScrollView
        nestedScrollEnabled
        scrollEnabled={scrollable}
        style={{ maxHeight }}
        contentContainerStyle={{ gap }}
        snapToOffsets={scrollable ? offsets.slice(0, reasons.length) : undefined}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {reasons.map((reason, i) => (
          <Animated.View key={rowKey(i)} entering={FadeInDown.duration(280)} layout={LinearTransition.springify().damping(18)} onLayout={(e) => measure(rowKey(i), Math.round(e.nativeEvent.layout.height))}>
            <Row gap={space.md} style={{ alignItems: 'stretch' }}>
              <View style={{ width: 2, borderRadius: 1, backgroundColor: color }} />
              <Txt style={{ flex: 1, fontSize: 16, lineHeight: REASON_LINE, paddingVertical: 2 }}>{reason}</Txt>
            </Row>
          </Animated.View>
        ))}
      </ScrollView>
      {scrollable && !edge.top ? <View pointerEvents="none" style={shade('top')} /> : null}
      {scrollable && !edge.bottom ? <View pointerEvents="none" style={shade('bottom')} /> : null}
    </View>
  );
}

export function ReasonField({ item, onDone }: { item: Recovery; onDone: () => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');
  const add = () => {
    const text = draft.trim();
    if (text) getState().put('recoveries', { ...item, reasons: [...item.reasons, text] });
    setDraft('');
    onDone();
  };
  return (
    <Row>
      <Field value={draft} onChangeText={setDraft} placeholder={t('recovery.reasonPlaceholder')} onSubmitEditing={add} style={{ flex: 1, marginBottom: 0 }} />
      <IconButton icon="checkmark" filled onPress={add} label={t('common.add')} />
    </Row>
  );
}

export function TextListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (items: string[]) => void; placeholder: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [draft, setDraft] = useState('');
  const add = () => {
    const text = draft.trim();
    if (!text) return;
    onChange([...items, text]);
    setDraft('');
  };

  return (
    <View style={{ gap: space.sm }}>
      {items.length > 0 ? (
        <Card list>
          {items.map((text, i) => (
            <SwipeToDelete key={`${i}-${text}`} name={text} onDelete={() => onChange(items.filter((_, j) => j !== i))}>
              <View style={{ paddingVertical: space.md, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderColor: c.border }}>
                <Txt>{text}</Txt>
              </View>
            </SwipeToDelete>
          ))}
        </Card>
      ) : null}
      <Row>
        <Field value={draft} onChangeText={setDraft} placeholder={placeholder} onSubmitEditing={add} style={{ flex: 1, marginBottom: 0 }} />
        <IconButton icon="add" filled onPress={add} label={t('common.add')} />
      </Row>
    </View>
  );
}
