import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { MoneyField, StatBlock, useBillPaid, useFinance, useRateLabel, useFmtMoney } from '@/components/money';
import { Button, Card, Field, ListRow, Screen, Section, Txt } from '@/components/ui';
import { todayKey } from '@/lib/dates';
import { accountBalance, billMonthly, convert, endOfMonth, goalStatus, monthTotals, netWorth, parseMoney, previousMonth, reviewDue, saveReview, updateBalance } from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function ReviewScreen() {
  const fmtMoney = useFmtMoney();
  const params = useLocalSearchParams<{ month?: string }>();
  const { t, d, fmtMonth, fmtDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const reviews = useStore((s) => s.reviews);
  const display = useStore((s) => s.settings.displayCurrency);
  const rateLabel = useRateLabel();
  const paidIn = useBillPaid();
  const today = todayKey();
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : (reviewDue(today, reviews) ?? today.slice(0, 7));
  const end = endOfMonth(month);
  const date = end < today ? end : today;
  const existing = reviews[month];
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [savedBalances, setSavedBalances] = useState(false);
  const [note, setNote] = useState(existing?.note ?? '');
  const [saved, setSaved] = useState(false);

  const accounts = Object.values(finance.accounts)
    .filter((a) => !a.archived)
    .sort((a, b) => (a.kind === b.kind ? a.order - b.order : a.kind === 'asset' ? -1 : 1));
  const totals = monthTotals(finance, month, display);
  const nw = netWorth(finance, date, display);
  const prevEnd = endOfMonth(previousMonth(`${month}-15`));
  const prev = netWorth(finance, prevEnd, display);
  const bills = Object.values(finance.bills).filter((b) => b.active);
  const goals = Object.values(finance.goals).filter((g) => !g.archived);
  const limitNames = [...nw.stale, ...nw.unknown].map((id) => finance.accounts[id]?.name).filter(Boolean);
  const limited = limitNames.length > 0 || nw.missing.length > 0;
  const parsed = Object.entries(inputs).map(([id, text]) => [id, parseMoney(text)] as const);
  const ready = parsed.filter(([, v]) => v !== null && !Number.isNaN(v) && v >= 0) as [string, number][];
  let billsMonthly: number | null = 0;
  for (const b of bills) {
    const v = convert(billMonthly(b), b.currency, display, finance.fxRates, date);
    billsMonthly = v && billsMonthly !== null ? billsMonthly + v.value : null;
  }

  const saveBalances = () => {
    for (const [id, amount] of ready) updateBalance(id, amount, date, d.wealth.review);
    setInputs({});
    setSavedBalances(true);
  };

  return (
    <Screen back title={`${t('wealth.review')} · ${fmtMonth(month)}`} footer={<Button label={saved ? t('wealth.reviewScreen.saved') : limited ? t('wealth.reviewScreen.saveWithLimits') : t('wealth.reviewScreen.save')} icon={saved ? 'checkmark' : undefined} onPress={() => { saveReview(month, note.trim(), display); setSaved(true); }} />}>
      <Txt style={{ marginTop: space.sm }}>{t('wealth.reviewScreen.intro')}</Txt>

      <Section title={t('wealth.reviewScreen.balances')} icon="wallet" color={c.accent}>
        <Txt v="caption" style={{ marginBottom: space.md }}>
          {t('wealth.reviewScreen.balancesHint')}
        </Txt>
        {accounts.map((a) => {
          const bal = accountBalance(a, finance, date);
          return (
            <View key={a.id}>
              <Txt v="caption" color={a.kind === 'liability' ? c.danger : c.text}>
                {a.name} · {bal.known ? fmtMoney(bal.amount, a.currency) : t('wealth.notSet')}
                {bal.asOf ? ` · ${fmtDate(bal.asOf)}` : ''}
              </Txt>
              <MoneyField
                label={a.kind === 'liability' ? t('wealth.account.owed') : t('wealth.account.balance')}
                value={inputs[a.id] ?? ''}
                onChange={(v) => {
                  setSavedBalances(false);
                  setInputs((m) => ({ ...m, [a.id]: v }));
                }}
                currency={a.currency}
              />
            </View>
          );
        })}
        <Button kind="secondary" icon={savedBalances ? 'checkmark' : 'save-outline'} label={savedBalances ? t('wealth.reviewScreen.saved') : t('wealth.reviewScreen.saveBalances')} onPress={saveBalances} disabled={ready.length === 0} />
      </Section>

      <Section title={t('wealth.reviewScreen.incomeExpense')} icon="swap-horizontal" color={c.info}>
        <Card style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg }}>
          <StatBlock label={t('wealth.txn.income')} value={totals.income !== null ? fmtMoney(totals.income, display) : '—'} color={c.success} />
          <StatBlock label={t('wealth.txn.expense')} value={totals.expense !== null ? fmtMoney(totals.expense, display) : '—'} color={c.danger} />
          <StatBlock
            label={t('wealth.savingsRate', { month: fmtMonth(month) })}
            value={totals.savingsRate !== null ? `${Math.round(totals.savingsRate * 100)}%` : '—'}
            sub={totals.savingsRate === null ? t('wealth.savingsRateNone') : undefined}
          />
        </Card>
        <ListRow title={t('wealth.money')} onPress={() => router.push('/wealth/money')} />
      </Section>

      <Section title={t('wealth.bills')} icon="repeat" color={c.focus}>
        <Card list>
          {bills.length === 0 ? (
            <View style={{ paddingVertical: space.md }}>
              <Txt v="caption">{t('wealth.bill.empty')}</Txt>
            </View>
          ) : (
            bills.map((b) => (
              <View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: space.md }}>
                <Txt style={{ flex: 1 }} numberOfLines={1}>
                  {b.name}
                </Txt>
                <Txt v="caption" color={paidIn(b, month) ? c.success : undefined}>
                  {fmtMoney(b.amount, b.currency)}
                  {paidIn(b, month) ? ` · ${t('wealth.bill.paid')}` : ''}
                </Txt>
              </View>
            ))
          )}
        </Card>
        {billsMonthly ? (
          <Txt v="caption" style={{ marginTop: space.sm }}>
            {t('wealth.bill.monthlyTotal')}: {fmtMoney(billsMonthly, display)}
          </Txt>
        ) : null}
        <ListRow title={t('wealth.bills')} onPress={() => router.push('/wealth/bills')} />
      </Section>

      <Section title={t('wealth.goals')} icon="flag" color={c.wealth}>
        {goals.length === 0 ? <Txt v="caption">{t('wealth.noGoals')}</Txt> : null}
        <View style={{ gap: space.md }}>
          {goals.map((g) => {
            const st = goalStatus(g, finance.goalEntries, today);
            return (
              <Card key={g.id} onPress={() => router.push(`/wealth/goal/${g.id}`)} style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt style={{ flex: 1 }}>{g.name}</Txt>
                  <Txt v="caption">{t('wealth.goal.record')} ›</Txt>
                </View>
                <MiniBar value={st.ratio} color={c.wealth} />
                <Txt v="caption">
                  {fmtMoney(st.saved, g.currency)} / {fmtMoney(g.target, g.currency)}
                </Txt>
              </Card>
            );
          })}
        </View>
      </Section>

      <Section title={t('wealth.reviewScreen.compare')} icon="git-compare" color={c.accent}>
        <Card style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg }}>
          <StatBlock label={`${t('wealth.reviewScreen.previous')} (${fmtDate(prevEnd)})`} value={prev.net !== null && prev.accounts > 0 ? fmtMoney(prev.net, display) : '—'} />
          <StatBlock label={`${t('wealth.reviewScreen.now')} (${fmtDate(date)})`} value={nw.net !== null ? fmtMoney(nw.net, display) : '—'} />
          {prev.net !== null && nw.net !== null && prev.accounts > 0 ? (
            <StatBlock label={t('wealth.reviewScreen.compare')} value={fmtMoney(nw.net - prev.net, display, true)} color={nw.net >= prev.net ? c.success : c.danger} />
          ) : null}
        </Card>
        {nw.rates.map((r) => (
          <Txt key={r.currency} v="caption" style={{ marginTop: space.sm }}>
            {rateLabel(r)}
          </Txt>
        ))}
      </Section>

      <Section title={t('wealth.reviewScreen.limits')} icon={limited ? 'warning' : 'checkmark-circle'} color={limited ? c.warning : c.success}>
        {limitNames.length > 0 ? <Txt>{t('wealth.reviewScreen.staleList', { names: limitNames.join(', ') })}</Txt> : null}
        {nw.missing.length > 0 ? <Txt>{t('wealth.reviewScreen.missingRates', { currencies: nw.missing.join(', ') })}</Txt> : null}
        {!limited ? <Txt>{t('wealth.reviewScreen.complete')}</Txt> : null}
      </Section>

      <Section title={t('wealth.reviewScreen.note')}>
        <Field value={note} onChangeText={setNote} multiline />
      </Section>

      {Object.keys(reviews).length > 0 ? (
        <Section title={t('wealth.reviewScreen.past')}>
          <Card list>
            {Object.values(reviews)
              .sort((a, b) => b.month.localeCompare(a.month))
              .map((r) => (
                <ListRow
                  key={r.id}
                  title={fmtMonth(r.month)}
                  subtitle={[
                    r.netWorth !== null ? t('wealth.reviewScreen.snapshot', { value: fmtMoney(r.netWorth, r.currency) }) : null,
                    r.staleAccounts.length || r.missingRates.length ? t('wealth.reviewScreen.snapshotLimited') : null,
                    r.note,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={() => router.setParams({ month: r.month })}
                />
              ))}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
