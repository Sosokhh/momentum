import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { MiniBar, MonthGrid, type DayTone } from '@/components/charts';
import { Badge, Card, Chip, IconButton, Row, Screen, Section, Stat, Txt } from '@/components/ui';
import { addDays, addMonths, daysInMonth, isEditableDay, startOfMonth, timeOf, todayKey } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { adherence, doseLabel, doseTiming, dosesForDate, slotLabel, type DoseItem } from '@/lib/meds';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function MedHistory() {
  const params = useLocalSearchParams<{ medId?: string }>();
  const { t, d, fmtDate, fmtMin } = useI18n();
  const { c } = useTheme();
  const outcome = (item: DoseItem) => {
    if (item.state === 'skipped') return item.log?.skipReason ? { text: item.log.skipReason, color: undefined } : null;
    if (!item.log?.takenAt) return null;
    const timing = doseTiming(item.date, item.time, item.until, item.log.takenAt, item.med.onTimeMin);
    const taken = t('meds.takenAt', { time: timeOf(item.log.takenAt) });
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

  return (
    <Screen back title={t('meds.historyTitle')}>
      <Row wrap>
        <Chip label={t('meds.filterAll')} selected={!medId} onPress={() => setMedId(undefined)} />
        {list.map((m) => (
          <Chip key={m.id} label={m.name} selected={medId === m.id} onPress={() => setMedId(m.id)} />
        ))}
      </Row>

      <Section title={t('meds.adherence')}>
        <Card style={{ gap: space.md }}>
          <Row>
            <Stat label={t('meds.last7')} value={`${week.taken}/${week.scheduled}`} />
            <Stat label={monthLabel} value={`${monthStats.taken}/${monthStats.scheduled}`} />
          </Row>
          <MiniBar value={week.scheduled ? week.taken / week.scheduled : 0} />
          <Row>
            <Stat label={t('meds.scheduled')} value={String(monthStats.scheduled)} />
            <Stat label={t('meds.takenCount')} value={String(monthStats.taken)} />
            <Stat label={t('meds.skippedCount')} value={String(monthStats.skipped)} />
            <Stat label={t('meds.unrecordedCount')} value={String(monthStats.unrecorded)} />
          </Row>
          <Txt v="caption">{t('meds.adherenceNote')}</Txt>
        </Card>
      </Section>

      <Section
        title={t('meds.calendar')}
        action={
          <Row gap={0}>
            <IconButton icon="chevron-back" onPress={() => setMonth(addMonths(month, -1))} />
            <Txt style={{ minWidth: 120, textAlign: 'center' }}>{monthLabel}</Txt>
            <IconButton icon="chevron-forward" onPress={() => setMonth(addMonths(month, 1))} />
          </Row>
        }
      >
        <Card>
          <MonthGrid month={month} toneFor={toneFor} selected={selected} onSelect={setSelected} />
        </Card>
      </Section>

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
                      {t('meds.scheduled')}: {[slotLabel(item.time, item.until, d.meds.dayParts), doseLabel(item.log?.dose ?? item.med.dose, item.log?.unit ?? item.med.unit)].filter(Boolean).join(' · ')}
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
    </Screen>
  );
}
