import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { LineChart, MiniBar } from '@/components/charts';
import { PrepSheet, prepStatus } from '@/components/prep';
import { Button, Card, ChipGroup, DateField, Field, IconButton, Row, Screen, Section, Sheet, SwitchRow, Txt, parseNum, SheetPresence } from '@/components/ui';
import { firstEditableDay, todayKey, uid } from '@/lib/dates';
import { deletePrep } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { prepSessions } from '@/lib/prep';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Preparation, SkiArea, SkiGoal } from '@/lib/types';

const AREAS: SkiArea[] = ['strength', 'balance', 'endurance', 'mobility', 'conditioning'];

export default function PrepDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtShortDate, fmtDate } = useI18n();
  const { c } = useTheme();
  const goals = useStore((s) => s.skiGoals);
  const entries = useStore((s) => s.skiEntries);
  const prep = useStore((s) => s.preps[id]);
  const activities = useStore((s) => s.activities);
  const activityLogs = useStore((s) => s.activityLogs);
  const [editingPrep, setEditingPrep] = useState<Preparation | null>(null);
  const [editing, setEditing] = useState<SkiGoal | null>(null);
  const [logging, setLogging] = useState<SkiGoal | null>(null);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [logDate, setLogDate] = useState(todayKey());
  const [targetText, setTargetText] = useState('');
  const today = todayKey();
  const sessions = prepSessions(activities, activityLogs, id, today);

  const byGoal = useMemo(() => {
    const out: Record<string, { date: string; value: number }[]> = {};
    for (const e of Object.values(entries)) (out[e.goalId] ??= []).push({ date: e.date, value: e.value });
    for (const k of Object.keys(out)) out[k].sort((a, b) => a.date.localeCompare(b.date));
    return out;
  }, [entries]);

  const openGoal = (g: SkiGoal) => {
    setEditing(g);
    setTargetText(g.target === null ? '' : String(g.target));
  };

  const saveGoal = () => {
    if (!editing || !editing.title.trim()) return;
    const target = parseNum(targetText);
    getState().put('skiGoals', { ...editing, title: editing.title.trim(), target: target === null || Number.isNaN(target) ? null : target });
    setEditing(null);
  };

  const removePrep = () => {
    const run = () => {
      deletePrep(id);
      setEditingPrep(null);
      router.back();
    };
    if (Platform.OS === 'web') return run();
    Alert.alert(t('common.deleteConfirmTitle'), t('training.prepDeleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: run },
    ]);
  };

  const saveEntry = () => {
    const v = parseNum(value);
    if (!logging || v === null || Number.isNaN(v)) return;
    getState().put('skiEntries', { id: uid(), goalId: logging.id, date: logDate, value: v, note });
    setLogging(null);
    setValue('');
    setNote('');
  };

  return (
    <Screen
      back
      title={prep?.name ?? t('training.prepTitle')}
      right={
        prep ? (
          <>
            <IconButton icon="create-outline" onPress={() => setEditingPrep(prep)} label={t('training.prepEdit')} />
            <IconButton icon="add" filled onPress={() => openGoal({ id: uid(), prepId: id, area: 'balance', title: '', unit: '', target: null, higherIsBetter: true, createdAt: Date.now() })} label={t('training.addGoal')} />
          </>
        ) : null
      }
    >
      <Card tone="info" style={{ gap: space.sm }}>
        <Txt v="h2">{prep ? prepStatus(t, prep, today) : t('common.empty')}</Txt>
        {prep?.date ? <Txt v="dim">{fmtDate(prep.date)}</Txt> : null}
        <Txt v="caption">{t('training.prepIntro')}</Txt>
      </Card>

      <Section title={t('training.prepSessions')}>
        <Card style={{ gap: space.sm }}>
          <Row>
            <View style={{ flex: 1 }}>
              <Txt v="number">{sessions.week}</Txt>
              <Txt v="caption">{t('habits.thisWeekShort')}</Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="number">{sessions.total}</Txt>
              <Txt v="caption">{t('training.prepTotal')}</Txt>
            </View>
          </Row>
          {sessions.linked === 0 ? <Txt v="caption">{t('training.prepLinkHint')}</Txt> : null}
        </Card>
      </Section>

      {AREAS.map((area) => {
        const list = Object.values(goals).filter((g) => g.prepId === id && g.area === area).sort((a, b) => a.createdAt - b.createdAt);
        if (list.length === 0) return null;
        return (
          <Section key={area} title={d.training.skiAreas[area]}>
            <View style={{ gap: space.sm }}>
              {list.map((g) => {
                const series = byGoal[g.id] ?? [];
                const latest = series[series.length - 1];
                const first = series[0];
                const progress = g.target && latest ? (g.higherIsBetter ? latest.value / g.target : first && first.value !== g.target ? (first.value - latest.value) / (first.value - g.target) : 1) : null;
                return (
                  <Card key={g.id} style={{ gap: space.sm }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt style={{ flex: 1, fontWeight: '600' }}>{g.title}</Txt>
                      <IconButton icon="create-outline" size={18} onPress={() => openGoal(g)} />
                    </Row>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt v="dim">
                        {t('training.latest')}: {latest ? `${latest.value} ${g.unit} · ${fmtDate(latest.date)}` : '—'}
                      </Txt>
                      {g.target !== null ? <Txt v="caption">→ {g.target} {g.unit}</Txt> : null}
                    </Row>
                    {progress !== null ? <MiniBar value={progress} /> : null}
                    {series.length > 1 ? <LineChart height={80} points={series.map((p) => ({ label: fmtShortDate(p.date), value: p.value }))} /> : null}
                    <Button
                      small
                      kind="secondary"
                      icon="add"
                      label={t('training.logValue')}
                      onPress={() => {
                        setLogDate(todayKey());
                        setLogging(g);
                      }}
                      style={{ alignSelf: 'flex-start' }}
                    />
                  </Card>
                );
              })}
            </View>
          </Section>
        );
      })}

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing && goals[editing.id] ? t('common.edit') : t('training.addGoal')}
        footer={
          <Row>
            {editing && goals[editing.id] ? (
              <Button
                kind="danger"
                label={t('common.delete')}
                onPress={() =>
                  Alert.alert(t('common.deleteConfirmTitle'), t('common.deleteConfirmBody'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('common.delete'),
                      style: 'destructive',
                      onPress: () => {
                        const s = getState();
                        s.remove('skiEntries', ...Object.values(s.skiEntries).filter((e) => e.goalId === editing.id).map((e) => e.id));
                        s.remove('skiGoals', editing.id);
                        setEditing(null);
                      },
                    },
                  ])
                }
              />
            ) : null}
            <Button flex label={t('common.save')} onPress={saveGoal} />
          </Row>
        }
      >
        {editing ? (
          <>
            <Field label={t('training.goalTitle')} value={editing.title} onChangeText={(title) => setEditing({ ...editing, title })} error={!editing.title.trim() ? t('common.required') : null} />
            <ChipGroup<SkiArea> value={editing.area} onChange={(area) => setEditing({ ...editing, area })} options={AREAS.map((a) => ({ value: a, label: d.training.skiAreas[a] }))} />
            <Row style={{ marginTop: space.md }}>
              <Field style={{ flex: 1 }} label={t('training.goalUnit')} value={editing.unit} onChangeText={(unit) => setEditing({ ...editing, unit })} />
              <Field style={{ flex: 1 }} label={t('training.goalTarget')} value={targetText} onChangeText={setTargetText} keyboardType="decimal-pad" error={Number.isNaN(parseNum(targetText)) ? t('common.invalidNumber') : null} />
            </Row>
            <SwitchRow label={t('training.higherIsBetter')} value={editing.higherIsBetter} onChange={(higherIsBetter) => setEditing({ ...editing, higherIsBetter })} />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={!!logging} onClose={() => setLogging(null)} title={logging?.title} footer={<Button label={t('common.save')} onPress={saveEntry} disabled={parseNum(value) === null || Number.isNaN(parseNum(value))} />}>
        <Field label={`${t('training.logValue')}${logging?.unit ? ` (${logging.unit})` : ''}`} value={value} onChangeText={setValue} keyboardType="decimal-pad" error={Number.isNaN(parseNum(value)) ? t('common.invalidNumber') : null} />
        <DateField label={t('common.date')} value={logDate} onChange={setLogDate} min={firstEditableDay()} max={todayKey()} />
        <Field label={t('common.note')} value={note} onChangeText={setNote} />
        <Txt v="caption" color={c.textFaint}>
          {t('progress.disclaimer')}
        </Txt>
      </Sheet>
      <SheetPresence item={editingPrep}>
        {(item) => (
          <PrepSheet
            key={item.id}
            prep={item}
            onClose={() => setEditingPrep(null)}
            footerExtra={<Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={removePrep} style={{ marginBottom: space.sm }} />}
          />
        )}
      </SheetPresence>
    </Screen>
  );
}
