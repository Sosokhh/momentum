import assert from 'node:assert/strict';

import { buildBackup, parseBackup } from '@/lib/backup';
import { addDays, addMonths, todayKey, uid } from '@/lib/dates';
import {
  accountBalance,
  addGoalEntry,
  advanceDate,
  convert,
  fmtMoney,
  goalStatus,
  goalTotals,
  monthTotals,
  netWorth,
  netWorthSeries,
  parseMoney,
  recordBillPayment,
  saveReview,
  updateBalance,
} from '@/lib/finance';
import { getState } from '@/lib/store';
import type { Account, Bill, Currency, SavingsGoal, Txn } from '@/lib/types';

const results: string[] = [];
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}\n     ${(e as Error).message.split('\n').join('\n     ')}`);
    process.exitCode = 1;
  }
}

const today = todayKey();
const s = () => getState();
let order = 0;

function account(name: string, kind: Account['kind'], category: string, currency: Currency): Account {
  const a: Account = { id: uid(), kind, category, name, currency, notes: '', archived: false, order: order++, createdAt: Date.now() };
  s().put('accounts', a);
  return a;
}

function txn(partial: Partial<Txn> & Pick<Txn, 'kind' | 'amount' | 'currency'>): Txn {
  const t: Txn = { id: uid(), date: today, accountId: null, toAccountId: null, toAmount: null, category: '', note: '', billId: null, createdAt: Date.now(), ...partial };
  s().put('txns', t);
  return t;
}

function rate(currency: 'USD' | 'EUR', gel: number, date: string) {
  s().put('fxRates', { id: uid(), currency, gel, date, note: '', createdAt: Date.now() });
}

async function main() {
  await test('money parses to minor units and formats per currency', () => {
    assert.equal(parseMoney('1 234,5'), 123450);
    assert.equal(parseMoney('10.05'), 1005);
    assert.equal(parseMoney(''), null);
    assert.ok(Number.isNaN(parseMoney('12.345')));
    assert.equal(fmtMoney(123450, 'GEL'), '1 234.50 ₾');
    assert.equal(fmtMoney(-5000, 'USD'), '−$50');
    assert.equal(fmtMoney(700, 'EUR', true), '+€7');
  });

  const bank = account('TBC', 'asset', 'bank', 'GEL');
  const savings = account('Savings', 'asset', 'savings', 'GEL');
  const usd = account('USD cash', 'asset', 'cash', 'USD');
  const card = account('Card', 'liability', 'credit', 'GEL');

  await test('without a rate, foreign balances stay separate and no total is invented', () => {
    updateBalance(bank.id, 100000, addDays(today, -40));
    updateBalance(usd.id, 50000, today);
    const nw = netWorth(s(), today, 'GEL');
    assert.equal(nw.net, null);
    assert.deepEqual(nw.missing, ['USD']);
    assert.equal(nw.perCurrency.GEL.assets, 100000);
    assert.equal(nw.perCurrency.USD.assets, 50000);
    assert.ok(nw.stale.includes(bank.id));
  });

  await test('an entered rate converts and is reported with its date; future rates are never used for today', () => {
    rate('USD', 2.7, addDays(today, 3));
    assert.equal(netWorth(s(), today, 'GEL').net, null);
    rate('USD', 2.68, today);
    const nw = netWorth(s(), today, 'GEL');
    assert.equal(nw.net, 100000 + 134000);
    assert.deepEqual(nw.rates.map((r) => [r.currency, r.gel, r.date]), [['USD', 2.68, today]]);
    rate('EUR', 2.9, today);
    assert.equal(convert(10000, 'EUR', 'USD', s().fxRates, today)!.value, Math.round((10000 * 2.9) / 2.68));
    assert.equal(netWorth(s(), today, 'USD').net, Math.round(100000 / 2.68) + 50000);
  });

  await test('a transfer between own accounts moves money without changing net worth', () => {
    const before = netWorth(s(), today, 'GEL').net;
    txn({ kind: 'transfer', amount: 40000, currency: 'GEL', accountId: bank.id, toAccountId: savings.id });
    assert.equal(accountBalance(bank, s(), today).amount, 60000);
    assert.equal(accountBalance(savings, s(), today).amount, 40000);
    assert.equal(netWorth(s(), today, 'GEL').net, before);
    assert.equal(monthTotals(s(), today.slice(0, 7), 'GEL').count, 0);
  });

  await test('debt updates and a card payment change liabilities, not net worth twice', () => {
    updateBalance(card.id, 50000, addDays(today, -10));
    const before = netWorth(s(), today, 'GEL');
    assert.equal(before.liabilities, 50000);
    txn({ kind: 'transfer', amount: 20000, currency: 'GEL', accountId: bank.id, toAccountId: card.id });
    const after = netWorth(s(), today, 'GEL');
    assert.equal(after.liabilities, 30000);
    assert.equal(after.net, before.net);
    txn({ kind: 'expense', amount: 5000, currency: 'GEL', accountId: card.id });
    assert.equal(netWorth(s(), today, 'GEL').liabilities, 35000);
    updateBalance(card.id, 31000, today);
    assert.equal(netWorth(s(), today, 'GEL').liabilities, 31000);
    assert.equal(netWorth(s(), addDays(today, -5), 'GEL').liabilities, 50000);
  });

  await test('income after a balance update counts once; a newer manual balance replaces it', () => {
    txn({ kind: 'income', amount: 300000, currency: 'GEL', accountId: bank.id, category: 'salary' });
    assert.equal(accountBalance(bank, s(), today).amount, 60000 - 20000 + 300000);
    updateBalance(bank.id, 330000, today);
    assert.equal(accountBalance(bank, s(), today).amount, 330000);
  });

  await test('savings rate uses income and expenses only, and needs income', () => {
    const m = monthTotals(s(), today.slice(0, 7), 'GEL');
    assert.equal(m.income, 300000);
    assert.equal(m.expense, 5000);
    assert.equal(m.savingsRate, (300000 - 5000) / 300000);
    assert.equal(monthTotals(s(), '1999-01', 'GEL').savingsRate, null);
  });

  await test('goal contributions and withdrawals track progress without touching net worth', () => {
    const goal: SavingsGoal = {
      id: uid(),
      name: 'Emergency',
      kind: 'emergency',
      target: 600000,
      currency: 'GEL',
      targetDate: addDays(today, 182),
      monthly: 50000,
      accountId: savings.id,
      notes: '',
      archived: false,
      order: 0,
      createdAt: Date.now(),
    };
    s().put('goals', goal);
    const before = netWorth(s(), today, 'GEL').net;
    addGoalEntry(goal.id, 150000, today);
    addGoalEntry(goal.id, -30000, today, 'repair');
    const st = goalStatus(goal, s().goalEntries, today);
    assert.equal(st.saved, 120000);
    assert.equal(st.remaining, 480000);
    assert.equal(st.ratio, 0.2);
    assert.equal(st.monthsLeft, 6);
    assert.equal(st.requiredMonthly, Math.ceil(480000 / st.monthsLeft!));
    assert.equal(st.projectedDate, addMonths(today, 10));
    assert.equal(netWorth(s(), today, 'GEL').net, before);
    assert.equal(goalTotals(s(), today, 'GEL').saved, 120000);
  });

  await test('history keeps earlier valuations and the monthly review records its limits', () => {
    const series = netWorthSeries(s(), addDays(today, -60), today, 'GEL');
    assert.ok(series.length >= 2);
    assert.equal(series[series.length - 1].date, today);
    assert.equal(series[series.length - 1].value, netWorth(s(), today, 'GEL').net);
    assert.equal(series[0].date >= addDays(today, -40), true);
    const review = saveReview(today.slice(0, 7), 'ok', 'GEL');
    assert.equal(review.netWorth, netWorth(s(), today, 'GEL').net);
    assert.ok(review.rates.some((r) => r.currency === 'USD' && r.gel === 2.68));
    assert.ok(Array.isArray(review.staleAccounts));
    assert.ok(s().reviews[today.slice(0, 7)]);
  });

  await test('paying a bill records an expense and moves the due date, clamping month ends', () => {
    assert.equal(advanceDate('2026-01-31', 'monthly'), '2026-02-28');
    assert.equal(advanceDate('2026-03-15', 'yearly'), '2027-03-15');
    const bill: Bill = { id: uid(), name: 'Netflix', kind: 'subscription', amount: 2500, currency: 'GEL', cadence: 'monthly', nextDate: today, accountId: bank.id, active: true, notes: '', createdAt: Date.now() };
    s().put('bills', bill);
    const t = recordBillPayment(bill, today);
    assert.equal(t.kind, 'expense');
    assert.equal(s().bills[bill.id].nextDate, advanceDate(today, 'monthly'));
  });

  await test('backup restores every finance record; older backups without them still load', () => {
    const backup = buildBackup();
    const parsed = parseBackup(JSON.stringify(backup))!;
    for (const name of ['accounts', 'balances', 'txns', 'fxRates', 'goals', 'goalEntries', 'bills', 'reviews'] as const) {
      assert.deepEqual(Object.keys(parsed.collections[name]).sort(), Object.keys(s()[name]).sort(), name);
    }
    s().replaceAll(parsed.collections, parsed.settings);
    assert.equal(netWorth(s(), today, 'GEL').net, netWorth(parsed.collections, today, 'GEL').net);
    const old = { ...backup, collections: { ...backup.collections } } as Record<string, unknown> & { collections: Record<string, unknown> };
    for (const name of ['accounts', 'balances', 'txns', 'fxRates', 'goals', 'goalEntries', 'bills', 'reviews']) delete old.collections[name];
    const legacy = parseBackup(JSON.stringify(old));
    assert.ok(legacy);
    assert.deepEqual(legacy!.collections.accounts, {});
  });

  console.log(results.join('\n'));
}

void main();
