import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AccountPicker, Converted, CurrencyPicker, MoneyField, useBillPaid, useFinance, useFmtMoney } from '@/components/money';
import { Button, Card, DateField, Empty, Field, IconBadge, IconButton, Row, Screen, Section, Segmented, Sheet, SwitchRow, Txt, SheetPresence } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { billMonthly, convert, moneyInput, parseMoney, recordBillPayment } from '@/lib/finance';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Bill, Cadence } from '@/lib/types';

function BillSheet({ initial, onClose }: { initial: Bill; onClose: () => void }) {
  const { t, d } = useI18n();
  const finance = useFinance();
  const isNew = !finance.bills[initial.id];
  const [form, setForm] = useState<Bill>(initial);
  const [amountText, setAmountText] = useState(moneyInput(isNew ? null : initial.amount));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Bill>) => setForm((f) => ({ ...f, ...patch }));
  const amount = parseMoney(amountText);
  const amountInvalid = amount === null || Number.isNaN(amount) || amount <= 0;
  const nameMissing = form.name.trim() === '';
  const accounts = Object.values(finance.accounts).filter((a) => !a.archived);

  const save = () => {
    setTried(true);
    if (amountInvalid || nameMissing) return;
    getState().put('bills', { ...form, name: form.name.trim(), notes: form.notes.trim(), amount: amount! });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={isNew ? t('wealth.bill.new') : form.name}
      footer={
        <Row>
          {!isNew ? (
            <Button
              kind="danger"
              icon="trash-outline"
              label={t('common.delete')}
              onPress={() => {
                getState().remove('bills', form.id);
                onClose();
              }}
            />
          ) : null}
          <Button flex label={t('common.save')} onPress={save} />
        </Row>
      }
    >
      <Segmented<Bill['kind']> value={form.kind} onChange={(kind) => set({ kind })} options={(['bill', 'subscription'] as const).map((k) => ({ value: k, label: d.wealth.bill.kinds[k] }))} />
      <View style={{ height: space.md }} />
      <Field label={t('common.name')} value={form.name} onChangeText={(name) => set({ name })} error={tried && nameMissing ? t('wealth.account.nameRequired') : null} />
      <CurrencyPicker value={form.currency} onChange={(currency) => set({ currency })} />
      <View style={{ height: space.md }} />
      <MoneyField label={t('common.amount')} value={amountText} onChange={setAmountText} currency={form.currency} error={tried && amountInvalid ? t('wealth.account.amountInvalid') : null} />
      <Txt v="caption" style={{ marginBottom: space.sm }}>
        {t('wealth.bill.cadence')}
      </Txt>
      <Segmented<Cadence> value={form.cadence} onChange={(cadence) => set({ cadence })} options={(['weekly', 'monthly', 'yearly'] as const).map((k) => ({ value: k, label: d.wealth.bill.cadences[k] }))} />
      <View style={{ height: space.md }} />
      <DateField label={t('wealth.bill.next')} value={form.nextDate} onChange={(nextDate) => set({ nextDate })} />
      <Txt v="caption" style={{ marginBottom: space.sm }}>
        {t('wealth.txn.account')}
      </Txt>
      <AccountPicker accounts={accounts} value={form.accountId ?? ''} onChange={(id) => set({ accountId: id || null })} noneLabel={t('wealth.txn.noAccount')} />
      <Field label={t('common.notes')} value={form.notes} onChangeText={(notes) => set({ notes })} style={{ marginTop: space.md }} />
      <SwitchRow label={t('wealth.bill.active')} value={form.active} onChange={(active) => set({ active })} />
    </Sheet>
  );
}

function blankBill(currency: Bill['currency'], nextDate: string): Bill {
  return { id: uid(), name: '', kind: 'subscription', amount: 0, currency, cadence: 'monthly', nextDate, accountId: null, active: true, notes: '', createdAt: Date.now() };
}

export default function BillsScreen() {
  const fmtMoney = useFmtMoney();
  const { t, d, fmtShortDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const display = useStore((s) => s.settings.displayCurrency);
  const paidIn = useBillPaid();
  const [editing, setEditing] = useState<Bill | null>(null);
  const today = todayKey();
  const month = today.slice(0, 7);
  const bills = Object.values(finance.bills).sort((a, b) => Number(b.active) - Number(a.active) || a.nextDate.localeCompare(b.nextDate));
  let monthly: number | null = 0;
  for (const b of bills.filter((x) => x.active)) {
    const v = convert(billMonthly(b), b.currency, display, finance.fxRates, today);
    monthly = v && monthly !== null ? monthly + v.value : null;
  }

  return (
    <Screen back title={t('wealth.bills')} right={<IconButton icon="add" filled onPress={() => setEditing(blankBill(display, today))} label={t('common.add')} />}>
      <Card bg={c.focusSoft} style={{ marginTop: space.md, gap: 2 }}>
        <Txt v="caption">{t('wealth.bill.monthlyTotal')}</Txt>
        <Txt v="h1" style={{ fontVariant: ['tabular-nums'] }}>
          {monthly !== null ? fmtMoney(monthly, display) : '—'}
        </Txt>
        <Txt v="caption">{t('wealth.bill.paidNote')}</Txt>
      </Card>
      <Section title={t('wealth.bills')}>
        <Card list>
          {bills.length === 0 ? <Empty icon="repeat" text={t('wealth.bill.empty')} /> : null}
          {bills.map((b) => {
            const paid = paidIn(b, month);
            return (
              <SwipeToDelete key={b.id} name={b.name} onDelete={() => getState().remove('bills', b.id)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: b.active ? 1 : 0.5 }}>
                <IconBadge icon={b.kind === 'subscription' ? 'repeat' : 'receipt'} color={c.focus} bg={c.focusSoft} />
                <Pressable style={{ flex: 1, gap: 2 }} onPress={() => setEditing(b)}>
                  <Txt numberOfLines={1}>{b.name}</Txt>
                  <Txt v="caption" color={paid ? c.success : undefined}>
                    {fmtMoney(b.amount, b.currency)} · {d.wealth.bill.cadences[b.cadence]} · {paid ? t('wealth.bill.paidThisMonth') : fmtShortDate(b.nextDate)}
                  </Txt>
                  <Converted amount={b.amount} currency={b.currency} date={today} rates={finance.fxRates} />
                </Pressable>
                {b.active ? <Button small kind="success" icon="checkmark" label={t('wealth.bill.paid')} onPress={() => recordBillPayment(b, today)} /> : null}
              </View>
              </SwipeToDelete>
            );
          })}
        </Card>
      </Section>
      <SheetPresence item={editing}>{(item) => <BillSheet key={item.id} initial={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
