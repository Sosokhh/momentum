import { addDays, addMonths, diffDays, startOfMonth, todayKey, uid } from './dates';
import { getState } from './store';
import type { Account, Bill, CollectionState, Currency, DateKey, FxRate, GoalEntry, MonthReview, SavingsGoal, Txn } from './types';
import { CURRENCIES } from './types';

export type FinanceState = Pick<CollectionState, 'accounts' | 'balances' | 'txns' | 'fxRates' | 'goals' | 'goalEntries' | 'bills'>;

export const STALE_DAYS = 31;

const SYMBOL: Record<Currency, string> = { GEL: '₾', USD: '$', EUR: '€' };

export function parseMoney(text: string): number | null {
  const t = text.replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  if (!/^-?\d+(\.\d{0,2})?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}

export function moneyInput(minor: number | null | undefined): string {
  if (minor === null || minor === undefined) return '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${minor < 0 ? '-' : ''}${whole}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`;
}

export function fmtMoney(minor: number, currency: Currency, signed = false): string {
  const abs = Math.abs(Math.round(minor));
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const cents = abs % 100;
  const num = cents ? `${whole}.${String(cents).padStart(2, '0')}` : whole;
  const sign = minor < 0 ? '−' : signed && minor > 0 ? '+' : '';
  return currency === 'GEL' ? `${sign}${num} ${SYMBOL.GEL}` : `${sign}${SYMBOL[currency]}${num}`;
}

export interface RateUsed {
  currency: Exclude<Currency, 'GEL'>;
  gel: number;
  date: DateKey;
  later: boolean;
}

export function rateOn(rates: Record<string, FxRate>, currency: Exclude<Currency, 'GEL'>, date: DateKey, allowLater = false): RateUsed | null {
  let before: FxRate | null = null;
  let after: FxRate | null = null;
  for (const r of Object.values(rates)) {
    if (r.currency !== currency || !(r.gel > 0)) continue;
    if (r.date <= date) {
      if (!before || r.date > before.date || (r.date === before.date && r.createdAt > before.createdAt)) before = r;
    } else if (!after || r.date < after.date) after = r;
  }
  if (before) return { currency, gel: before.gel, date: before.date, later: false };
  if (allowLater && after) return { currency, gel: after.gel, date: after.date, later: true };
  return null;
}

export function convert(minor: number, from: Currency, to: Currency, rates: Record<string, FxRate>, date: DateKey, allowLater = false): { value: number; used: RateUsed[] } | null {
  if (from === to) return { value: minor, used: [] };
  const used: RateUsed[] = [];
  let gel = minor;
  if (from !== 'GEL') {
    const r = rateOn(rates, from, date, allowLater);
    if (!r) return null;
    used.push(r);
    gel = minor * r.gel;
  }
  if (to === 'GEL') return { value: Math.round(gel), used };
  const r = rateOn(rates, to, date, allowLater);
  if (!r) return null;
  used.push(r);
  return { value: Math.round(gel / r.gel), used };
}

function flows(txn: Txn, accountId: string): { inflow: number; outflow: number } {
  let inflow = 0;
  let outflow = 0;
  if (txn.kind === 'income' && txn.accountId === accountId) inflow += txn.amount;
  if (txn.kind === 'expense' && txn.accountId === accountId) outflow += txn.amount;
  if (txn.kind === 'transfer') {
    if (txn.accountId === accountId) outflow += txn.amount;
    if (txn.toAccountId === accountId) inflow += txn.toAmount ?? txn.amount;
  }
  return { inflow, outflow };
}

export interface AccountBalance {
  amount: number;
  asOf: DateKey | null;
  known: boolean;
}

export function accountBalance(account: Account, s: Pick<FinanceState, 'balances' | 'txns'>, date: DateKey): AccountBalance {
  let base: { date: DateKey; amount: number; createdAt: number } | null = null;
  for (const b of Object.values(s.balances)) {
    if (b.accountId !== account.id || b.date > date) continue;
    if (!base || b.date > base.date || (b.date === base.date && b.createdAt > base.createdAt)) base = b;
  }
  let amount = base?.amount ?? 0;
  let touched = false;
  for (const txn of Object.values(s.txns)) {
    if (txn.date > date) continue;
    if (base && (txn.date < base.date || (txn.date === base.date && txn.createdAt <= base.createdAt))) continue;
    const { inflow, outflow } = flows(txn, account.id);
    if (!inflow && !outflow) continue;
    touched = true;
    amount += account.kind === 'asset' ? inflow - outflow : outflow - inflow;
  }
  return { amount, asOf: base?.date ?? null, known: base !== null || touched };
}

export interface NetWorth {
  date: DateKey;
  currency: Currency;
  perCurrency: Record<Currency, { assets: number; liabilities: number }>;
  assets: number | null;
  liabilities: number | null;
  net: number | null;
  missing: Currency[];
  rates: RateUsed[];
  stale: string[];
  unknown: string[];
  accounts: number;
}

export function netWorth(s: FinanceState, date: DateKey, currency: Currency, allowLaterRates = false): NetWorth {
  const perCurrency = Object.fromEntries(CURRENCIES.map((c) => [c, { assets: 0, liabilities: 0 }])) as NetWorth['perCurrency'];
  const stale: string[] = [];
  const unknown: string[] = [];
  let accounts = 0;
  for (const account of Object.values(s.accounts)) {
    const bal = accountBalance(account, s, date);
    if (!bal.known) {
      if (!account.archived) unknown.push(account.id);
      continue;
    }
    accounts++;
    if (!account.archived && bal.asOf && diffDays(bal.asOf, date) > STALE_DAYS) stale.push(account.id);
    perCurrency[account.currency][account.kind === 'asset' ? 'assets' : 'liabilities'] += bal.amount;
  }
  let assets: number | null = 0;
  let liabilities: number | null = 0;
  const missing: Currency[] = [];
  const rates = new Map<string, RateUsed>();
  for (const c of CURRENCIES) {
    const { assets: a, liabilities: l } = perCurrency[c];
    if (!a && !l) continue;
    const ca = convert(a, c, currency, s.fxRates, date, allowLaterRates);
    const cl = convert(l, c, currency, s.fxRates, date, allowLaterRates);
    if (!ca || !cl) {
      missing.push(c);
      continue;
    }
    for (const r of [...ca.used, ...cl.used]) rates.set(r.currency, r);
    assets += ca.value;
    liabilities += cl.value;
  }
  if (missing.length) {
    assets = null;
    liabilities = null;
  }
  return {
    date,
    currency,
    perCurrency,
    assets,
    liabilities,
    net: assets === null || liabilities === null ? null : assets - liabilities,
    missing,
    rates: [...rates.values()],
    stale,
    unknown,
    accounts,
  };
}

export type SeriesRange = '30d' | '3m' | '6m' | '1y' | 'all';

export function firstRecordDate(s: FinanceState): DateKey | null {
  let first: DateKey | null = null;
  for (const b of Object.values(s.balances)) if (!first || b.date < first) first = b.date;
  for (const t of Object.values(s.txns)) if (t.accountId && (!first || t.date < first)) first = t.date;
  return first;
}

export function rangeStart(range: SeriesRange, today: DateKey, s: FinanceState): DateKey {
  if (range === '30d') return addDays(today, -29);
  if (range === '3m') return addMonths(today, -3);
  if (range === '6m') return addMonths(today, -6);
  if (range === '1y') return addMonths(today, -12);
  return firstRecordDate(s) ?? today;
}

export function netWorthSeries(s: FinanceState, from: DateKey, to: DateKey, currency: Currency, maxPoints = 40): { date: DateKey; value: number | null }[] {
  const span = Math.max(0, diffDays(from, to));
  const steps = Math.min(span, maxPoints - 1);
  const dates = new Set<DateKey>();
  for (let i = 0; i <= steps; i++) dates.add(addDays(from, steps === 0 ? 0 : Math.round((span * i) / steps)));
  dates.add(to);
  const first = firstRecordDate(s);
  return [...dates]
    .sort()
    .filter((d) => first !== null && d >= first)
    .map((date) => ({ date, value: netWorth(s, date, currency, true).net }));
}

export function goalSaved(goal: SavingsGoal, entries: Record<string, GoalEntry>, upTo?: DateKey): number {
  let sum = 0;
  for (const e of Object.values(entries)) if (e.goalId === goal.id && (!upTo || e.date <= upTo)) sum += e.amount;
  return sum;
}

export function monthsUntil(today: DateKey, target: DateKey): number {
  const days = diffDays(today, target);
  if (days <= 0) return 0;
  return Math.max(1, Math.ceil(days / 30.4375));
}

export interface GoalStatus {
  saved: number;
  remaining: number;
  ratio: number;
  monthsLeft: number | null;
  requiredMonthly: number | null;
  projectedDate: DateKey | null;
}

export function goalStatus(goal: SavingsGoal, entries: Record<string, GoalEntry>, today: DateKey): GoalStatus {
  const saved = goalSaved(goal, entries);
  const remaining = Math.max(0, goal.target - saved);
  const ratio = goal.target > 0 ? Math.min(1, Math.max(0, saved / goal.target)) : 0;
  const monthsLeft = goal.targetDate ? monthsUntil(today, goal.targetDate) : null;
  const requiredMonthly = remaining === 0 ? 0 : monthsLeft ? Math.ceil(remaining / monthsLeft) : null;
  const projectedDate = remaining === 0 ? today : goal.monthly && goal.monthly > 0 ? addMonths(today, Math.ceil(remaining / goal.monthly)) : null;
  return { saved, remaining, ratio, monthsLeft, requiredMonthly, projectedDate };
}

export interface GoalTotals {
  saved: number | null;
  target: number | null;
  ratio: number | null;
  missing: Currency[];
}

export function goalTotals(s: FinanceState, today: DateKey, currency: Currency): GoalTotals {
  let saved = 0;
  let target = 0;
  const missing = new Set<Currency>();
  for (const goal of Object.values(s.goals)) {
    if (goal.archived) continue;
    const sv = convert(goalSaved(goal, s.goalEntries), goal.currency, currency, s.fxRates, today);
    const tg = convert(goal.target, goal.currency, currency, s.fxRates, today);
    if (!sv || !tg) {
      missing.add(goal.currency);
      continue;
    }
    saved += sv.value;
    target += tg.value;
  }
  if (missing.size) return { saved: null, target: null, ratio: null, missing: [...missing] };
  return { saved, target, ratio: target > 0 ? Math.min(1, saved / target) : null, missing: [] };
}

export interface MonthTotals {
  month: string;
  income: number | null;
  expense: number | null;
  count: number;
  missing: Currency[];
  savingsRate: number | null;
}

export function monthTotals(s: Pick<FinanceState, 'txns' | 'fxRates'>, month: string, currency: Currency): MonthTotals {
  let income = 0;
  let expense = 0;
  let count = 0;
  const missing = new Set<Currency>();
  for (const t of Object.values(s.txns)) {
    if (t.kind === 'transfer' || t.date.slice(0, 7) !== month) continue;
    count++;
    const v = convert(t.amount, t.currency, currency, s.fxRates, t.date);
    if (!v) {
      missing.add(t.currency);
      continue;
    }
    if (t.kind === 'income') income += v.value;
    else expense += v.value;
  }
  if (missing.size) return { month, income: null, expense: null, count, missing: [...missing], savingsRate: null };
  return { month, income, expense, count, missing: [], savingsRate: income > 0 ? (income - expense) / income : null };
}

export function endOfMonth(month: string): DateKey {
  return addDays(addMonths(`${month}-01`, 1), -1);
}

export function previousMonth(today: DateKey): string {
  return addMonths(startOfMonth(today), -1).slice(0, 7);
}

export function monthlyChange(s: FinanceState, today: DateKey, currency: Currency): { previous: number | null; change: number | null; month: string } {
  const month = previousMonth(today);
  const end = endOfMonth(month);
  const first = firstRecordDate(s);
  if (!first || first > end) return { previous: null, change: null, month };
  const prev = netWorth(s, end, currency).net;
  const now = netWorth(s, today, currency).net;
  return { previous: prev, change: prev === null || now === null ? null : now - prev, month };
}

export function billMonthly(bill: Bill): number {
  if (bill.cadence === 'weekly') return Math.round((bill.amount * 52) / 12);
  if (bill.cadence === 'yearly') return Math.round(bill.amount / 12);
  return bill.amount;
}

export function advanceDate(date: DateKey, cadence: Bill['cadence']): DateKey {
  if (cadence === 'weekly') return addDays(date, 7);
  const months = cadence === 'monthly' ? 1 : 12;
  const day = Number(date.slice(8));
  const next = addMonths(date, months);
  const last = Number(endOfMonth(next.slice(0, 7)).slice(8));
  return `${next.slice(0, 8)}${String(Math.min(day, last)).padStart(2, '0')}`;
}

export function recordBillPayment(bill: Bill, date: DateKey): Txn {
  const txn: Txn = {
    id: uid(),
    kind: 'expense',
    date,
    amount: bill.amount,
    currency: bill.currency,
    accountId: bill.accountId,
    toAccountId: null,
    toAmount: null,
    category: bill.kind,
    note: bill.name,
    billId: bill.id,
    createdAt: Date.now(),
  };
  const s = getState();
  s.put('txns', txn);
  s.put('bills', { ...bill, nextDate: advanceDate(bill.nextDate || date, bill.cadence) });
  return txn;
}

export function updateBalance(accountId: string, amount: number, date: DateKey, note = ''): void {
  getState().put('balances', { id: uid(), accountId, amount, date, note, createdAt: Date.now() });
}

export function addGoalEntry(goalId: string, amount: number, date: DateKey, note = ''): void {
  getState().put('goalEntries', { id: uid(), goalId, amount, date, note, createdAt: Date.now() });
}

export function deleteAccount(accountId: string): void {
  const s = getState();
  s.remove('balances', ...Object.values(s.balances).filter((b) => b.accountId === accountId).map((b) => b.id));
  s.put(
    'txns',
    ...Object.values(s.txns)
      .filter((t) => t.accountId === accountId || t.toAccountId === accountId)
      .map((t) => ({ ...t, accountId: t.accountId === accountId ? null : t.accountId, toAccountId: t.toAccountId === accountId ? null : t.toAccountId })),
  );
  s.put('goals', ...Object.values(s.goals).filter((g) => g.accountId === accountId).map((g) => ({ ...g, accountId: null })));
  s.put('bills', ...Object.values(s.bills).filter((b) => b.accountId === accountId).map((b) => ({ ...b, accountId: null })));
  s.remove('accounts', accountId);
}

export function deleteGoal(goalId: string): void {
  const s = getState();
  s.remove('goalEntries', ...Object.values(s.goalEntries).filter((e) => e.goalId === goalId).map((e) => e.id));
  s.remove('goals', goalId);
}

export function saveReview(month: string, note: string, currency: Currency): MonthReview {
  const s = getState();
  const today = todayKey();
  const end = endOfMonth(month);
  const date = end < today ? end : today;
  const nw = netWorth(s, date, currency);
  const review: MonthReview = {
    id: month,
    month,
    note,
    savedAt: Date.now(),
    currency,
    netWorth: nw.net,
    assets: nw.assets,
    liabilities: nw.liabilities,
    staleAccounts: [...nw.stale, ...nw.unknown],
    missingRates: nw.missing,
    rates: nw.rates.map((r) => ({ currency: r.currency, gel: r.gel, date: r.date })),
  };
  s.put('reviews', review);
  return review;
}

export function reviewDue(today: DateKey, reviews: Record<string, MonthReview>): string | null {
  const day = Number(today.slice(8));
  const last = Number(endOfMonth(today.slice(0, 7)).slice(8));
  if (day >= last - 2) return reviews[today.slice(0, 7)] ? null : today.slice(0, 7);
  if (day <= 5) {
    const prev = previousMonth(today);
    return reviews[prev] ? null : prev;
  }
  return null;
}
