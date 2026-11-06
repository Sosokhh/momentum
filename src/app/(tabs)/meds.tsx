import { router } from 'expo-router';
import { View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { DoseRow, medKindLook } from '@/components/rows';
import { Badge, Banner, Button, Card, Empty, IconButton, ListRow, Screen, Section, Txt } from '@/components/ui';
import { addDays, toKey } from '@/lib/dates';
import { SwipeToDelete } from '@/components/swipe-delete';
import { deleteMed } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { adherence, dosesForDate, isSupplement, medSchedulesText, separationWarnings } from '@/lib/meds';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/today';
import type { Med } from '@/lib/types';

function MedList({ items }: { items: Med[] }) {
  const { t, d } = useI18n();
  const { c } = useTheme();
  return (
    <Card list>
      {items.map((m, i) => {
        const schedule = m.times.length ? `${d.meds.frequencies[m.frequency]} · ${medSchedulesText(m, d.meds.dayParts)}` : t('meds.noSchedule');
        return (
          <SwipeToDelete key={m.id} name={m.name} body={t('meds.deleteConfirm')} onDelete={() => deleteMed(m.id)}>
          <ListRow
            {...medKindLook(c, m.kind)}
            title={m.name}
            subtitle={[m.dose ? `${m.dose} ${m.unit}` : null, schedule].filter(Boolean).join(' · ')}
            last={i === items.length - 1}
            onPress={() => router.push(`/med/${m.id}`)}
            right={m.status === 'paused' ? <Badge label={d.meds.statuses[m.status]} /> : undefined}
          />
          </SwipeToDelete>
        );
      })}
    </Card>
  );
}

export default function MedsTab() {
  const { t } = useI18n();
  const { c } = useTheme();
  const now = useNow();
  const meds = useStore((s) => s.meds);
  const logs = useStore((s) => s.doseLogs);
  const showGuidance = useStore((s) => s.settings.showMedGuidance);
  const today = toKey(new Date(now));
  const doses = dosesForDate(meds, logs, today, now);
  const all = Object.values(meds).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const drafts = all.filter((m) => m.status === 'draft');
  const current = all.filter((m) => m.status === 'active' || m.status === 'paused');
  const stopped = all.filter((m) => m.status === 'discontinued');
  const warnings = showGuidance ? separationWarnings(current) : [];
  const week = adherence(meds, logs, addDays(today, -6), today);
  const ratio = week.scheduled ? week.taken / week.scheduled : 0;

  return (
    <Screen
      title={t('tabs.meds')}
      right={
        <>
          <IconButton icon="calendar-outline" onPress={() => router.push('/med/history')} label={t('meds.history')} />
          <IconButton icon="add" filled onPress={() => router.push({ pathname: '/med/[id]', params: { id: 'new' } })} label={t('meds.add')} />
        </>
      }
    >
      {warnings.map((w) => (
        <View key={`${w.a}${w.b}`} style={{ marginBottom: space.sm }}>
          <Banner tone="warning" icon="time-outline" text={t('meds.separationWarning', w)} />
        </View>
      ))}

      <Section icon="today" color={c.accent} title={t('meds.today')} style={warnings.length ? undefined : { marginTop: space.md }}>
        <Card list>
          {doses.length === 0 ? (
            <Empty icon="medkit-outline" text={t('meds.noDosesToday')} />
          ) : (
            doses.map((item) => <DoseRow key={`${item.med.id}${item.time}`} item={item} />)
          )}
        </Card>
      </Section>

      {week.scheduled > 0 ? (
        <Section icon="stats-chart" color={c.success} title={t('meds.adherence')}>
          <Card onPress={() => router.push('/med/history')} style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt>{t('meds.last7')}</Txt>
              <Txt style={{ fontWeight: '600' }}>
                {week.taken} / {week.scheduled}
              </Txt>
            </View>
            <MiniBar value={ratio} />
            <Txt v="caption">{t('meds.adherenceNote')}</Txt>
          </Card>
        </Section>
      ) : null}

      {drafts.length > 0 ? (
        <Section icon="create" color={c.warning} title={t('meds.drafts')}>
          <Txt v="dim" style={{ marginBottom: space.sm }}>
            {t('meds.draftNote')}
          </Txt>
          <MedList items={drafts} />
        </Section>
      ) : null}

      {current.filter((m) => !isSupplement(m)).length > 0 ? (
        <Section icon="medkit" color={c.meds} title={t('meds.medications')}>
          <MedList items={current.filter((m) => !isSupplement(m))} />
        </Section>
      ) : null}

      {current.filter(isSupplement).length > 0 ? (
        <Section icon="leaf" color={c.success} title={t('meds.supplements')}>
          <MedList items={current.filter(isSupplement)} />
        </Section>
      ) : null}

      {all.length === 0 ? (
        <Empty text={t('meds.empty')} action={<Button label={t('meds.add')} onPress={() => router.push({ pathname: '/med/[id]', params: { id: 'new' } })} />} />
      ) : null}

      {stopped.length > 0 ? (
        <Section icon="stop-circle" color={c.textFaint} title={t('meds.statuses.discontinued')}>
          <MedList items={stopped} />
        </Section>
      ) : null}

    </Screen>
  );
}
