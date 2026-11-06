import { View } from 'react-native';

import { BadgeArt } from '@/components/badge-art';
import { MiniBar } from '@/components/charts';
import { StreakFlame, useStreak } from '@/components/streak';
import { Card, Screen, Section, SwitchRow, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { BADGES, badgeMetrics, type BadgeGroup } from '@/lib/streak';
import { space, useTheme } from '@/lib/theme';

const GROUPS: BadgeGroup[] = ['streak', 'meds', 'training', 'habits', 'focus', 'wealth'];

export default function BadgesScreen() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const { streak, state, today, rule } = useStreak();
  const earned = useStore((s) => s.badges);
  const celebrations = useStore((s) => s.settings.badgeCelebrations);
  const metrics = badgeMetrics(state, today, rule);
  const count = Object.keys(earned).length;
  const names = d.badges.names as Record<string, string>;
  const descs = d.badges.desc as Record<string, string>;

  return (
    <Screen back title={t('badges.title')}>
      <View style={{ flexDirection: 'row', marginTop: space.md }}>
        <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
          <StreakFlame count={streak.current} size={104} lit={streak.current > 0} />
          <Txt v="h3">{t('badges.dayStreak')}</Txt>
        </View>
        <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
          <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="number" color={c.bg}>
              {count}
            </Txt>
          </View>
          <Txt v="h3">{t('badges.earned')}</Txt>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
        <Card style={{ flex: 1, gap: 2 }}>
          <Txt v="h3">{t('badges.days', { count: streak.best })}</Txt>
          <Txt v="caption">{t('badges.longest')}</Txt>
        </Card>
        <Card style={{ flex: 1, gap: space.sm }}>
          <Txt v="h3">{t('badges.ofTotal', { earned: count, total: BADGES.length })}</Txt>
          <MiniBar value={count / BADGES.length} color={c.text} />
        </Card>
      </View>

      <Card tone="warning" style={{ marginTop: space.md, gap: space.xs }}>
        <Txt style={{ fontWeight: '600' }}>{streak.todayDone ? t('badges.todayDone') : t('badges.todayPending')}</Txt>
        <Txt v="caption" color={c.text}>
          {t('badges.freezes', { count: streak.freezes })} · {t('badges.freezesHint')}
        </Txt>
        <Txt v="caption" color={c.text}>
          {rule.goalPct > 0 ? t('badges.ruleGoal', { pct: rule.goalPct }) : t('badges.rule')}
        </Txt>
      </Card>

      {GROUPS.map((group) => (
        <Section key={group} title={d.badges.groups[group]}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg }}>
            {BADGES.filter((b) => b.group === group).map((b) => {
              const has = !!earned[b.id];
              const pct = Math.min(99, Math.floor(b.progress(metrics) * 100));
              return (
                <View key={b.id} style={{ width: '33.33%', alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
                  <BadgeArt badge={b} size={84} locked={!has} />
                  <Txt center style={{ fontWeight: '600' }} numberOfLines={2}>
                    {names[b.id]}
                  </Txt>
                  <Txt v="caption" center numberOfLines={2}>
                    {has ? descs[b.id] : `${descs[b.id]} · ${pct}%`}
                  </Txt>
                </View>
              );
            })}
          </View>
        </Section>
      ))}

      <Section>
        <Card>
          <SwitchRow
            label={t('badges.celebrations')}
            hint={t('badges.celebrationsHint')}
            value={celebrations}
            onChange={(badgeCelebrations) => getState().updateSettings({ badgeCelebrations })}
          />
        </Card>
      </Section>
    </Screen>
  );
}
