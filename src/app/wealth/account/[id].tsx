import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { FormDateRow, FormGroup, FormInput, FormPicker, FormRow, FormSwitch } from '@/components/form';
import { Converted, leaveWealth, useCategoryLabel, useFinance, useFmtMoney } from '@/components/money';
import { Button, Card, IconButton, Screen, Section, Txt } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { accountBalance, deleteAccount, parseMoney, updateBalance } from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { getState } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { ASSET_CATEGORIES, CURRENCIES, LIABILITY_CATEGORIES, type Account, type AccountKind, type Currency } from '@/lib/types';

export default function AccountEditor() {
  const fmtMoney = useFmtMoney();
  const { id, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: AccountKind }>();
  const { t, fmtDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const categoryLabel = useCategoryLabel();
  const existing = id !== 'new' ? finance.accounts[id] : undefined;
  const today = todayKey();
  const [form, setForm] = useState<Account>(
    () =>
      existing ?? {
        id: uid(),
        kind: kindParam === 'liability' ? 'liability' : 'asset',
        category: kindParam === 'liability' ? 'loan' : 'bank',
        name: '',
        currency: 'GEL',
        notes: '',
        archived: false,
        order: Object.keys(finance.accounts).length,
        createdAt: Date.now(),
      },
  );
  const presets: string[] = form.kind === 'asset' ? ASSET_CATEGORIES : LIABILITY_CATEGORIES;
  const [custom, setCustom] = useState(existing && !presets.includes(existing.category) ? existing.category : '');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Account>) => setForm((f) => ({ ...f, ...patch }));
  const amount = parseMoney(amountText);
  const amountInvalid = amount !== null && (Number.isNaN(amount) || amount < 0);
  const nameMissing = form.name.trim() === '';
  const debt = form.kind === 'liability';
  const balance = existing ? accountBalance(existing, finance, today) : null;
  const entries = Object.values(finance.balances)
    .filter((b) => b.accountId === form.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const records = Object.values(finance.txns)
    .filter((x) => x.accountId === form.id || x.toAccountId === form.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, 10);

  const save = () => {
    setTried(true);
    if (nameMissing || (!existing && amountInvalid)) return;
    getState().put('accounts', { ...form, name: form.name.trim(), category: custom.trim() || form.category, notes: form.notes.trim() });
    if (!existing && amount !== null) updateBalance(form.id, amount, date, note.trim());
    leaveWealth();
  };

  const saveBalance = () => {
    setTried(true);
    if (amount === null || amountInvalid) return;
    updateBalance(form.id, amount, date, note.trim());
    setAmountText('');
    setNote('');
    setTried(false);
  };

  const remove = () =>
    Alert.alert(t('wealth.account.delete'), t('wealth.account.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteAccount(form.id);
          leaveWealth();
        },
      },
    ]);

  return (
    <Screen
      back
      title={existing ? existing.name : debt ? t('wealth.account.newLiability') : t('wealth.account.newAsset')}
      right={existing ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} label={t('wealth.account.delete')} /> : null}
      footer={<Button label={t('common.save')} onPress={save} />}
    >
      {existing && balance ? (
        <Card bg={debt ? c.dangerSoft : c.successSoft} style={{ gap: space.xs }}>
          <Txt v="caption">{debt ? t('wealth.account.owed') : t('wealth.account.current')}</Txt>
          <Txt v="h1" color={debt ? c.danger : c.text} style={{ fontVariant: ['tabular-nums'] }}>
            {balance.known ? fmtMoney(balance.amount, form.currency) : '—'}
          </Txt>
          {balance.known ? <Converted amount={balance.amount} currency={form.currency} date={today} rates={finance.fxRates} /> : null}
          {balance.asOf ? <Txt v="caption">{t('wealth.updated', { date: fmtDate(balance.asOf) })}</Txt> : null}
        </Card>
      ) : null}

      <FormGroup title={existing ? t('wealth.account.update') : undefined} footer={existing ? t('wealth.account.updateHint') : undefined} style={existing ? undefined : { marginTop: 0 }}>
        <FormInput
          label={`${debt ? t('wealth.account.owed') : t('wealth.account.balance')} (${form.currency})`}
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="decimal-pad"
          placeholder="0"
          error={tried && amountInvalid ? t('wealth.account.amountInvalid') : null}
        />
        <FormDateRow label={t('wealth.account.valuationDate')} value={date} onChange={setDate} />
        <FormInput label={t('common.note')} value={note} onChangeText={setNote} placeholder="—" />
        {existing ? <FormRow label={t('wealth.account.update')} icon="refresh" color={amount === null ? c.textFaint : c.accent} onPress={amount === null ? undefined : saveBalance} /> : null}
      </FormGroup>

      <FormGroup title={existing ? t('common.edit') : undefined}>
        <FormInput value={form.name} onChangeText={(name) => set({ name })} placeholder={t('common.name')} error={tried && nameMissing ? t('wealth.account.nameRequired') : null} />
        <FormPicker<string>
          label={t('wealth.account.category')}
          value={custom.trim() ? '' : form.category}
          onChange={(category) => {
            setCustom('');
            set({ category });
          }}
          options={presets.map((p) => ({ value: p, label: categoryLabel(p) }))}
        />
        <FormInput label={t('wealth.account.custom')} value={custom} onChangeText={setCustom} placeholder={t('wealth.account.customPlaceholder')} />
        <FormPicker<Currency> label={t('wealth.account.currency')} value={form.currency} onChange={(currency) => set({ currency })} options={CURRENCIES.map((x) => ({ value: x, label: x }))} />
        <FormInput label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
        {existing ? <FormSwitch label={t('wealth.account.archived')} value={form.archived} onChange={(archived) => set({ archived })} /> : null}
      </FormGroup>

      {entries.length > 0 ? (
        <Section title={t('wealth.account.entries')}>
          <Card list>
            {entries.map((b) => (
              <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                <View style={{ flex: 1 }}>
                  <Txt>{fmtDate(b.date)}</Txt>
                  {b.note ? <Txt v="caption">{b.note}</Txt> : null}
                </View>
                <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{fmtMoney(b.amount, form.currency)}</Txt>
                <IconButton icon="close" size={18} color={c.textDim} onPress={() => getState().remove('balances', b.id)} label={t('common.delete')} />
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      {records.length > 0 ? (
        <Section title={t('wealth.account.activity')}>
          <Card list>
            {records.map((x) => {
              const incoming = x.kind === 'income' || (x.kind === 'transfer' && x.toAccountId === form.id);
              const value = x.kind === 'transfer' && x.toAccountId === form.id ? (x.toAmount ?? x.amount) : x.amount;
              return (
                <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                  <View style={{ flex: 1 }}>
                    <Txt numberOfLines={1}>{x.note || x.category || t(`wealth.txn.kinds.${x.kind}`)}</Txt>
                    <Txt v="caption">
                      {fmtDate(x.date)} · {t(`wealth.txn.kinds.${x.kind}`)}
                    </Txt>
                  </View>
                  <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={incoming ? c.success : c.text}>
                    {fmtMoney(incoming ? value : -value, form.currency, true)}
                  </Txt>
                </View>
              );
            })}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
