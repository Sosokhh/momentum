import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { prepStatus } from '@/components/prep';
import { DayStrip, dayStatus, type DayStatus } from '@/components/day-strip';
import { ActivityRow, RestDayRow } from '@/components/rows';
import { Badge, Card, IconButton, ListRow, Row, Screen, Section, Txt, type IconName } from '@/components/ui';
import { todayKey, weekdayOf } from '@/lib/dates';
import { ACTIVITY_ICONS, activitiesForDate, activityLogId } from '@/lib/domain';
import { SwipeToDelete } from '@/components/swipe-delete';
import { deleteActivity, deleteWorkout } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { sortPreps } from '@/lib/prep';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function TrainingTab() {
  const { t, d, fmtDate } = useI18n();
  const { c } = useTheme();
  const activities = useStore((s) => s.activities);
  const logs = useStore((s) => s.activityLogs);
  const workouts = useStore((s) => s.workouts);
  const preps = useStore((s) => s.preps);
  const today = todayKey();
  const nextPrep = sortPreps(Object.values(preps), today)[0];
  const [selected, setSelected] = useState(today);
  const firstUse = [...Object.values(logs).map((l) => l.date), ...Object.values(workouts).map((w) => w.date)].sort()[0] ?? today;
  const statusFor = (day: string): DayStatus => {
    const acts = activitiesForDate(activities, day).filter((a) => !a.optional);
    return dayStatus(acts.filter((a) => logs[activityLogId(a.id, day)]?.status === 'done').length, acts.length, day, today, firstUse);
  };
  const items = useMemo(
    () => activitiesForDate(activities, selected).map((activity) => ({ activity, log: logs[activityLogId(activity.id, selected)] ?? null })),
    [activities, logs, selected],
  );
  const templates = useMemo(() => Object.values(activities).filter((a) => !a.archived && a.weekday !== null), [activities]);
  const recent = useMemo(() => Object.values(workouts).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 3), [workouts]);

  return (
    <Screen
      title={t('training.title')}
      right={<IconButton icon="add" filled onPress={() => router.push({ pathname: '/activity/[id]', params: { id: 'new', weekday: String(weekdayOf(selected)) } })} label={t('training.addActivity')} />}
    >
      <DayStrip today={today} selected={selected} onSelect={setSelected} statusFor={statusFor} />

      <Section
        title={fmtDate(selected, true)}
        action={<IconButton icon="create-outline" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: 'new', date: selected } })} label={t('training.logWorkout')} />}
      >
        <Card list>
          {items.length === 0 ? (
            <RestDayRow date={selected} />
          ) : (
            items.map((item) => <ActivityRow key={item.activity.id} item={item} date={selected} />)
          )}
        </Card>
      </Section>

      <Section title={t('training.week')}>
        <Card style={{ paddingVertical: space.sm }}>
          {d.weekdays.map((name, wd) => {
            const acts = templates.filter((a) => a.weekday === wd).sort((a, b) => a.time.localeCompare(b.time) || a.createdAt - b.createdAt);
            return (
              <View key={name} style={{ paddingVertical: space.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt style={{ fontWeight: '600' }}>{name}</Txt>
                  <IconButton icon="add" size={18} onPress={() => router.push({ pathname: '/activity/[id]', params: { id: 'new', weekday: String(wd) } })} label={t('training.addActivity')} />
                </Row>
                {acts.length === 0 ? <Txt v="caption">{t('training.restDay')}</Txt> : null}
                {acts.map((a) => (
                  <SwipeToDelete key={a.id} name={a.title} onDelete={() => deleteActivity(a.id)}>
                  <Pressable onPress={() => router.push(`/activity/${a.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm }}>
                    <Ionicons name={ACTIVITY_ICONS[a.kind] as IconName} size={16} color={c.textDim} />
                    <Txt style={{ flex: 1 }} numberOfLines={1}>
                      {a.title}
                    </Txt>
                    <Txt v="caption">{[a.time, `${a.duration}′`].filter(Boolean).join(' · ')}</Txt>
                    {a.optional ? <Badge label={t('training.optionalTag')} /> : null}
                  </Pressable>
                  </SwipeToDelete>
                ))}
              </View>
            );
          })}
        </Card>
      </Section>

      <Section>
        <Card list>
          <ListRow icon="flag-outline" iconColor={c.ski} iconBg={c.skiSoft} title={t('training.prepTitle')} subtitle={nextPrep ? `${nextPrep.name} · ${prepStatus(t, nextPrep, today)}` : undefined} onPress={() => router.push('/prep')} />
          <ListRow icon="library-outline" iconColor={c.accent} title={t('training.library')} onPress={() => router.push('/exercise/library')} last />
        </Card>
      </Section>

      {recent.length > 0 ? (
      <Section title={t('training.history')}>
        <Card list>
          {recent.map((w, i) => (
            <SwipeToDelete key={w.id} name={w.title || d.training.kinds[w.kind]} onDelete={() => deleteWorkout(w.id)}>
            <ListRow
              icon={ACTIVITY_ICONS[w.kind] as IconName}
              title={w.title || d.training.kinds[w.kind]}
              subtitle={`${fmtDate(w.date)} · ${w.durationMin} ${t('common.minShort')}${w.distanceM ? ` · ${w.distanceM} ${t('common.meters')}` : ''}`}
              right={<Badge label={w.completed ? t('training.completed') : t('training.inProgress')} tone={w.completed ? 'success' : 'warning'} />}
              last={i === recent.length - 1}
              onPress={() => router.push(`/workout/${w.id}`)}
            />
            </SwipeToDelete>
          ))}
        </Card>
      </Section>
      ) : null}
    </Screen>
  );
}
