import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { FormDateRow, FormGroup, FormInput, FormPicker, FormRow, FormSwitch } from '@/components/form';
import { leaveWealth, useFinance, useFmtMoney } from '@/components/money';
import { Button, Card, IconButton, Screen, Section, Txt } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { addGoalEntry, deleteGoal, goalStatus, moneyInput, parseMoney } from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { getState } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { CURRENCIES, GOAL_KINDS, type Currency, type SavingsGoal } from '@/lib/types';

export default function GoalEditor() {
  const fmtMoney = useFmtMoney();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const existing = id !== 'new' ? finance.goals[id] : undefined;
  const today = todayKey();
  const [form, setForm] = useState<SavingsGoal>(
    () =>
      existing ?? {
        id: uid(),
        name: '',
        kind: 'emergency',
        target: 0,
        currency: 'GEL',
        targetDate: '',
        monthly: null,
        accountId: null,
        notes: '',
        archived: false,
        order: Object.keys(finance.goals).length,
        createdAt: Date.now(),
      },
  );
  const [targetText, setTargetText] = useState(existing ? moneyInput(existing.target) : '');
  const [monthlyText, setMonthlyText] = useState(existing ? moneyInput(existing.monthly) : '');
  const [startText, setStartText] = useState('');
  const [entryText, setEntryText] = useState('');
  const [entrySign, setEntrySign] = useState<'in' | 'out'>('in');
  const [entryDate, setEntryDate] = useState(today);
  const [entryNote, setEntryNote] = useState('');
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<SavingsGoal>) => setForm((f) => ({ ...f, ...patch }));

  const target = parseMoney(targetText);
  const monthly = parseMoney(monthlyText);
  const start = parseMoney(startText);
  const entry = parseMoney(entryText);
  const targetInvalid = target === null || Number.isNaN(target) || target <= 0;
  const monthlyInvalid = monthly !== null && (Number.isNaN(monthly) || monthly < 0);
  const startInvalid = start !== null && (Number.isNaN(start) || start < 0);
  const nameMissing = form.name.trim() === '';
  const preview = { ...form, target: targetInvalid ? form.target : target!, monthly: monthlyInvalid ? null : monthly };
  const status = goalStatus(preview, finance.goalEntries, today);
  const assets = Object.values(finance.accounts).filter((a) => a.kind === 'asset' && !a.archived);
  const entries = Object.values(finance.goalEntries)
    .filter((e) => e.goalId === form.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const save = () => {
    setTried(true);
    if (nameMissing || targetInvalid || monthlyInvalid || startInvalid) return;
    getState().put('goals', { ...form, name: form.name.trim(), notes: form.notes.trim(), target: target!, monthly: monthly || null });
    if (!existing && start) addGoalEntry(form.id, start, today);
    leaveWealth();
  };

  const record = () => {
    if (entry === null || Number.isNaN(entry) || entry <= 0) return;
    addGoalEntry(form.id, entrySign === 'in' ? entry : -entry, entryDate, entryNote.trim());
    setEntryText('');
    setEntryNote('');
  };

  const remove = () =>
    Alert.alert(t('wealth.goal.delete'), t('wealth.goal.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteGoal(form.id);
          leaveWealth();
        },
      },
    ]);

  const entryValid = entry !== null && !Number.isNaN(entry) && entry > 0;

  return (
    <Screen
      back
      title={existing ? existing.name : t('wealth.goal.new')}
      right={existing ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} label={t('wealth.goal.delete')} /> : null}
      footer={<Button label={t('common.save')} onPress={save} />}
    >
      {existing ? (
        <Card bg={c.wealthSoft} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Txt v="caption">{t('wealth.goal.saved')}</Txt>
              <Txt v="h1" style={{ fontVariant: ['tabular-nums'] }}>
                {fmtMoney(status.saved, form.currency)}
              </Txt>
            </View>
            <Txt v="h1" color={c.wealth}>
              {Math.round(status.ratio * 100)}%
            </Txt>
          </View>
          <MiniBar value={status.ratio} color={c.wealth} height={10} track={c.surface} />
          <Txt v="caption">
            {t('wealth.goal.remaining')}: {fmtMoney(status.remaining, form.currency)} / {fmtMoney(preview.target, form.currency)}
          </Txt>
          {status.remaining === 0 ? (
            <Txt color={c.success}>{t('wealth.goal.reached')}</Txt>
          ) : (
            <>
              {form.targetDate ? (
                <Txt>
                  {status.monthsLeft === 0
                    ? t('wealth.goal.overdue')
                    : t('wealth.goal.needed', { amount: fmtMoney(status.requiredMonthly ?? 0, form.currency), date: fmtDate(form.targetDate) })}
                </Txt>
              ) : null}
              {status.projectedDate ? <Txt>{t('wealth.goal.projected', { date: fmtDate(status.projectedDate) })}</Txt> : null}
            </>
          )}
          <Txt v="caption">{t('wealth.goal.estimateNote')}</Txt>
        </Card>
      ) : null}

      {existing ? (
        <FormGroup title={t('wealth.goal.record')} footer={t('wealth.goal.allocationNote')}>
          <FormPicker<'in' | 'out'>
            label={t('meds.fields.kind')}
            value={entrySign}
            onChange={setEntrySign}
            options={[
              { value: 'in', label: t('wealth.goal.contribution') },
              { value: 'out', label: t('wealth.goal.withdrawal') },
            ]}
          />
          <FormInput label={`${entrySign === 'in' ? t('wealth.goal.contribution') : t('wealth.goal.withdrawal')} (${form.currency})`} value={entryText} onChangeText={setEntryText} keyboardType="decimal-pad" placeholder="0" />
          <FormDateRow label={t('common.date')} value={entryDate} onChange={setEntryDate} />
          <FormInput label={t('common.note')} value={entryNote} onChangeText={setEntryNote} placeholder="—" />
          <FormRow
            label={t('wealth.goal.record')}
            icon={entrySign === 'in' ? 'add' : 'remove'}
            color={entryValid ? c.accent : c.textFaint}
            onPress={entryValid ? record : undefined}
          />
        </FormGroup>
      ) : null}

      <FormGroup title={existing ? t('common.edit') : undefined} style={existing ? undefined : { marginTop: 0 }}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('common.name')} error={tried && nameMissing ? t('wealth.account.nameRequired') : null} />
        <FormPicker label={t('meds.fields.kind')} value={form.kind} onChange={(kind) => set({ kind, name: form.name || d.wealth.goal.kinds[kind] })} options={GOAL_KINDS.map((k) => ({ value: k, label: d.wealth.goal.kinds[k] }))} />
        <FormPicker<Currency> label={t('wealth.account.currency')} value={form.currency} onChange={(currency) => set({ currency })} options={CURRENCIES.map((x) => ({ value: x, label: x }))} />
        <FormInput label={t('wealth.goal.target')} value={targetText} onChangeText={setTargetText} keyboardType="decimal-pad" placeholder="0" error={tried && targetInvalid ? t('wealth.account.amountInvalid') : null} />
        {!existing ? <FormInput label={t('wealth.goal.saved')} value={startText} onChangeText={setStartText} keyboardType="decimal-pad" placeholder="0" error={tried && startInvalid ? t('wealth.account.amountInvalid') : null} /> : null}
        <FormDateRow label={t('wealth.goal.targetDate')} value={form.targetDate} onChange={(targetDate) => set({ targetDate })} placeholder="—" />
        <FormInput label={t('wealth.goal.monthly')} value={monthlyText} onChangeText={setMonthlyText} keyboardType="decimal-pad" placeholder="0" error={tried && monthlyInvalid ? t('wealth.account.amountInvalid') : null} />
        <FormPicker<string>
          label={t('wealth.goal.account')}
          value={form.accountId ?? ''}
          onChange={(accountId) => set({ accountId: accountId || null })}
          options={[{ value: '', label: t('wealth.goal.noAccount') }, ...assets.map((x) => ({ value: x.id, label: `${x.name} · ${x.currency}` }))]}
        />
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
        {existing ? <FormSwitch label={t('common.archive')} value={form.archived} onChange={(archived) => set({ archived })} /> : null}
      </FormGroup>

      {entries.length > 0 ? (
        <Section title={t('wealth.goal.entries')}>
          <Card list>
            {entries.map((e) => (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                <View style={{ flex: 1 }}>
                  <Txt>{fmtDate(e.date)}</Txt>
                  {e.note ? <Txt v="caption">{e.note}</Txt> : null}
                </View>
                <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={e.amount < 0 ? c.danger : c.success}>
                  {fmtMoney(e.amount, form.currency, true)}
                </Txt>
                <IconButton icon="close" size={18} color={c.textDim} onPress={() => getState().remove('goalEntries', e.id)} label={t('common.delete')} />
              </View>
            ))}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
