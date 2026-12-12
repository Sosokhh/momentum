import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type DimensionValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { MonthGrid, MonthNav, type DayTone } from '@/components/charts';
import { medKindLook } from '@/components/rows';
import { AdherenceCard } from '@/components/adherence';
import { enterFade, enterUp, EnterStep } from '@/components/motion';
import { Badge, Button, Card, ListRow, Row, Screen, Section, Sheet, Txt, type IconName } from '@/components/ui';
import { addDays, daysInMonth, isEditableDay, startOfMonth, timeOf, todayKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { adherence, doseLabel, doseTiming, dosesForDate, slotLabel, takenLocal, type DoseItem } from '@/lib/meds';
import { useStore } from '@/lib/store';
import { space, useTheme, type Palette } from '@/lib/theme';
import type { Med } from '@/lib/types';

const MONTH_LABEL = { minWidth: 120, textAlign: 'center' } as const;

type FilterLook = { icon: IconName; iconColor: string; iconBg: string };

function FilterOption({ label, subtitle, look, selected, divided, onPress }: { label: string; subtitle: string; look: FilterLook; selected: boolean; divided: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <View style={divided ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border } : null}>
      <ListRow
        title={label}
        subtitle={subtitle}
        {...look}
        onPress={onPress}
        selected={selected}
        right={<Ionicons name="checkmark" size={20} color={selected ? c.accent : 'transparent'} />}
      />
    </View>
  );
}

function useMedCaption() {
  const { d, lang } = useI18n();
  return (m: Med) => [doseLabel(m.dose, m.unit, lang), m.times.map((time) => slotLabel(time, m.windowEnds?.[time], d.meds.dayParts)).join(', ')].filter(Boolean).join(' · ');
}

function MedFilter({ meds, value, onChange }: { meds: Med[]; value?: string; onChange: (id?: string) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const caption = useMedCaption();
  const current = meds.find((m) => m.id === value)?.name ?? t('meds.filterAll');
  const pick = (id?: string) => {
    onChange(id);
    setOpen(false);
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('meds.filterLabel')}: ${current}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Card style={styles.filter}>
          <Txt v="dim">{t('meds.filterLabel')}</Txt>
          <Row gap={space.xs} style={{ flexShrink: 1 }}>
            <Txt numberOfLines={1} style={{ flexShrink: 1 }}>
              {current}
            </Txt>
            <Ionicons name="chevron-down" size={18} color={c.textDim} />
          </Row>
        </Card>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('meds.filterLabel')} fit>
        <FilterOption
          label={t('meds.filterAll')}
          subtitle={t('meds.filterCount', { count: String(meds.length) })}
          look={{ icon: 'apps', iconColor: c.textDim, iconBg: c.surfaceAlt }}
          selected={!value}
          divided={false}
          onPress={() => pick(undefined)}
        />
        {meds.map((m) => (
          <FilterOption key={m.id} label={m.name} subtitle={caption(m)} look={medKindLook(c, m.kind)} selected={m.id === value} divided onPress={() => pick(m.id)} />
        ))}
      </Sheet>
    </>
  );
}

function addMed() {
  router.push({ pathname: '/med/[id]', params: { id: 'new' } });
}

const PREVIEW_DAYS = 28;
const PREVIEW_WEEK = 7;
const PREVIEW_TAKEN = [3, 4, 8, 9, 10, 15, 17, 22];
const PREVIEW_LATE = [5, 16];
const PREVIEW_OVERLAP = 44;

function previewDayColor(index: number, c: Palette) {
  if (PREVIEW_TAKEN.includes(index)) return c.success;
  if (PREVIEW_LATE.includes(index)) return c.warning;
  return 'transparent';
}

function PreviewStat({ labelWidth }: { labelWidth: DimensionValue }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.previewLabel, { width: labelWidth, backgroundColor: c.surfaceAlt }]} />
      <View style={[styles.previewValue, { backgroundColor: c.textFaint }]} />
    </View>
  );
}

