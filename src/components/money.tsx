import { router } from 'expo-router';
import { View } from 'react-native';

import { ChipGroup, Field, IconButton, Segmented, Txt, type IconName } from '@/components/ui';
import { convert, fmtMoney, type FinanceState, type RateUsed } from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { CURRENCIES, type Account, type Bill, type Currency, type DateKey } from '@/lib/types';

export const CATEGORY_ICONS: Record<string, IconName> = {
  cash: 'cash',
  bank: 'business',
  savings: 'wallet',
  investment: 'trending-up',
  otherAsset: 'cube',
  loan: 'document-text',
  credit: 'card',
  otherDebt: 'remove-circle',
};

export function useFmtMoney(): typeof fmtMoney {
  const hidden = useStore((s) => s.settings.hideMoney);
  return hidden ? () => '••••' : fmtMoney;
}

export function HideMoneyButton() {
  const { t } = useI18n();
  const hidden = useStore((s) => s.settings.hideMoney);
  return <IconButton icon={hidden ? 'eye-off-outline' : 'eye-outline'} filled onPress={() => getState().updateSettings({ hideMoney: !hidden })} label={hidden ? t('wealth.showMoney') : t('wealth.hideMoney')} />;
}

export function leaveWealth() {
  if (router.canGoBack()) router.back();
  else router.replace('/wealth');
}

export function useFinance(): FinanceState {
  const accounts = useStore((s) => s.accounts);
  const balances = useStore((s) => s.balances);
  const txns = useStore((s) => s.txns);
  const fxRates = useStore((s) => s.fxRates);
  const goals = useStore((s) => s.goals);
  const goalEntries = useStore((s) => s.goalEntries);
  const bills = useStore((s) => s.bills);
  return { accounts, balances, txns, fxRates, goals, goalEntries, bills };
}

export function useBillPaid() {
  const txns = useStore((s) => s.txns);
  return (bill: Bill, month: string) => Object.values(txns).some((x) => x.billId === bill.id && x.date.startsWith(month));
}

export function useCategoryLabel() {
  const { d } = useI18n();
  return (category: string) => (d.wealth.categories as Record<string, string>)[category] ?? category;
}

export function useRateLabel() {
  const { t, fmtShortDate } = useI18n();
  return (r: RateUsed) => `${t('wealth.rateLine', { currency: r.currency, gel: String(r.gel), date: fmtShortDate(r.date) })}${r.later ? ` ${t('wealth.rateLater')}` : ''}`;
}

export function CurrencyPicker({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return <Segmented<Currency> value={value} onChange={onChange} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />;
}

export function MoneyField({ label, value, onChange, currency, error }: { label: string; value: string; onChange: (v: string) => void; currency: Currency; error?: string | null }) {
  return <Field label={`${label} (${currency})`} value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder="0" error={error} />;
}

export function AccountPicker({ accounts, value, onChange, noneLabel }: { accounts: Account[]; value: string; onChange: (id: string) => void; noneLabel?: string }) {
  const options = [...(noneLabel ? [{ value: '', label: noneLabel }] : []), ...accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))];
  return <ChipGroup<string> value={value} onChange={onChange} options={options} />;
}

export function Converted({ amount, currency, date, rates }: { amount: number; currency: Currency; date: DateKey; rates: FinanceState['fxRates'] }) {
  const display = useStore((s) => s.settings.displayCurrency);
  const rateLabel = useRateLabel();
  const money = useFmtMoney();
  if (currency === display) return null;
  const v = convert(amount, currency, display, rates, date);
  if (!v) return null;
  return (
    <Txt v="caption">
      ≈ {money(v.value, display)} · {v.used.map(rateLabel).join(' · ')}
    </Txt>
  );
}

export function AmountText({ amount, currency, negative }: { amount: number; currency: Currency; negative?: boolean }) {
  const { c } = useTheme();
  const money = useFmtMoney();
  return (
    <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={negative ? c.danger : c.text}>
      {money(negative ? -amount : amount, currency)}
    </Txt>
  );
}

export function StatBlock({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 120, gap: 2, paddingVertical: space.xs }}>
      <Txt v="caption">{label}</Txt>
      <Txt v="h2" color={color} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
      {sub ? <Txt v="caption">{sub}</Txt> : null}
    </View>
  );
}
