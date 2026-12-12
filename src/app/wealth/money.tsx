import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AccountPicker, CurrencyPicker, MoneyField, useFinance, useFmtMoney } from '@/components/money';
import { Button, Card, DateField, Empty, Field, IconBadge, IconButton, Row, Screen, Section, Segmented, Sheet, Txt, type IconName, SheetPresence } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { moneyInput, monthTotals, parseMoney } from '@/lib/finance';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Txn, TxnKind } from '@/lib/types';

const KIND_ICONS: Record<TxnKind, IconName> = { income: 'arrow-down', expense: 'arrow-up', transfer: 'swap-horizontal' };

function TxnSheet({ initial, onClose }: { initial: Txn; onClose: () => void }) {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const isNew = !finance.txns[initial.id];
  const [form, setForm] = useState<Txn>(initial);
  const [amountText, setAmountText] = useState(moneyInput(isNew ? null : initial.amount));
  const [toText, setToText] = useState(moneyInput(initial.toAmount));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Txn>) => setForm((f) => ({ ...f, ...patch }));
  const accounts = Object.values(finance.accounts).filter((a) => !a.archived || a.id === form.accountId || a.id === form.toAccountId);
  const from = form.accountId ? finance.accounts[form.accountId] : undefined;
  const to = form.toAccountId ? finance.accounts[form.toAccountId] : undefined;
  const crossCurrency = form.kind === 'transfer' && !!from && !!to && from.currency !== to.currency;
  const amount = parseMoney(amountText);
  const toAmount = parseMoney(toText);
  const amountInvalid = amount === null || Number.isNaN(amount) || amount <= 0;
  const toInvalid = crossCurrency && (toAmount === null || Number.isNaN(toAmount) || toAmount <= 0);
  const transferInvalid = form.kind === 'transfer' && (!from || !to || from.id === to.id);

  const pickFrom = (id: string) => {
    const account = finance.accounts[id];
    set({ accountId: id || null, currency: account ? account.currency : form.currency });
  };

  const save = () => {
    setTried(true);
    if (amountInvalid || toInvalid || transferInvalid) return;
    getState().put('txns', {
      ...form,
      amount: amount!,
      toAccountId: form.kind === 'transfer' ? form.toAccountId : null,
      toAmount: crossCurrency ? toAmount : null,
      category: form.category.trim(),
      note: form.note.trim(),
    });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={isNew ? t('wealth.txn.title') : d.wealth.txn.kinds[form.kind]}
      footer={
        <Row>
          {!isNew ? (
            <Button
              kind="danger"
              icon="trash-outline"
              label={t('common.delete')}
              onPress={() => {
                getState().remove('txns', form.id);
                onClose();
              }}
            />
          ) : null}
          <Button flex label={t('common.save')} onPress={save} />
        </Row>
      }
    >
      <Segmented<TxnKind>
        value={form.kind}
        onChange={(kind) => set({ kind })}
        options={(['expense', 'income', 'transfer'] as const).map((k) => ({ value: k, label: d.wealth.txn.kinds[k] }))}
      />
      <View style={{ height: space.md }} />
      {form.kind === 'transfer' ? (
        <>
          <Txt v="caption" style={{ marginBottom: space.sm }}>
            {t('wealth.txn.from')}
          </Txt>
          <AccountPicker accounts={accounts} value={form.accountId ?? ''} onChange={pickFrom} />
          <Txt v="caption" style={{ marginVertical: space.sm }}>
            {t('wealth.txn.to')}
          </Txt>
          <AccountPicker accounts={accounts.filter((a) => a.id !== form.accountId)} value={form.toAccountId ?? ''} onChange={(id) => set({ toAccountId: id || null })} />
          {tried && transferInvalid ? (
            <Txt v="caption" color={c.danger} style={{ marginTop: space.sm }}>
              {t('wealth.txn.needAccounts')}
            </Txt>
          ) : null}
          <Txt v="caption" style={{ marginVertical: space.md }}>
            {t('wealth.txn.transferNote')}
          </Txt>
        </>
      ) : (
        <>
          <Txt v="caption" style={{ marginBottom: space.sm }}>
            {t('wealth.txn.account')}
          </Txt>
          <AccountPicker accounts={accounts} value={form.accountId ?? ''} onChange={pickFrom} noneLabel={t('wealth.txn.noAccount')} />
          <View style={{ height: space.md }} />
        </>
      )}
      {!from ? (
        <>
          <CurrencyPicker value={form.currency} onChange={(currency) => set({ currency })} />
          <View style={{ height: space.md }} />
        </>
      ) : null}
      <MoneyField label={t('common.amount')} value={amountText} onChange={setAmountText} currency={form.currency} error={tried && amountInvalid ? t('wealth.account.amountInvalid') : null} />
      {crossCurrency && to ? (
        <MoneyField label={t('wealth.txn.received', { currency: to.currency })} value={toText} onChange={setToText} currency={to.currency} error={tried && toInvalid ? t('wealth.account.amountInvalid') : null} />
      ) : null}
      <DateField label={t('common.date')} value={form.date} onChange={(date) => set({ date })} />
      {form.kind !== 'transfer' ? <Field label={t('wealth.txn.category')} value={form.category} onChangeText={(category) => set({ category })} /> : null}
      <Field label={t('common.note')} value={form.note} onChangeText={(note) => set({ note })} style={{ marginBottom: 0 }} />
    </Sheet>
  );
}