function PreviewWeek({ week }: { week: number }) {
  const { c } = useTheme();
  return (
    <View style={styles.previewWeek}>
      {Array.from({ length: PREVIEW_WEEK }, (_, day) => (
        <View key={day} style={[styles.previewDay, { backgroundColor: c.bg }]}>
          <View style={[styles.previewNumber, { backgroundColor: c.textFaint }]} />
          <View style={[styles.previewDot, { backgroundColor: previewDayColor(week * PREVIEW_WEEK + day, c) }]} />
        </View>
      ))}
    </View>
  );
}

function HistoryPreview() {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <View style={{ marginTop: space.section }}>
      <Animated.View entering={enterFade} pointerEvents="none">
        <View style={styles.preview}>
          <Card style={styles.previewStats}>
            <PreviewStat labelWidth="60%" />
            <PreviewStat labelWidth="70%" />
          </Card>
          <Card style={styles.previewGrid}>
            {Array.from({ length: PREVIEW_DAYS / PREVIEW_WEEK }, (_, week) => (
              <PreviewWeek key={week} week={week} />
            ))}
          </Card>
        </View>
      </Animated.View>
      <Animated.View entering={enterUp.delay(120)} style={{ marginTop: -PREVIEW_OVERLAP }}>
        <Card style={[styles.previewCardBody, { borderColor: c.border }]}>
          <Txt v="h3">{t('meds.historyPreviewTitle')}</Txt>
          <Txt v="dim">{t('meds.historyPreviewBody')}</Txt>
          <Button label={t('meds.addFirst')} onPress={addMed} style={{ marginTop: space.sm }} />
        </Card>
      </Animated.View>
    </View>
  );
}

