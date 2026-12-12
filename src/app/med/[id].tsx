import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { AdherenceCard } from '@/components/adherence';
import { EnterStep } from '@/components/motion';
import { FormDateRow, FormGroup, FormInput, FormMore, FormPicker, FormRow, FormSwitch, FormTimeRow } from '@/components/form';
import { medKindLook } from '@/components/rows';
import { Banner, Button, Card, IconButton, Screen, Section, Sheet, Txt, WeekdayPicker } from '@/components/ui';
import { addDays, isTime, minutesToTime, timeOf, timeToMinutes, todayKey, uid } from '@/lib/dates';
import { deleteMed } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { doseLabel, activate, adherence, applyEdit, canActivate, discontinue, guidanceFor, pause, resume, scheduleOn, windowsValid, TIMING_TOLERANCE_MIN, ANY_TIME, ANY_TIME_REMINDER, DAY_PART_IDS, DAY_PARTS, dayPartOf, isAnyTimeMed, partSpanOf, spanWindow, type DayPart } from '@/lib/meds';
import { localizeMedUnit, MED_UNITS } from '@/lib/seed';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Frequency, MealRelation, Med, MedKind, TimeHM } from '@/lib/types';

type Timing = 'exact' | 'range' | 'parts' | 'anyTime';

function isSpanMed(med: Med): boolean {
  return med.times.length === 1 && !!partSpanOf(med.times[0], med.windowEnds?.[med.times[0]]);
}

function defaultWindowEnd(start: TimeHM): TimeHM {
  return minutesToTime(Math.min(timeToMinutes(start) + 120, 1439));
}

function blankMed(order: number, unit: string): Med {
  return {
    id: uid(),
    name: '',
    product: '',
    kind: 'rx',
    dose: '',
    unit,
    instructions: '',
    meal: 'any',
    times: ['08:00'],
    frequency: 'daily',
    weekdays: [],
    intervalDays: 2,
    schedules: [],
    startDate: todayKey(),
    endDate: '',
    doctor: '',
    notes: '',
    status: 'draft',
    confirmed: false,
    remindersEnabled: true,
    snoozeMin: 15,
    seedHint: '',
    createdAt: Date.now(),
    order,
  };
}