function blankTxn(): Txn {
  return { id: uid(), kind: 'expense', date: todayKey(), amount: 0, currency: getState().settings.displayCurrency, accountId: null, toAccountId: null, toAmount: null, category: '', note: '', billId: null, createdAt: Date.now() };
}

export default function MoneyScreen() {
  const fmtMoney = useFmtMoney();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const { t, d, fmtMonth, fmtShortDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const display = useStore((s) => s.settings.displayCurrency);
  const [editing, setEditing] = useState<Txn | null>(() => (add ? blankTxn() : null));
  const list = Object.values(finance.txns).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const months = [...new Set(list.map((x) => x.date.slice(0, 7)))];
  const colors: Record<TxnKind, [string, string]> = { income: [c.success, c.successSoft], expense: [c.danger, c.dangerSoft], transfer: [c.info, c.infoSoft] };

  return (
    <Screen back title={t('wealth.money')} right={<IconButton icon="add" filled onPress={() => setEditing(blankTxn())} label={t('common.add')} />}>
      {list.length === 0 ? (
        <Card style={{ marginTop: space.md }}>
          <Empty icon="swap-horizontal" text={t('wealth.txn.empty')} />
        </Card>
      ) : null}
      {months.map((month, i) => {
        const totals = monthTotals(finance, month, display);
        return (
          <Section key={month} title={fmtMonth(month)} style={i === 0 ? { marginTop: space.md } : undefined}>
            <Card style={{ flexDirection: 'row', gap: space.md, marginBottom: space.md }}>
              <View style={{ flex: 1 }}>
                <Txt v="caption">{t('wealth.txn.income')}</Txt>
                <Txt v="h3" color={c.success}>
                  {totals.income !== null ? fmtMoney(totals.income, display) : '—'}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="caption">{t('wealth.txn.expense')}</Txt>
                <Txt v="h3" color={c.danger}>
                  {totals.expense !== null ? fmtMoney(totals.expense, display) : '—'}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="caption">{t('wealth.txn.net')}</Txt>
                <Txt v="h3">{totals.income !== null && totals.expense !== null ? fmtMoney(totals.income - totals.expense, display, true) : '—'}</Txt>
              </View>
            </Card>
            <Card list>
              {list
                .filter((x) => x.date.startsWith(month))
                .map((x) => {
                  const fromName = x.accountId ? finance.accounts[x.accountId]?.name : null;
                  const toName = x.toAccountId ? finance.accounts[x.toAccountId]?.name : null;
                  const [color, bg] = colors[x.kind];
                  return (
                    <SwipeToDelete key={x.id} name={x.note || x.category || d.wealth.txn.kinds[x.kind]} onDelete={() => getState().remove('txns', x.id)}>
                    <Pressable onPress={() => setEditing(x)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}>
                      <IconBadge icon={KIND_ICONS[x.kind]} color={color} bg={bg} />
                      <View style={{ flex: 1 }}>
                        <Txt numberOfLines={1}>{x.note || x.category || d.wealth.txn.kinds[x.kind]}</Txt>
                        <Txt v="caption" numberOfLines={1}>
                          {[fmtShortDate(x.date), x.kind === 'transfer' ? `${fromName ?? '?'} → ${toName ?? '?'}` : fromName].filter(Boolean).join(' · ')}
                        </Txt>
                      </View>
                      <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={x.kind === 'income' ? c.success : x.kind === 'expense' ? c.text : c.textDim}>
                        {fmtMoney(x.kind === 'expense' ? -x.amount : x.amount, x.currency, x.kind === 'income')}
                      </Txt>
                    </Pressable>
                    </SwipeToDelete>
                  );
                })}
            </Card>
          </Section>
        );
      })}
      <SheetPresence item={editing}>{(item) => <TxnSheet key={item.id} initial={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
