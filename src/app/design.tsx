import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdherenceCard } from '@/components/adherence';
import { MiniBar, ProgressRing } from '@/components/charts';
import { DayStrip, type DayStatus } from '@/components/day-strip';
import {
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  DateField,
  Empty,
  FadeScroll,
  Field,
  IconBadge,
  IconButton,
  ListRow,
  Row,
  Screen,
  Section,
  Segmented,
  Sheet,
  Stat,
  Stepper,
  SwitchRow,
  TimeField,
  Txt,
  WeekdayPicker,
  type TxtVariant,
} from '@/components/ui';
import { addDays, diffDays, todayKey, toKey } from '@/lib/dates';
import { useI18n, type TKey } from '@/lib/i18n';
import { radius, space, typeScale, useTheme } from '@/lib/theme';

type SpaceToken = keyof typeof space;

const SPACING_RULES: { key: TKey; token?: SpaceToken; value?: number }[] = [
  { key: 'design.rule.card', token: 'gutter' },
  { key: 'design.rule.row', token: 'md' },
  { key: 'design.rule.section', token: 'section' },
  { key: 'design.rule.heading', token: 'md' },
  { key: 'design.rule.subtitle', value: 2 },
  { key: 'design.rule.label', token: 'sm' },
  { key: 'design.rule.field', token: 'lg' },
  { key: 'design.rule.group', token: 'xl' },
  { key: 'design.rule.footer', token: 'xl' },
  { key: 'design.rule.iconSmall', token: 'xs' },
  { key: 'design.rule.iconButton', token: 'sm' },
  { key: 'design.rule.chip', token: 'lg' },
  { key: 'design.rule.chipSmall', token: 'md' },
];

const BUTTON_KINDS = ['primary', 'secondary', 'ghost', 'danger', 'success'] as const;
const BADGE_TONES = ['neutral', 'accent', 'success', 'warning', 'danger', 'info'] as const;
const BANNER_TONES = ['info', 'warning', 'accent'] as const;
const CARD_TONES = ['accent', 'warning', 'info', 'danger'] as const;
const CHIP_OPTIONS = ['tonight', 'tomorrow', 'custom'] as const;
const RING_VALUES = [0.25, 0.6, 1] as const;
const BAR_VALUES = [0.3, 0.7] as const;
const SCROLL_CHIPS = ['tonight', 'tomorrow', 'custom', 'tonight', 'tomorrow', 'custom'] as const;
const BADGE_ICONS = [
  { icon: 'medkit-outline', tone: 'info' },
  { icon: 'barbell-outline', tone: 'accent' },
  { icon: 'leaf-outline', tone: 'success' },
  { icon: 'flame-outline', tone: 'warning' },
  { icon: 'heart-outline', tone: 'danger' },
] as const;
const DEMO_PATTERN: DayStatus[] = [
  { tone: 'done', progress: 1 },
  { tone: 'partial', progress: 0.5 },
  { tone: 'missed', progress: 0 },
  { tone: 'partial', progress: 0.8 },
  { tone: 'empty', progress: 0 },
];

function noop() {}

function typeSpec(variant: TxtVariant): string {
  const style = typeScale[variant];
  const line = 'lineHeight' in style ? ` / ${style.lineHeight}` : '';
  const weight = 'fontWeight' in style ? ` · ${style.fontWeight}` : '';
  return `${style.fontSize}${line}${weight}`;
}

function demoStatus(day: string): DayStatus {
  const index = Math.abs(diffDays(todayKey(), day)) % DEMO_PATTERN.length;
  return DEMO_PATTERN[index];
}

function ruleLabel({ token, value }: { token?: SpaceToken; value?: number }): string {
  return token ? `${space[token]} · ${token}` : String(value);
}

function Swatch({ name, value }: { name: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.swatch}>
      <View style={[styles.swatchColor, { backgroundColor: value, borderColor: c.border }]} />
      <Txt v="label" numberOfLines={1}>
        {name}
      </Txt>
      <Txt v="caption" numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}

function ColorsSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <Section title={t('design.colors')}>
      <View style={styles.grid}>
        {Object.entries(c).map(([name, value]) => (
          <Swatch key={name} name={name} value={value} />
        ))}
      </View>
    </Section>
  );
}

function TypeSection() {
  const { t } = useI18n();
  const variants = Object.keys(typeScale) as TxtVariant[];
  return (
    <Section title={t('design.type')}>
      <Card>
        {variants.map((variant) => (
          <View key={variant} style={styles.typeRow}>
            <Txt v="caption">{`${variant} · ${typeSpec(variant)}`}</Txt>
            <Txt v={variant}>{variant === 'number' ? '1 248' : t('design.typeSample')}</Txt>
          </View>
        ))}
      </Card>
    </Section>
  );
}

function SpacingScale() {
  const { c } = useTheme();
  const tokens = (Object.entries(space) as [SpaceToken, number][]).sort((a, b) => a[1] - b[1]);
  return (
    <Card>
      {tokens.map(([name, value]) => (
        <Row key={name} gap={space.md} style={styles.scaleRow}>
          <Txt v="label" style={styles.scaleName}>
            {name}
          </Txt>
          <Txt v="caption" style={styles.scaleValue}>
            {value}
          </Txt>
          <View style={{ width: value * 3, height: space.md, borderRadius: radius.sm / 2, backgroundColor: c.accent }} />
        </Row>
      ))}
    </Card>
  );
}

function SpacingRules() {
  const { t } = useI18n();
  return (
    <Card list>
      {SPACING_RULES.map((rule) => (
        <ListRow key={rule.key} title={t(rule.key)} right={<Badge label={ruleLabel(rule)} />} />
      ))}
    </Card>
  );
}

function SpacingSection() {
  const { t } = useI18n();
  return (
    <>
      <Section title={t('design.spacing')}>
        <SpacingScale />
      </Section>
      <Section title={t('design.rules')}>
        <SpacingRules />
      </Section>
    </>
  );
}

function RadiusSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <Section title={t('design.radius')}>
      <Row gap={space.md} wrap>
        {Object.entries(radius).map(([name, value]) => (
          <View key={name} style={styles.radiusItem}>
            <View style={[styles.radiusBox, { borderRadius: value, backgroundColor: c.accentSoft, borderColor: c.accent }]} />
            <Txt v="caption">{`${name} · ${value}`}</Txt>
          </View>
        ))}
      </Row>
    </Section>
  );
}

function ButtonsSection() {
  const { t } = useI18n();
  return (
    <Section title={t('design.buttons')}>
      <View style={styles.stack}>
        {BUTTON_KINDS.map((kind) => (
          <Button key={kind} kind={kind} label={kind} icon="add" onPress={noop} />
        ))}
        <Button label="disabled" disabled onPress={noop} />
        <Row wrap>
          {BUTTON_KINDS.map((kind) => (
            <Button key={kind} small kind={kind} label={kind} onPress={noop} />
          ))}
        </Row>
        <Row>
          <IconButton icon="create-outline" onPress={noop} label="edit" />
          <IconButton icon="add" filled onPress={noop} label="add" />
        </Row>
      </View>
    </Section>
  );
}

function ChipsSection() {
  const { t, d } = useI18n();
  const [chip, setChip] = useState<(typeof CHIP_OPTIONS)[number]>('tonight');
  const [segment, setSegment] = useState('a');
  const [days, setDays] = useState([1, 3, 5]);
  const icons = { tonight: 'moon-outline', tomorrow: 'sunny-outline', custom: 'calendar-outline' } as const;
  const labels = { tonight: d.reminders.whenOptions.tonight, tomorrow: d.reminders.whenOptions.tomorrowMorning, custom: d.reminders.whenOptions.custom };
  return (
    <Section title={t('design.chips')}>
      <View style={styles.stack}>
        <Row wrap>
          {CHIP_OPTIONS.map((option) => (
            <Chip key={option} label={labels[option]} selected={chip === option} onPress={() => setChip(option)} />
          ))}
        </Row>
        <Row wrap>
          {CHIP_OPTIONS.map((option) => (
            <Chip key={option} small icon={icons[option]} label={labels[option]} selected={chip === option} onPress={() => setChip(option)} />
          ))}
        </Row>
        <Segmented
          options={[
            { value: 'a', label: 'GEL' },
            { value: 'b', label: 'USD' },
            { value: 'c', label: 'EUR' },
          ]}
          value={segment}
          onChange={setSegment}
        />
        <WeekdayPicker value={days} onChange={setDays} />
      </View>
    </Section>
  );
}

