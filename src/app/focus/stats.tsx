import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { BarChart, MiniBar } from '@/components/charts';
import { Card, Empty, Screen, Section, Txt } from '@/components/ui';
import { asRecorded, todayKey, timeOf } from '@/lib/dates';
import { bestHours, byTask, goalStreak, milestones, minutesByHour, periodTotals } from '@/lib/focusStats';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function FocusStats() {
  const { t, fmtMin, fmtDate } = useI18n();
  const { c } = useTheme();
  const sessions = useStore((s) => s.focusSessions);
  const goal = useStore((s) => s.settings.focusGoalMin);
  const weeklyGoal = useStore((s) => s.settings.focusWeeklyGoalMin);
  const today = todayKey();
  const list = Object.values(sessions).sort((a, b) => b.startedAt - a.startedAt);
  const p = periodTotals(list, today);
  const hours = minutesByHour(list);
  const best = bestHours(list);
  const streak = goalStreak(list, goal, today);
  const m = milestones(list);
  const tasks = byTask(list).slice(0, 8);
  const days = [...new Set(list.map((s) => s.date))].slice(0, 30);
  const doneRatio = p.all.completed + p.all.abandoned > 0 ? p.all.completed / (p.all.completed + p.all.abandoned) : 0;

  return (
    <Screen back title={t('focus.statsTitle')}>
      <Card style={{ marginTop: space.md, flexDirection: 'row', justifyContent: 'space-between' }}>
        {(
          [
            [t('focus.today'), p.today.minutes],
            [t('focus.week'), p.week.minutes],
            [t('focus.month'), p.month.minutes],
          ] as const
        ).map(([label, minutes]) => (
          <View key={label} style={{ flex: 1, gap: 2 }}>
            <Txt v="caption">{label}</Txt>
            <Txt v="h2">{fmtMin(minutes)}</Txt>
          </View>
        ))}
      </Card>

      <Card style={{ marginTop: space.md, gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt v="caption">{t('focus.dailyGoal')}</Txt>
          <Txt v="caption" color={c.text}>
            {fmtMin(p.today.minutes)} / {fmtMin(goal)}
          </Txt>
        </View>
        <MiniBar value={p.today.minutes / Math.max(1, goal)} color={c.focus} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
          <Txt v="caption">{t('focus.weeklyGoal')}</Txt>
          <Txt v="caption" color={c.text}>
            {fmtMin(p.week.minutes)} / {fmtMin(weeklyGoal)}
          </Txt>
        </View>
        <MiniBar value={p.week.minutes / Math.max(1, weeklyGoal)} color={c.accent} />
      </Card>

      <Section title={t('focus.completedVsAbandoned')} icon="checkmark-done" color={c.success}>
        <Card style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt color={c.success}>
              {t('focus.completed')}: {p.all.completed}
            </Txt>
            <Txt color={c.textDim}>
              {t('focus.abandoned')}: {p.all.abandoned}
            </Txt>
          </View>
          <MiniBar value={doneRatio} color={c.success} />
        </Card>
      </Section>

      <Section title={t('focus.streak')} icon="flame" color={c.focus}>
        <Card style={{ gap: 2 }}>
          <Txt v="h2">{t('focus.streakDays', { count: streak.current })}</Txt>
          <Txt v="caption">{t('focus.bestStreak', { count: streak.best })}</Txt>
        </Card>
      </Section>

      <Section title={t('focus.bestHours')} icon="time" color={c.info}>
        <Card style={{ gap: space.sm }}>
          {best.length === 0 ? (
            <Txt v="caption">{t('focus.noSessions')}</Txt>
          ) : (
            <>
              <Txt v="h3">{best.map((h) => `${String(h).padStart(2, '0')}:00`).join(' · ')}</Txt>
              <BarChart height={80} showValues={false} data={hours.map((value, h) => ({ label: h % 6 === 0 ? String(h) : '', value, highlight: best.includes(h) }))} />
            </>
          )}
        </Card>
      </Section>

      <Section title={t('focus.milestones')} icon="trophy" color={c.wealth}>
        <Card style={{ gap: space.sm }}>
          <Txt>
            {fmtMin(m.hours * 60)} · {t('focus.sessionsDone', { count: m.completed })}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {m.hoursReached.map((n) => (
              <View key={`h${n}`} style={{ paddingHorizontal: space.md, paddingVertical: 4, borderRadius: 999, backgroundColor: c.wealthSoft }}>
                <Txt v="caption" color={c.wealth}>
                  {t('focus.hoursMilestone', { n })}
                </Txt>
              </View>
            ))}
            {m.sessionsReached.map((n) => (
              <View key={`s${n}`} style={{ paddingHorizontal: space.md, paddingVertical: 4, borderRadius: 999, backgroundColor: c.focusSoft }}>
                <Txt v="caption" color={c.focus}>
                  {t('focus.sessionsMilestone', { n })}
                </Txt>
              </View>
            ))}
          </View>
          {m.nextHours ? <Txt v="caption">{t('focus.nextMilestone', { label: t('focus.hoursMilestone', { n: m.nextHours }) })}</Txt> : null}
        </Card>
      </Section>

      {tasks.length > 0 ? (
        <Section title={t('focus.perTask')} icon="list" color={c.accent}>
          <Card list>
            {tasks.map((row) => (
              <View key={row.key} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: space.md }}>
                <Txt style={{ flex: 1 }} numberOfLines={1}>
                  {row.title}
                </Txt>
                <Txt v="caption">
                  {fmtMin(row.minutes)} · {row.sessions}×
                </Txt>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title={t('focus.historyAll')} icon="calendar" color={c.textDim}>
        {days.length === 0 ? (
          <Card>
            <Empty icon="timer-outline" text={t('focus.noSessions')} />
          </Card>
        ) : null}
        <View style={{ gap: space.md }}>
          {days.map((day) => (
            <Card key={day} list>
              <Txt v="label" style={{ paddingTop: space.md }}>
                {fmtDate(day, true)}
              </Txt>
              {list
                .filter((s) => s.date === day)
                .map((s) => (
                  <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                    <Ionicons name={s.completed ? 'checkmark-circle' : 'remove-circle-outline'} size={20} color={s.completed ? c.success : c.textFaint} />
                    <View style={{ flex: 1 }}>
                      <Txt numberOfLines={1}>{s.task || '—'}</Txt>
                      <Txt v="caption">
                        {timeOf(asRecorded(s.startedAt, s.tz))} · {s.completed ? t('focus.completed') : t('focus.abandoned')}
                        {s.blocked ? ` · ${t('focus.homeBlocked')}` : ''}
                      </Txt>
                    </View>
                    <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                      {s.minutes}
                      {s.plannedMin && s.plannedMin !== s.minutes ? `/${s.plannedMin}` : ''} {t('common.minShort')}
                    </Txt>
                  </View>
                ))}
            </Card>
          ))}
        </View>
        <Txt v="caption" style={{ marginTop: space.md }}>
          {t('focus.statsNote')}
        </Txt>
      </Section>
    </Screen>
  );
}