export default function MedEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, lang } = useI18n();
  const { c } = useTheme();
  const meds = useStore((s) => s.meds);
  const units = MED_UNITS.map((u) => u[lang]);
  const logs = useStore((s) => s.doseLogs);
  const showGuidance = useStore((s) => s.settings.showMedGuidance);
  const existing = id && id !== 'new' ? meds[id] : undefined;
  const [form, setForm] = useState<Med>(() => (existing ? { ...existing, unit: localizeMedUnit(existing.unit, lang) } : blankMed(Object.keys(meds).length, units[0])));
  const [tried, setTried] = useState(false);
  const [timing, setTimingState] = useState<Timing>(() => {
    const ends = existing?.windowEnds;
    if (!ends || !existing) return 'exact';
    if (isAnyTimeMed(existing)) return 'anyTime';
    return existing.times.every((time) => dayPartOf(time, ends[time])) || isSpanMed(existing) ? 'parts' : 'range';
  });
  const [partsOnce, setPartsOnce] = useState(() => !!existing && isSpanMed(existing));
  const [doseOpen, setDoseOpen] = useState(false);
  const [daysOpen, setDaysOpen] = useState(false);
  const set = (patch: Partial<Med>) => setForm((f) => ({ ...f, ...patch }));
  const isNew = !existing;
  const isDraft = form.status === 'draft';
  const today = todayKey();
  const stats = useMemo(() => (existing ? adherence(meds, logs, addDays(today, -29), today, existing.id) : null), [existing, meds, logs, today]);

  if (id && id !== 'new' && !existing) {
    return (
      <Screen back title={t('meds.editTitle')}>
        <Txt v="dim">{t('common.empty')}</Txt>
      </Screen>
    );
  }

  const nameError = tried && !form.name.trim() ? t('common.required') : null;
  const guidance = showGuidance ? guidanceFor(form) : [];

  const persist = (med: Med) => {
    getState().put('meds', med);
    router.back();
  };

  const cleanTimes = [...new Set(form.times.filter(isTime))];
  const cleanForm: Med = { ...form, times: cleanTimes, windowEnds: form.windowEnds ? Object.fromEntries(cleanTimes.flatMap((time) => (form.windowEnds?.[time] ? [[time, form.windowEnds[time]]] : []))) : undefined };
  const ready = canActivate(cleanForm);

  const saveDraft = () => {
    setTried(true);
    if (!form.name.trim()) return;
    persist({ ...cleanForm, status: 'draft', confirmed: false });
  };

  const saveAndActivate = () => {
    setTried(true);
    persist(activate(cleanForm));
  };

  const saveActive = () => {
    setTried(true);
    if (!form.name.trim()) return;
    if (form.status === 'active' && !ready) {
      Alert.alert(t('common.save'), t('meds.scheduleRequired'));
      return;
    }
    const next = applyEdit(cleanForm);
    const changed = next.schedules.length !== cleanForm.schedules.length || scheduleOn(next, today) !== scheduleOn(cleanForm, today);
    getState().put('meds', next);
    if (changed && existing?.schedules.length) Alert.alert(t('common.save'), t('meds.schedulePreserved'), [{ text: 'OK', onPress: () => router.back() }]);
    else router.back();
  };

  const confirmThen = (message: string, run: () => void, destructive = false) =>
    Alert.alert(t('common.confirm'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.yes'), style: destructive ? 'destructive' : 'default', onPress: run },
    ]);

  const remove = () =>
    confirmThen(
      t('meds.deleteConfirm'),
      () => {
        deleteMed(form.id);
        router.back();
      },
      true,
    );

  const kindOptions = (['rx', 'otc', 'vitamin', 'supplement', 'ointment', 'drops', 'syrup', 'spray', 'injection', 'otherMed'] as MedKind[]).map((k) => ({ value: k, label: d.meds.kinds[k], icon: medKindLook(c, k).icon }));
  const mealOptions = (['before', 'with', 'after', 'any'] as MealRelation[]).map((m) => ({ value: m, label: d.meds.meals[m] }));
  const freqOptions = (['daily', 'weekdays', 'interval'] as Frequency[]).map((f) => ({ value: f, label: d.meds.frequencies[f] }));
  const intervalOptions = [...new Set([2, 3, 4, 5, 7, 10, 14, 21, 28, 30, form.intervalDays])].sort((a, b) => a - b).map((n) => ({ value: n, label: t('meds.everyDays', { n }) }));
  const toleranceOptions = [...new Set([0, 5, 10, 15, 20, 30, 45, 60, 90, 120, form.onTimeMin ?? TIMING_TOLERANCE_MIN])].sort((a, b) => a - b).map((n) => ({ value: n, label: n === 0 ? t('meds.toleranceExact') : t('meds.toleranceValue', { n }) }));
  const snoozeOptions = [...new Set([5, 10, 15, 20, 30, 45, 60, 90, 120, form.snoozeMin])].sort((a, b) => a - b).map((n) => ({ value: n, label: `${n} ${t('common.minShort')}` }));
  const usesRange = timing !== 'exact';
  const timingLabels: Record<Timing, string> = { exact: t('meds.timingExact'), parts: t('meds.timingParts'), range: t('meds.timingRange'), anyTime: t('meds.timingAnyTime') };
  const timingOptions = (['exact', 'parts', 'range', 'anyTime'] as Timing[]).map((v) => ({ value: v, label: timingLabels[v] }));
  const setTiming = (next: Timing) => {
    setTimingState(next);
    const times = timing === 'anyTime' ? ['08:00'] : form.times;
    if (next === 'exact') set({ times, windowEnds: undefined });
    if (next === 'range') set({ times, windowEnds: Object.fromEntries(times.map((time) => [time, form.windowEnds?.[time] ?? defaultWindowEnd(time)])) });
    if (next === 'anyTime') set({ times: [ANY_TIME.start], windowEnds: { [ANY_TIME.start]: ANY_TIME.end }, remindAt: form.remindAt ?? ANY_TIME_REMINDER });
    if (next === 'parts') set({ times: [DAY_PARTS.morning.start], windowEnds: { [DAY_PARTS.morning.start]: DAY_PARTS.morning.end } });
  };
  const selectedParts = DAY_PART_IDS.map((_, i) => i).filter((i) => {
    const { start } = DAY_PARTS[DAY_PART_IDS[i]];
    return form.times.some((time) => {
      const end = form.windowEnds?.[time];
      const span = partSpanOf(time, end);
      if (span) return i >= span.from && i <= span.to;
      return time === start && dayPartOf(time, end) === DAY_PART_IDS[i];
    });
  });
  const setSpan = (from: number, to: number) => {
    const { time, until } = spanWindow(from, to);
    set({ times: [time], windowEnds: { [time]: until } });
  };
  const setSeparate = (indexes: number[]) => {
    const ends = Object.fromEntries(indexes.map((i) => [DAY_PARTS[DAY_PART_IDS[i]].start, DAY_PARTS[DAY_PART_IDS[i]].end]));
    set({ times: Object.keys(ends).sort(), windowEnds: ends });
  };
  const changePartsOnce = (once: boolean) => {
    setPartsOnce(once);
    if (selectedParts.length === 0) return;
    if (once) setSpan(selectedParts[0], selectedParts[selectedParts.length - 1]);
    else setSeparate(selectedParts);
  };
  const togglePart = (part: DayPart) => {
    if (partsOnce) {
      const i = DAY_PART_IDS.indexOf(part);
      const lo = selectedParts[0];
      const hi = selectedParts[selectedParts.length - 1];
      if (lo === undefined || hi === undefined) return setSpan(i, i);
      if (i < lo || i > hi) return setSpan(Math.min(lo, i), Math.max(hi, i));
      if (lo === hi) return set({ times: [], windowEnds: {} });
      if (i === lo) return setSpan(lo + 1, hi);
      return setSpan(lo, i === hi ? hi - 1 : i);
    }
    const { start, end } = DAY_PARTS[part];
    const ends = { ...form.windowEnds };
    if (ends[start] === end) delete ends[start];
    else ends[start] = end;
    set({ times: Object.keys(ends).sort(), windowEnds: ends });
  };
  const changeStart = (i: number, v: TimeHM) => {
    const old = form.times[i];
    const ends = { ...form.windowEnds };
    const end = ends[old];
    delete ends[old];
    if (form.windowEnds) ends[v] = end && end > v ? end : defaultWindowEnd(v);
    set({ times: form.times.map((x, j) => (j === i ? v : x)), windowEnds: form.windowEnds ? ends : undefined });
  };
  const removeTime = (i: number) => {
    const ends = { ...form.windowEnds };
    delete ends[form.times[i]];
    set({ times: form.times.filter((_, j) => j !== i), windowEnds: form.windowEnds ? ends : undefined });
  };
  const addTime = () => {
    const time = form.times.length ? '20:00' : timeOf(new Date());
    set({ times: [...form.times, time], windowEnds: form.windowEnds ? { ...form.windowEnds, [time]: defaultWindowEnd(time) } : undefined });
  };
  const doseText = doseLabel(form.dose, form.unit, lang);
  const draftAction = ready ? saveAndActivate : saveDraft;

  return (
    <Screen
      back
      title={isNew ? t('meds.newTitle') : form.name || t('meds.editTitle')}
      right={!isNew ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} label={t('common.delete')} /> : null}
      footer={<Button label={isDraft ? (ready ? t('meds.activate') : t('meds.saveDraft')) : t('common.save')} onPress={isDraft ? draftAction : saveActive} />}
    >
      {form.seedHint && isDraft ? <Banner tone="warning" text={d.meds.hints[form.seedHint as keyof typeof d.meds.hints] ?? t('meds.draftNote')} /> : null}

      {guidance.length > 0 ? (
        <Card tone="info" style={{ gap: space.sm, marginTop: space.md }}>
          <Txt v="label">{t('meds.guidanceTitle')}</Txt>
          {guidance.map((g) => (
            <Txt key={g}>• {d.meds.guidance[g]}</Txt>
          ))}
          <Txt v="caption">{t('meds.guidanceFooter')}</Txt>
        </Card>
      ) : null}

      <EnterStep step={0}>
        <FormGroup style={{ marginTop: space.sm }}>
          <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('meds.namePlaceholder')} error={nameError} />
          <FormPicker label={t('meds.fields.kind')} value={form.kind} options={kindOptions} onChange={(kind) => set({ kind })} />
          <FormRow label={t('meds.fields.dose')} value={doseText} placeholder={t('meds.noDose')} onPress={() => setDoseOpen(true)} />
        </FormGroup>
      </EnterStep>

      <EnterStep step={1}>
        <FormGroup title={t('meds.when')}>
          <FormPicker label={t('meds.repeat')} value={form.frequency} options={freqOptions} onChange={(frequency) => set({ frequency })} />
          {form.frequency === 'weekdays' ? (
            <FormRow label={t('meds.fields.weekdays')} value={form.weekdays.map((w) => d.weekdaysShort[w]).join(', ')} placeholder="—" onPress={() => setDaysOpen(true)} />
          ) : null}
          {form.frequency === 'interval' ? <FormPicker label={t('meds.every')} value={form.intervalDays} options={intervalOptions} onChange={(intervalDays) => set({ intervalDays })} /> : null}
          <FormPicker<Timing> label={t('meds.timing')} value={timing} options={timingOptions} onChange={setTiming} />
          {timing === 'parts' ? <FormSwitch label={t('meds.partsOnce')} hint={t('meds.partsOnceHint')} value={partsOnce} onChange={changePartsOnce} /> : null}
          {timing === 'parts'
            ? DAY_PART_IDS.map((part) => (
                <FormRow
                  key={part}
                  label={d.meds.dayParts[part]}
                  value={`${DAY_PARTS[part].start}–${DAY_PARTS[part].end}`}
                  chevron={false}
                  onPress={() => togglePart(part)}
                  right={<Ionicons name={selectedParts.includes(DAY_PART_IDS.indexOf(part)) ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selectedParts.includes(DAY_PART_IDS.indexOf(part)) ? c.accent : c.textFaint} />}
                />
              ))
            : null}
          {(timing === 'exact' || timing === 'range') && form.times.map((time, i) => {
            const suffix = form.times.length > 1 ? ` ${i + 1}` : '';
            const remove = form.times.length > 1 ? () => removeTime(i) : undefined;
            if (!usesRange) return <FormTimeRow key={i} label={`${t('meds.time')}${suffix}`} value={time} onChange={(v) => changeStart(i, v)} onRemove={remove} />;
            return [
              <FormTimeRow key={`${i}from`} label={`${t('meds.from')}${suffix}`} value={time} onChange={(v) => changeStart(i, v)} onRemove={remove} />,
              <FormTimeRow key={`${i}to`} label={`${t('meds.to')}${suffix}`} value={form.windowEnds?.[time] ?? ''} onChange={(v) => set({ windowEnds: { ...form.windowEnds, [time]: v } })} />,
            ];
          })}
          {timing === 'exact' || timing === 'range' ? <FormRow label={`+ ${t('meds.fields.addTime')}`} color={c.accent} chevron={false} onPress={addTime} /> : null}
          {timing === 'anyTime' ? null : <FormPicker<number> label={t('meds.tolerance')} value={form.onTimeMin ?? TIMING_TOLERANCE_MIN} options={toleranceOptions} onChange={(onTimeMin) => set({ onTimeMin })} />}
          <FormPicker label={t('meds.meal')} value={form.meal} options={mealOptions} onChange={(meal) => set({ meal })} />
        </FormGroup>
        {timing === 'anyTime' ? null : (
          <Txt v="caption" style={{ marginTop: space.sm, marginLeft: space.xs }}>
            {t('meds.toleranceHint')}
          </Txt>
        )}
        {!windowsValid(cleanForm) ? (
          <Txt v="caption" color={c.danger} style={{ marginTop: space.sm, marginLeft: space.xs }}>
            {t('meds.rangeInvalid')}
          </Txt>
        ) : null}
        {tried && form.times.length === 0 && !isDraft ? (
          <Txt v="caption" color={c.danger} style={{ marginTop: space.sm, marginLeft: space.xs }}>
            {t('common.invalidTime')}
          </Txt>
        ) : null}
      </EnterStep>

      <EnterStep step={2}>
        <FormGroup title={t('meds.fields.reminders')} footer={timing === 'anyTime' && form.remindersEnabled ? t('meds.anyTimeHint') : undefined}>
          <FormSwitch label={t('meds.fields.reminders')} value={form.remindersEnabled} onChange={(remindersEnabled) => set({ remindersEnabled })} />
          {timing === 'anyTime' && form.remindersEnabled ? <FormTimeRow label={t('meds.remindAt')} value={form.remindAt ?? ANY_TIME_REMINDER} onChange={(remindAt) => set({ remindAt })} /> : null}
          {form.remindersEnabled ? <FormPicker label={t('meds.snooze')} value={form.snoozeMin} options={snoozeOptions} onChange={(snoozeMin) => set({ snoozeMin })} /> : null}
        </FormGroup>

        <FormMore label={t('meds.moreDetails')} summary={t('meds.moreSummary')}>
          <FormInput label={t('meds.fields.product')} value={form.product} onChangeText={(product) => set({ product })} placeholder="—" />
          <FormDateRow label={t('meds.fields.startDate')} value={form.startDate} onChange={(startDate) => set({ startDate })} />
          <FormDateRow label={t('meds.fields.endDate')} value={form.endDate} onChange={(endDate) => set({ endDate })} placeholder="—" />
          <FormInput label={t('meds.fields.doctor')} value={form.doctor} onChangeText={(doctor) => set({ doctor })} placeholder="—" />
          <FormInput label={t('meds.fields.instructions')} value={form.instructions} onChangeText={(instructions) => set({ instructions })} multiline />
          <FormInput label={t('meds.fields.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
        </FormMore>
      </EnterStep>

      <EnterStep step={3}>
        {!isNew && !isDraft ? (
          <FormGroup title={t('meds.statusTitle')} footer={t('meds.schedulePreserved')}>
            {form.status === 'active' ? <FormRow label={t('meds.pause')} icon="pause" onPress={() => persist(pause(form))} /> : null}
            {form.status === 'paused' || form.status === 'discontinued' ? (
              <FormRow label={t('meds.resume')} icon="play" onPress={() => persist(resume({ ...form, endDate: form.status === 'discontinued' ? '' : form.endDate, remindersEnabled: true }))} />
            ) : null}
            {form.status !== 'discontinued' ? (
              <FormRow label={t('meds.discontinue')} icon="stop-circle-outline" color={c.danger} onPress={() => confirmThen(t('meds.discontinueConfirm'), () => persist(discontinue(form)))} />
            ) : null}
          </FormGroup>
        ) : null}

        {stats && stats.scheduled > 0 ? (
          <Section title={t('meds.adherence')}>
            <AdherenceCard label={t('meds.last30')} stats={stats} footer={{ label: t('meds.fullHistory') }} onPress={() => router.push({ pathname: '/med/history', params: { medId: form.id } })} />
          </Section>
        ) : null}
      </EnterStep>

      <Sheet visible={doseOpen} onClose={() => setDoseOpen(false)} title={t('meds.fields.dose')} footer={<Button label={t('common.done')} onPress={() => setDoseOpen(false)} />}>
        <FormGroup style={{ marginTop: 0 }}>
          <FormInput label={t('meds.amount')} value={form.dose} onChangeText={(dose) => set({ dose })} keyboardType="decimal-pad" placeholder="0" />
        </FormGroup>
        <FormGroup title={t('meds.fields.unit')}>
          {units.map((u) => (
            <FormRow key={u} label={u} value={form.unit === u ? '✓' : ''} chevron={false} onPress={() => set({ unit: u })} />
          ))}
          <FormInput label={t('meds.customUnit')} value={units.includes(form.unit) ? '' : form.unit} onChangeText={(unit) => set({ unit })} placeholder="—" />
        </FormGroup>
      </Sheet>

      <Sheet visible={daysOpen} onClose={() => setDaysOpen(false)} title={t('meds.fields.weekdays')} footer={<Button label={t('common.done')} onPress={() => setDaysOpen(false)} />}>
        <WeekdayPicker value={form.weekdays} onChange={(weekdays) => set({ weekdays })} />
      </Sheet>
    </Screen>
  );
}
