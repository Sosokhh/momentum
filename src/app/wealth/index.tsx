import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { LineChart, MiniBar } from '@/components/charts';
import { CATEGORY_ICONS, CurrencyPicker, HideMoneyButton, StatBlock, useCategoryLabel, useFinance, useFmtMoney, useRateLabel } from '@/components/money';
import { Banner, Button, Card, Empty, IconBadge, IconButton, ListRow, Screen, Section, Segmented, Sheet, Txt, type IconName } from '@/components/ui';
import { diffDays, toKey } from '@/lib/dates';
import {
  accountBalance,
  convert,
  goalStatus,
  goalTotals,
  monthlyChange,
  monthTotals,
  netWorth,
  netWorthSeries,
  rangeStart,
  reviewDue,
  STALE_DAYS,
  type SeriesRange,
} from '@/lib/finance';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/today';
import type { Account, AccountKind } from '@/lib/types';

function AccountRow({ account, today }: { account: Account; today: string }) {
  const fmtMoney = useFmtMoney();
  const { t, fmtShortDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const display = useStore((s) => s.settings.displayCurrency);
  const categoryLabel = useCategoryLabel();
  const bal = accountBalance(account, finance, today);
  const stale = bal.asOf !== null && diffDays(bal.asOf, today) > STALE_DAYS;
  const debt = account.kind === 'liability';
  const converted = account.currency !== display && bal.known ? convert(bal.amount, account.currency, display, finance.fxRates, today) : null;
  const tint = debt ? c.danger : c.success;
  return (
    <Pressable
      onPress={() => router.push(`/wealth/account/${account.id}`)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}
    >
      <IconBadge icon={CATEGORY_ICONS[account.category] ?? 'pricetag'} color={tint} bg={debt ? c.dangerSoft : c.successSoft} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt numberOfLines={1}>{account.name}</Txt>
        <Txt v="caption" color={stale ? c.warning : undefined} numberOfLines={1}>
          {[categoryLabel(account.category), !bal.known ? t('wealth.notSet') : stale ? t('wealth.stale', { days: STALE_DAYS }) : bal.asOf ? t('wealth.updated', { date: fmtShortDate(bal.asOf) }) : null]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} color={debt ? c.danger : c.text}>
          {bal.known ? fmtMoney(debt ? -bal.amount : bal.amount, account.currency) : '—'}
        </Txt>
        {converted ? <Txt v="caption">≈ {fmtMoney(debt ? -converted.value : converted.value, display)}</Txt> : null}
      </View>
    </Pressable>
  );
}

export default function WealthScreen() {
  const fmtMoney = useFmtMoney();
  const { t, fmtMonth, fmtShortDate, d } = useI18n();
  const { c } = useTheme();
  const now = useNow(60000);
  const today = toKey(new Date(now));
  const finance = useFinance();
  const reviews = useStore((s) => s.reviews);
  const display = useStore((s) => s.settings.displayCurrency);
  const rateLabel = useRateLabel();
  const [range, setRange] = useState<SeriesRange>('3m');
  const [adding, setAdding] = useState(false);

  const nw = netWorth(finance, today, display);
  const change = monthlyChange(finance, today, display);
  const goals = goalTotals(finance, today, display);
  const thisMonth = monthTotals(finance, today.slice(0, 7), display);
  const lastMonth = monthTotals(finance, change.month, display);
  const rateMonth = thisMonth.savingsRate !== null ? thisMonth : lastMonth;
  const series = netWorthSeries(finance, rangeStart(range, today, finance), today, display).filter((p) => p.value !== null);
  const due = reviewDue(today, reviews);
  const accounts = Object.values(finance.accounts).sort((a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order || a.createdAt - b.createdAt);
  const byKind = (kind: AccountKind) => accounts.filter((a) => a.kind === kind);
  const goalList = Object.values(finance.goals).filter((g) => !g.archived).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const currencies = (['GEL', 'USD', 'EUR'] as const).filter((cur) => nw.perCurrency[cur].assets || nw.perCurrency[cur].liabilities);

  const addMenu: [IconName, string, Href][] = [
    ['trending-up', t('wealth.addAsset'), { pathname: '/wealth/account/[id]', params: { id: 'new', kind: 'asset' } }],
    ['card', t('wealth.addLiability'), { pathname: '/wealth/account/[id]', params: { id: 'new', kind: 'liability' } }],
    ['flag', t('wealth.addGoal'), { pathname: '/wealth/goal/[id]', params: { id: 'new' } }],
    ['swap-horizontal', t('wealth.money'), { pathname: '/wealth/money', params: { add: '1' } }],
    ['repeat', t('wealth.bills'), '/wealth/bills'],
  ];

  return (
    <Screen
      title={t('wealth.title')}
      back
      right={
        <>
          <HideMoneyButton />
          <IconButton icon="add" filled onPress={() => setAdding(true)} label={t('common.add')} />
        </>
      }
    >
      {due ? <Banner tone="accent" icon="calendar" text={t('wealth.reviewDue', { month: fmtMonth(due) })} onPress={() => router.push({ pathname: '/wealth/review', params: { month: due } })} /> : null}

      <Card tone="accent" style={{ gap: space.sm, marginTop: due ? space.md : 0 }}>
        <Txt v="caption" color={c.accent}>
          {t('wealth.netWorth')}
        </Txt>
        {nw.accounts === 0 ? (
          <Txt v="number">—</Txt>
        ) : nw.net !== null ? (
          <Txt v="number" numberOfLines={1} color={nw.net < 0 ? c.danger : c.text}>
            {fmtMoney(nw.net, display)}
          </Txt>
        ) : currencies.length === 0 ? (
          <Txt v="number">—</Txt>
        ) : (
          <View style={{ gap: 4 }}>
            {currencies.map((cur) => (
              <Txt key={cur} v="h1" style={{ fontVariant: ['tabular-nums'] }}>
                {fmtMoney(nw.perCurrency[cur].assets - nw.perCurrency[cur].liabilities, cur)}
              </Txt>
            ))}
            <Txt v="caption">{t('wealth.perCurrencyNote', { currencies: nw.missing.join(', ') })}</Txt>
            <View style={{ flexDirection: 'row' }}>
              <Button small kind="secondary" icon="add" label={t('wealth.addRate')} onPress={() => router.push('/wealth/rates')} />
            </View>
          </View>
        )}
        {nw.rates.map((r) => (
          <Txt key={r.currency} v="caption">
            {rateLabel(r)}
          </Txt>
        ))}
        <CurrencyPicker value={display} onChange={(displayCurrency) => getState().updateSettings({ displayCurrency })} />
        <Txt v="caption">{t('wealth.estimateNote')}</Txt>
      </Card>

      <Card style={{ marginTop: space.md, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg }}>
        <StatBlock label={t('wealth.assets')} value={nw.assets !== null ? fmtMoney(nw.assets, display) : '—'} color={c.success} />
        <StatBlock label={t('wealth.liabilities')} value={nw.liabilities !== null ? fmtMoney(-nw.liabilities, display) : '—'} color={nw.liabilities ? c.danger : undefined} />
        <StatBlock
          label={t('wealth.change', { month: fmtMonth(change.month) })}
          value={change.change !== null ? fmtMoney(change.change, display, true) : '—'}
          color={change.change === null || change.change === 0 ? undefined : change.change > 0 ? c.success : c.danger}
          sub={change.change === null ? t('wealth.noChange') : undefined}
        />
        <StatBlock
          label={t('wealth.savingsRate', { month: fmtMonth(rateMonth.month) })}
          value={rateMonth.savingsRate !== null ? `${Math.round(rateMonth.savingsRate * 100)}%` : '—'}
          sub={rateMonth.savingsRate === null ? t('wealth.savingsRateNone') : undefined}
        />
        <View style={{ width: '100%', gap: space.sm, paddingTop: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Txt v="caption">{t('wealth.goalsSaved')}</Txt>
            <Txt v="caption" color={c.text}>
              {goals.saved !== null && goals.target ? `${fmtMoney(goals.saved, display)} / ${fmtMoney(goals.target, display)}` : '—'}
            </Txt>
          </View>
          <MiniBar value={goals.ratio ?? 0} color={c.wealth} />
        </View>
      </Card>

      <Section title={t('wealth.history')} icon="analytics" color={c.accent}>
        <Segmented<SeriesRange>
          value={range}
          onChange={setRange}
          options={[
            { value: '30d', label: d.wealth.ranges.d30 },
            { value: '3m', label: d.wealth.ranges.m3 },
            { value: '6m', label: d.wealth.ranges.m6 },
            { value: '1y', label: d.wealth.ranges.y1 },
            { value: 'all', label: d.wealth.ranges.all },
          ]}
        />
        <Card style={{ marginTop: space.md }}>
          {series.length === 0 ? (
            <Txt v="caption">{t('wealth.noHistory')}</Txt>
          ) : (
            <>
              <LineChart points={series.map((p) => ({ label: fmtShortDate(p.date), value: (p.value ?? 0) / 100 }))} format={(v) => fmtMoney(Math.round(v * 100), display)} />
              <Txt v="caption" style={{ marginTop: space.sm }}>
                {t('wealth.historyNote')}
              </Txt>
            </>
          )}
        </Card>
      </Section>

      {(['asset', 'liability'] as const).map((kind) => (
        <Section
          key={kind}
          title={kind === 'asset' ? t('wealth.assets') : t('wealth.liabilities')}
          icon={kind === 'asset' ? 'trending-up' : 'trending-down'}
          color={kind === 'asset' ? c.success : c.danger}
          action={
            <IconButton
              icon="add"
              size={20}
              label={kind === 'asset' ? t('wealth.addAsset') : t('wealth.addLiability')}
              onPress={() => router.push({ pathname: '/wealth/account/[id]', params: { id: 'new', kind } })}
            />
          }
        >
          <Card list>
            {byKind(kind).length === 0 ? (
              <View style={{ paddingVertical: space.md }}>
                <Txt v="caption">{kind === 'asset' ? t('wealth.noAssets') : t('wealth.noLiabilities')}</Txt>
              </View>
            ) : (
              byKind(kind).map((a) => <AccountRow key={a.id} account={a} today={today} />)
            )}
          </Card>
        </Section>
      ))}

      <Section
        title={t('wealth.goals')}
        icon="flag"
        color={c.wealth}
        action={<IconButton icon="add" size={20} label={t('wealth.addGoal')} onPress={() => router.push({ pathname: '/wealth/goal/[id]', params: { id: 'new' } })} />}
      >
        {goalList.length === 0 ? (
          <Card>
            <Empty icon="flag-outline" text={t('wealth.noGoals')} />
          </Card>
        ) : (
          <View style={{ gap: space.md }}>
            {goalList.map((g) => {
              const st = goalStatus(g, finance.goalEntries, today);
              return (
                <Card key={g.id} onPress={() => router.push(`/wealth/goal/${g.id}`)} style={{ gap: space.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                    <Txt v="h3" style={{ flex: 1 }} numberOfLines={1}>
                      {g.name}
                    </Txt>
                    <Txt v="h3" color={c.wealth}>
                      {Math.round(st.ratio * 100)}%
                    </Txt>
                  </View>
                  <MiniBar value={st.ratio} color={c.wealth} height={8} />
                  <Txt v="caption">
                    {fmtMoney(st.saved, g.currency)} / {fmtMoney(g.target, g.currency)}
                    {g.targetDate ? ` · ${fmtShortDate(g.targetDate)}` : ''}
                  </Txt>
                </Card>
              );
            })}
          </View>
        )}
      </Section>

      <Section title={t('wealth.more')}>
        <Card list>
          {(
            [
              ['swap-horizontal', c.accent, c.accentSoft, t('wealth.money'), '/wealth/money'],
              ['repeat', c.focus, c.focusSoft, t('wealth.bills'), '/wealth/bills'],
              ['cash', c.info, c.infoSoft, t('wealth.rates'), '/wealth/rates'],
              ['calendar', c.wealth, c.wealthSoft, t('wealth.review'), '/wealth/review'],
            ] as [IconName, string, string, string, Href][]
          ).map(([icon, color, bg, label, href]) => (
            <Pressable
              key={label}
              onPress={() => router.push(href)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}
            >
              <IconBadge icon={icon} color={color} bg={bg} />
              <Txt style={{ flex: 1 }}>{label}</Txt>
              <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
            </Pressable>
          ))}
        </Card>
      </Section>

      <Section title={t('wealth.howItWorks')}>
        <Txt v="caption">{t('wealth.howBody')}</Txt>
      </Section>

      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('common.add')}>
        {addMenu.map(([icon, label, href]) => (
          <ListRow
            key={label}
            icon={icon}
            iconColor={c.accent}
            title={label}
            onPress={() => {
              setAdding(false);
              router.push(href);
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
}