export default function MedHistory() {
  const params = useLocalSearchParams<{ medId?: string }>();
  const { t, d, fmtDate, fmtMin, lang } = useI18n();
  const { c } = useTheme();
  const outcome = (item: DoseItem) => {
    if (item.state === 'skipped') return item.log?.skipReason ? { text: item.log.skipReason, color: undefined } : null;
    const takenAt = takenLocal(item.log);
    if (takenAt === null) return null;
    const timing = doseTiming(item.date, item.time, item.until, takenAt, item.med.onTimeMin);
    const taken = t('meds.takenAt', { time: timeOf(takenAt) });
    if (timing.kind === 'onTime') return { text: taken, color: c.success };
    return { text: `${taken} · ${t(timing.kind === 'early' ? 'meds.early' : 'meds.late', { time: fmtMin(timing.minutes) })}`, color: timing.kind === 'early' ? c.info : c.warning };
  };
  const meds = useStore((s) => s.meds);
  const logs = useStore((s) => s.doseLogs);
  const today = todayKey();
  const [medId, setMedId] = useState<string | undefined>(params.medId);
  const [month, setMonth] = useState(startOfMonth(today));
  const [selected, setSelected] = useState(today);

  const scoped = useMemo(() => (medId && meds[medId] ? { [medId]: meds[medId] } : meds), [medId, meds]);
  const scopedLogs = useMemo(
    () => (medId ? Object.fromEntries(Object.entries(logs).filter(([, l]) => l.medId === medId)) : logs),
    [medId, logs],
  );
  const toneFor = (date: string): DayTone => {
    const items = dosesForDate(scoped, scopedLogs, date).filter((i) => i.state !== 'upcoming');
    if (items.length === 0) return 'empty';
    const taken = items.filter((i) => i.state === 'taken').length;
    const resolved = items.filter((i) => i.state === 'taken' || i.state === 'skipped').length;
    if (taken === items.length) return 'full';
    if (!isEditableDay(date) && items.some((i) => i.state === 'unrecorded')) return 'missed';
    return resolved > 0 ? 'partial' : 'none';
  };
  const week = useMemo(() => adherence(meds, logs, addDays(today, -6), today, medId), [meds, logs, today, medId]);
  const monthEnd = addDays(month, daysInMonth(month) - 1);
  const monthStats = useMemo(() => adherence(meds, logs, month, monthEnd, medId), [meds, logs, month, monthEnd, medId]);
  const dayItems = dosesForDate(scoped, scopedLogs, selected);
  const list = Object.values(meds).filter((m) => m.confirmed);
  const monthLabel = `${d.months[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

  if (list.length === 0 && Object.keys(logs).length === 0) {
    return (
      <Screen back title={t('meds.historyTitle')}>
        <HistoryPreview />
      </Screen>
    );
  }

  return (
    <Screen back title={t('meds.historyTitle')}>
      {list.length > 1 ? (
        <EnterStep step={0}>
          <MedFilter meds={list} value={medId} onChange={setMedId} />
        </EnterStep>
      ) : null}

      <EnterStep step={1}>
        <Section title={t('meds.adherence')}>
          <AdherenceCard label={monthLabel} stats={monthStats} footer={{ label: t('meds.last7'), value: `${week.taken} / ${week.scheduled}` }} />
        </Section>
      </EnterStep>

      <EnterStep step={2}>
        <Section
          title={t('meds.calendar')}
          action={
            <MonthNav month={month} label={monthLabel} onChange={setMonth} labelStyle={MONTH_LABEL} />
          }
        >
          <Card>
            <MonthGrid
              month={month}
              toneFor={toneFor}
              selected={selected}
              onSelect={setSelected}
              onMonthChange={setMonth}
              toneLabels={{ full: t('meds.dayTaken'), partial: t('common.dayPartial'), missed: t('meds.dayMissed'), none: t('meds.dayNotLogged') }}
            />
          </Card>
        </Section>
      </EnterStep>

      <EnterStep step={3}>
        <Section title={fmtDate(selected, true)}>
          <Card style={{ paddingVertical: space.sm }}>
            {dayItems.length === 0 ? (
              <Txt v="dim" style={{ paddingVertical: space.md }}>
                {t('meds.noRecords')}
              </Txt>
            ) : (
              dayItems.map((item) => {
                const result = outcome(item);
                return (
                <View key={`${item.med.id}${item.time}`}>
                  <Row style={{ justifyContent: 'space-between', paddingVertical: space.xs }}>
                    <View style={{ flex: 1 }}>
                      <Txt style={{ fontWeight: '600' }}>{item.log?.medName ?? item.med.name}</Txt>
                      <Txt v="caption">
                        {t('meds.scheduled')}: {[slotLabel(item.time, item.until, d.meds.dayParts), doseLabel(item.log?.dose ?? item.med.dose, item.log?.unit ?? item.med.unit, lang)].filter(Boolean).join(' · ')}
                      </Txt>
                      {result ? (
                        <Txt v="caption" color={result.color}>
                          {result.text}
                        </Txt>
                      ) : null}
                    </View>
                    <Badge
                      label={t(`status.${item.state === 'snoozed' ? 'pending' : item.state}` as 'status.taken')}
                      tone={item.state === 'taken' ? 'success' : item.state === 'unrecorded' ? (isEditableDay(item.date) ? 'warning' : 'danger') : 'neutral'}
                    />
                  </Row>
                </View>
                );
              })
            )}
          </Card>
        </Section>
      </EnterStep>
    </Screen>
  );
}

const styles = StyleSheet.create({
  filter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  preview: { opacity: 0.35 },
  previewStats: { flexDirection: 'row', gap: space.md },
  previewLabel: { height: 8, borderRadius: 4 },
  previewValue: { height: 16, width: '40%', borderRadius: 4, marginTop: 6 },
  previewGrid: { marginTop: space.md, gap: 6 },
  previewWeek: { flexDirection: 'row', gap: 6 },
  previewDay: { flex: 1, aspectRatio: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center', gap: 8 },
  previewNumber: { width: 10, height: 6, borderRadius: 2 },
  previewDot: { width: 14, height: 4, borderRadius: 2 },
  previewCardBody: { gap: space.sm, borderWidth: StyleSheet.hairlineWidth },
});