function StatusSection() {
  const { t } = useI18n();
  return (
    <Section title={t('design.status')}>
      <View style={styles.stack}>
        <Row wrap>
          {BADGE_TONES.map((tone) => (
            <Badge key={tone} tone={tone} label={tone} />
          ))}
        </Row>
        {BANNER_TONES.map((tone) => (
          <Banner key={tone} tone={tone} text={t('design.banner')} />
        ))}
      </View>
    </Section>
  );
}

function ProgressSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  const [selected, setSelected] = useState(() => addDays(todayKey(), -1));
  const ringColors = [c.danger, c.warning, c.success];
  return (
    <Section title={t('design.progress')}>
      <View style={styles.stack}>
        <Card>
          <Row gap={space.lg} style={styles.rings}>
            {RING_VALUES.map((value, i) => (
              <ProgressRing key={value} value={value} size={72} stroke={7} color={ringColors[i]}>
                <Txt v="label">{`${Math.round(value * 100)}%`}</Txt>
              </ProgressRing>
            ))}
          </Row>
          <View style={styles.bars}>
            {BAR_VALUES.map((value) => (
              <MiniBar key={value} value={value} />
            ))}
          </View>
        </Card>
        <Txt v="label">{t('design.dayStrip')}</Txt>
        <DayStrip today={todayKey()} selected={selected} onSelect={setSelected} statusFor={demoStatus} futureSelectable={false} />
      </View>
    </Section>
  );
}

const DEMO_ADHERENCE = { scheduled: 17, taken: 12, skipped: 1, unrecorded: 4 };

function AdherenceSection() {
  const { t } = useI18n();
  return (
    <Section title={t('design.adherence')}>
      <View style={styles.stack}>
        <AdherenceCard label={t('meds.last30')} stats={DEMO_ADHERENCE} footer={{ label: t('meds.last7'), value: '5 / 7' }} />
        <AdherenceCard label={t('meds.last30')} stats={DEMO_ADHERENCE} footer={{ label: t('meds.fullHistory') }} onPress={noop} />
      </View>
    </Section>
  );
}

function ScrollSection() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const [chip, setChip] = useState(0);
  const labels = { tonight: d.reminders.whenOptions.tonight, tomorrow: d.reminders.whenOptions.tomorrowMorning, custom: d.reminders.whenOptions.custom };
  const tones = { info: [c.info, c.infoSoft], accent: [c.accent, c.accentSoft], success: [c.success, c.successSoft], warning: [c.warning, c.warningSoft], danger: [c.danger, c.dangerSoft] } as const;
  return (
    <>
      <Section title={t('design.fadeScroll')}>
        <FadeScroll style={styles.fadeScroll} contentContainerStyle={styles.fadeStrip}>
          {SCROLL_CHIPS.map((option, i) => (
            <Chip key={`${option}-${i}`} small label={labels[option]} selected={chip === i} onPress={() => setChip(i)} />
          ))}
        </FadeScroll>
      </Section>
      <Section title={t('design.iconBadges')}>
        <Row gap={space.md} wrap>
          {BADGE_ICONS.map(({ icon, tone }) => (
            <IconBadge key={icon} icon={icon} color={tones[tone][0]} bg={tones[tone][1]} />
          ))}
        </Row>
      </Section>
    </>
  );
}

