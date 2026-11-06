import { useState } from 'react';
import { View } from 'react-native';

import { BarChart, MiniBar } from '@/components/charts';
import { Banner, Button, Card, DateField, Field, Row, Screen, Section, Stat, Stepper, SwitchRow, TimeField, Txt, parseNum } from '@/components/ui';
import { addDays, firstEditableDay, todayKey } from '@/lib/dates';
import { socialTargetFor } from '@/lib/domain';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { lastNDays } from '@/lib/today';

function LogForm({ date, onDateChange }: { date: string; onDateChange: (d: string) => void }) {
  const { t, fmtMin, fmtDate } = useI18n();
  const { c } = useTheme();
  const settings = useStore((s) => s.settings);
  const existing = useStore((s) => s.socialLogs[date]);
  const today = todayKey();
  const [hours, setHours] = useState(existing ? String(Math.floor(existing.minutes / 60)) : '');
  const [mins, setMins] = useState(existing ? String(existing.minutes % 60) : '');
  const [pickups, setPickups] = useState(existing?.pickups ? String(existing.pickups) : '');
  const [reflection, setReflection] = useState(existing?.reflection ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const dayTarget = socialTargetFor(settings, date).target;
  const h = parseNum(hours);
  const m = parseNum(mins);
  const p = parseNum(pickups);
  const invalid = Number.isNaN(h) || Number.isNaN(m) || Number.isNaN(p) || (h ?? 0) < 0 || (m ?? 0) < 0 || (h ?? 0) > 24 || (m ?? 0) >= 600;
  const total = Math.round((h ?? 0) * 60 + (m ?? 0));

  const save = () => {
    if (invalid || (h === null && m === null)) return;
    getState().put('socialLogs', { id: date, date, minutes: total, pickups: p === null ? null : Math.round(p), reflection: reflection.trim() });
    setSaved(total <= dayTarget ? t('social.underTarget') : t('social.overTarget', { min: total - dayTarget }));
  };

  return (
    <Card>
      <DateField value={date} onChange={onDateChange} min={firstEditableDay(today)} max={today} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field style={{ flex: 1 }} label={t('social.hours')} value={hours} onChangeText={setHours} keyboardType="number-pad" />
        <Field style={{ flex: 1 }} label={t('social.mins')} value={mins} onChangeText={setMins} keyboardType="number-pad" />
      </Row>
      {invalid ? <Txt v="caption" color={c.danger} style={{ marginBottom: space.sm }}>{t('common.invalidNumber')}</Txt> : null}
      <Field label={t('social.pickups')} value={pickups} onChangeText={setPickups} keyboardType="number-pad" />
      <Field label={t('social.reflection')} value={reflection} onChangeText={setReflection} placeholder={t('social.reflectionHint')} multiline />
      <Txt v="caption" style={{ marginBottom: space.md }}>
        {fmtDate(date)} · {t('social.todayTarget')}: {fmtMin(dayTarget)}
      </Txt>
      <Button label={existing ? t('common.save') : t('social.log')} onPress={save} disabled={invalid || (h === null && m === null)} />
      {saved ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone={total <= dayTarget ? 'accent' : 'warning'} text={saved} />
        </View>
      ) : null}
    </Card>
  );
}

export default function SocialScreen() {
  const { t, fmtMin, fmtDate } = useI18n();
  const { c } = useTheme();
  const settings = useStore((s) => s.settings);
  const logs = useStore((s) => s.socialLogs);
  const today = todayKey();
  const [date, setDate] = useState(today);
  const prog = socialTargetFor(settings, today);
  const days = lastNDays(14);
  const chart = days.map((dk) => ({ label: String(Number(dk.slice(8))), value: logs[dk]?.minutes ?? 0, highlight: (logs[dk]?.minutes ?? 0) <= socialTargetFor(settings, dk).target }));
  const logged = days.map((dk) => logs[dk]).filter(Boolean);
  const avg = logged.length ? logged.reduce((s, l) => s + l!.minutes, 0) / logged.length : 0;
  const weeks = [1, 2, 3, 4].map((n) => socialTargetFor(settings, addDays(settings.socialStartDate, (n - 1) * 7)).target);
  const reflections = Object.values(logs).filter((l) => l.reflection.trim()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const progress = logged.length > 0 && settings.socialBaselineMin > settings.socialGoalMin ? Math.max(0, Math.min(1, (settings.socialBaselineMin - avg) / (settings.socialBaselineMin - settings.socialGoalMin))) : 0;

  return (
    <Screen back title={t('social.title')}>
      <Card style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="label">{t('social.program')}</Txt>
          <Txt v="dim">{t('social.dayOf', { day: prog.day })}</Txt>
        </Row>
        <Row>
          <Stat label={t('social.todayTarget')} value={fmtMin(prog.target)} />
          <Stat label={t('progress.avgScreen')} value={logged.length ? fmtMin(avg) : '—'} sub={t('social.chart')} />
        </Row>
        <View style={{ gap: 4 }}>
          <Txt v="caption">{t('social.progress')}</Txt>
          <MiniBar value={progress} />
        </View>
        <Row style={{ justifyContent: 'space-between' }}>
          {weeks.map((w, i) => (
            <View key={i} style={{ alignItems: 'center', flex: 1 }}>
              <Txt v="caption">{t('social.weekN', { n: i + 1 })}</Txt>
              <Txt style={{ fontWeight: prog.week === i + 1 ? '700' : '400' }} color={prog.week === i + 1 ? c.accent : c.text}>
                {fmtMin(w)}
              </Txt>
            </View>
          ))}
        </Row>
      </Card>

      <Section title={t('social.logToday')}>
        <LogForm key={date} date={date} onDateChange={setDate} />
      </Section>

      <Section title={t('social.chart')}>
        <Card>
          <BarChart data={chart} target={prog.target} format={(v) => `${Math.round(v / 6) / 10}`} />
        </Card>
      </Section>

      <Section title={t('social.howTo')}>
        <Banner text={t('social.howToBody')} icon="help-circle-outline" />
      </Section>

      {reflections.length > 0 ? (
        <Section title={t('social.reflections')}>
          <Card style={{ gap: space.md }}>
            {reflections.map((r) => (
              <View key={r.id}>
                <Txt v="caption">
                  {fmtDate(r.date)} · {fmtMin(r.minutes)}
                </Txt>
                <Txt>{r.reflection}</Txt>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title={t('settings.general')}>
        <Card style={{ gap: space.md }}>
          <Txt v="dim">{t('social.baseline')}</Txt>
          <Stepper value={settings.socialBaselineMin} min={30} max={960} step={15} onChange={(socialBaselineMin) => getState().updateSettings({ socialBaselineMin, socialGoalMin: Math.min(settings.socialGoalMin, socialBaselineMin) })} suffix={t('common.minShort')} />
          <Txt v="dim">{t('social.goal')}</Txt>
          <Stepper value={settings.socialGoalMin} min={0} max={settings.socialBaselineMin} step={15} onChange={(socialGoalMin) => getState().updateSettings({ socialGoalMin })} suffix={t('common.minShort')} />
          <DateField label={t('social.startDate')} value={settings.socialStartDate} onChange={(socialStartDate) => getState().updateSettings({ socialStartDate })} />
          <SwitchRow label={t('social.reminder')} value={settings.socialReminderEnabled} onChange={(socialReminderEnabled) => getState().updateSettings({ socialReminderEnabled })} />
          {settings.socialReminderEnabled ? <TimeField value={settings.socialReminder} onChange={(socialReminder) => getState().updateSettings({ socialReminder })} /> : null}
        </Card>
      </Section>
    </Screen>
  );
}