function FieldsSection() {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [time, setTime] = useState('09:00');
  const [date, setDate] = useState(toKey(new Date()));
  const [count, setCount] = useState(3);
  const [on, setOn] = useState(true);
  return (
    <Section title={t('design.fields')}>
      <Field label={t('design.fieldLabel')} value={name} onChangeText={setName} placeholder={t('design.fieldPlaceholder')} />
      <Field label={t('design.fieldLabel')} value="" onChangeText={noop} placeholder={t('design.fieldPlaceholder')} error={t('design.fieldError')} />
      <TimeField label={t('common.time')} value={time} onChange={setTime} />
      <DateField label={t('common.date')} value={date} onChange={setDate} />
      <View style={styles.stepper}>
        <Stepper value={count} onChange={setCount} />
      </View>
      <Card style={styles.switchCard}>
        <SwitchRow label={t('design.switchLabel')} hint={t('design.switchHint')} value={on} onChange={setOn} />
      </Card>
    </Section>
  );
}

function ListsSection() {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <Section title={t('design.lists')}>
      <View style={styles.stack}>
        <Card list>
          <ListRow icon="water-outline" iconColor={c.info} iconBg={c.infoSoft} title={t('design.rowTitle')} subtitle={t('design.rowSubtitle')} onPress={noop} />
          <ListRow icon="leaf-outline" iconColor={c.success} iconBg={c.successSoft} title={t('design.rowTitle')} onPress={noop} />
        </Card>
        <Card>
          <Row gap={space.lg} style={styles.stats}>
            <Stat label={t('design.statLabel')} value="12" sub="+3" />
            <Stat label={t('design.statLabel')} value="84%" />
          </Row>
        </Card>
        {CARD_TONES.map((tone) => (
          <Card key={tone} tone={tone}>
            <Txt v="label">{tone}</Txt>
          </Card>
        ))}
        <Card>
          <Empty text={t('design.empty')} />
        </Card>
      </View>
    </Section>
  );
}

function SheetSection() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  return (
    <Section title={t('design.sheet')}>
      <Button kind="secondary" icon="albums-outline" label={t('design.openSheet')} onPress={() => setOpen(true)} />
      <Sheet fit visible={open} onClose={() => setOpen(false)} title={t('design.sheet')} footer={<Button label={t('common.save')} onPress={() => setOpen(false)} />}>
        <Field label={t('design.fieldLabel')} value={name} onChangeText={setName} placeholder={t('design.fieldPlaceholder')} style={{ marginBottom: 0 }} />
      </Sheet>
    </Section>
  );
}

export default function DesignScreen() {
  const { t } = useI18n();
  return (
    <Screen back title={t('design.title')}>
      <Txt v="caption" style={styles.hint}>
        {t('design.hint')}
      </Txt>
      <ColorsSection />
      <TypeSection />
      <SpacingSection />
      <RadiusSection />
      <ButtonsSection />
      <ChipsSection />
      <StatusSection />
      <ProgressSection />
      <AdherenceSection />
      <ScrollSection />
      <FieldsSection />
      <ListsSection />
      <SheetSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  swatch: { width: '30%', flexGrow: 1, gap: space.xs },
  swatchColor: { height: 48, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth },
  typeRow: { paddingVertical: space.md, gap: space.xs },
  scaleRow: { paddingVertical: space.sm },
  scaleName: { width: 64 },
  scaleValue: { width: 24 },
  radiusItem: { alignItems: 'center', gap: space.sm },
  radiusBox: { width: 64, height: 64, borderWidth: 1 },
  stack: { gap: space.md },
  switchCard: { paddingVertical: 0 },
  stepper: { marginBottom: space.lg },
  stats: { alignItems: 'flex-start' },
  rings: { justifyContent: 'space-around' },
  bars: { gap: space.md, marginTop: space.xl },
  fadeScroll: { marginHorizontal: -space.gutter },
  fadeStrip: { paddingHorizontal: space.gutter, gap: space.sm },
});
