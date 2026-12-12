import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { BarChart, MiniBar } from '@/components/charts';
import { SessionSheet, TopicBadge, TopicSheet } from '@/components/learn';
import { Banner, Button, Card, ChipGroup, DateField, Field, IconButton, ListRow, Row, Screen, Section, Segmented, Sheet, Txt, parseNum, SheetPresence } from '@/components/ui';
import { addDays, formatClock, todayKey, uid } from '@/lib/dates';
import { pauseFocus, remainingMs, resumeFocus, skipBreak, startFocus } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { blankLearnSession, minutesBetween, topicColors, weekRange } from '@/lib/learn';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { LearnSession, LearnTopic, PaperTrade } from '@/lib/types';

type Tab = 'sessions' | 'resources' | 'ideas' | 'journal';

function TimerCard({ topic, onStart, onManual }: { topic: LearnTopic; onStart: () => void; onManual: () => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const timer = useStore((s) => s.settings.focusTimer);
  const other = useStore((s) => (timer.topicId && timer.topicId !== topic.id ? s.learnTopics[timer.topicId] : undefined));
  const [now, setNow] = useState(() => Date.now());
  const running = timer.status === 'running';
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const { fg } = topicColors(c, topic.color);
  const isBreak = timer.phase === 'break';

  if (timer.status === 'idle' && !isBreak) {
    return (
      <Card style={{ gap: space.sm }}>
        <Button icon="play" label={t('common.start')} onPress={onStart} />
        <Button kind="ghost" label={t('learning.logManually')} onPress={onManual} />
      </Card>
    );
  }

  if (timer.topicId !== topic.id) {
    return (
      <Card style={{ gap: space.md }}>
        <Txt v="dim">{other ? t('learning.otherRunning', { name: other.name }) : t('learning.focusRunning')}</Txt>
        <Button kind="secondary" icon="arrow-forward" label={t('learning.open')} onPress={() => router.push('/focus')} />
      </Card>
    );
  }

  return (
    <Card style={{ alignItems: 'center', gap: space.lg, paddingVertical: space.xl }}>
      <Txt v="caption">{isBreak ? t('focus.break') : timer.status === 'paused' ? t('focus.ongoingPaused') : t('learning.running')}</Txt>
      <Txt style={{ fontSize: 56, fontWeight: '300', letterSpacing: -1, lineHeight: 64, fontVariant: ['tabular-nums'] }} color={running ? (isBreak ? c.info : fg) : undefined}>
        {formatClock(remainingMs(timer, now))}
      </Txt>
      <Row style={{ alignSelf: 'stretch' }}>
        {isBreak && timer.status === 'idle' ? (
          <>
            <Button flex icon="cafe" label={t('common.start')} onPress={() => startFocus()} />
            <Button flex kind="secondary" label={t('focus.skipBreak')} onPress={skipBreak} />
          </>
        ) : running ? (
          <Button flex kind="secondary" icon="pause" label={t('common.pause')} onPress={pauseFocus} />
        ) : (
          <Button flex kind="secondary" icon="play" label={t('common.resume')} onPress={() => void resumeFocus()} />
        )}
        {isBreak && timer.status === 'idle' ? null : <Button flex kind="secondary" icon="expand-outline" label={t('learning.open')} onPress={() => router.push('/focus/immersive')} />}
      </Row>
    </Card>
  );
}

function AddSheet({ kind, topicId, onClose }: { kind: 'resource' | 'idea' | null; topicId: string; onClose: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const save = () => {
    if (!title.trim()) return;
    if (kind === 'resource') getState().put('resources', { id: uid(), topicId, title: title.trim(), url: url.trim(), notes: '', done: false, createdAt: Date.now() });
    if (kind === 'idea') getState().put('concepts', { id: uid(), topicId, title: title.trim(), notes: '', understood: false, createdAt: Date.now() });
    onClose();
  };
  return (
    <Sheet visible={!!kind} onClose={onClose} title={kind === 'resource' ? t('learning.addResource') : t('learning.addIdea')} footer={<Button label={t('common.save')} onPress={save} disabled={!title.trim()} />}>
      <Field label={kind === 'resource' ? t('learning.resourceTitle') : t('learning.idea')} value={title} onChangeText={setTitle} style={kind === 'resource' ? undefined : { marginBottom: 0 }} />
      {kind === 'resource' ? <Field label={t('learning.link')} value={url} onChangeText={setUrl} keyboardType="url" style={{ marginBottom: 0 }} /> : null}
    </Sheet>
  );
}

function TradeSheet({ trade, onClose }: { trade: PaperTrade | null; onClose: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState<PaperTrade | null>(trade);
  const [nums, setNums] = useState({ entry: trade?.entry?.toString() ?? '', exit: trade?.exit?.toString() ?? '', size: trade?.size?.toString() ?? '' });
  const stored = useStore((s) => (trade ? s.trades[trade.id] : undefined));
  if (!form) return null;
  const parsed = { entry: parseNum(nums.entry), exit: parseNum(nums.exit), size: parseNum(nums.size) };
  const bad = Object.values(parsed).some((v) => Number.isNaN(v));
  const save = () => {
    if (!form.symbol.trim() || bad) return;
    getState().put('trades', { ...form, symbol: form.symbol.trim().toUpperCase(), entry: parsed.entry, exit: parsed.exit, size: parsed.size });
    onClose();
  };
  return (
    <Sheet
      visible={!!trade}
      onClose={onClose}
      title={t('trading.addTrade')}
      footer={
        <Row>
          {stored ? (
            <Button
              kind="danger"
              label={t('common.delete')}
              onPress={() => {
                getState().remove('trades', form.id);
                onClose();
              }}
            />
          ) : null}
          <Button flex label={t('common.save')} onPress={save} disabled={!form.symbol.trim() || bad} />
        </Row>
      }
    >
      <DateField label={t('common.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} />
      <Field label={t('trading.symbol')} value={form.symbol} onChangeText={(symbol) => setForm({ ...form, symbol })} />
      <ChipGroup<'long' | 'short'>
        value={form.side}
        onChange={(side) => setForm({ ...form, side })}
        options={[
          { value: 'long', label: t('trading.long') },
          { value: 'short', label: t('trading.short') },
        ]}
      />
      <Row style={{ marginTop: space.md }}>
        <Field style={{ flex: 1 }} label={t('trading.entry')} value={nums.entry} onChangeText={(entry) => setNums({ ...nums, entry })} keyboardType="decimal-pad" />
        <Field style={{ flex: 1 }} label={t('trading.exit')} value={nums.exit} onChangeText={(exit) => setNums({ ...nums, exit })} keyboardType="decimal-pad" />
        <Field style={{ flex: 1 }} label={t('trading.size')} value={nums.size} onChangeText={(size) => setNums({ ...nums, size })} keyboardType="decimal-pad" />
      </Row>
      {bad ? <Txt v="caption">{t('common.invalidNumber')}</Txt> : null}
      <Field label={t('trading.rationale')} value={form.rationale} onChangeText={(rationale) => setForm({ ...form, rationale })} multiline />
      <Field label={t('trading.lessons')} value={form.lessons} onChangeText={(lessons) => setForm({ ...form, lessons })} multiline style={{ marginBottom: 0 }} />
    </Sheet>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Txt v="dim" style={{ paddingVertical: space.lg, textAlign: 'center' }}>
      {text}
    </Txt>
  );
}

export default function LearningTopic() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, d, fmtMin, fmtDate } = useI18n();
  const { c } = useTheme();
  const topic = useStore((s) => s.learnTopics[id]);
  const sessionMap = useStore((s) => s.learnSessions);
  const resourceMap = useStore((s) => s.resources);
  const conceptMap = useStore((s) => s.concepts);
  const tradeMap = useStore((s) => s.trades);
  const [tab, setTab] = useState<Tab>('sessions');
  const [editingTopic, setEditingTopic] = useState<LearnTopic | null>(null);
  const [session, setSession] = useState<LearnSession | null>(null);
  const [adding, setAdding] = useState<'resource' | 'idea' | null>(null);
  const [trade, setTrade] = useState<PaperTrade | null>(null);
  const today = todayKey();
  const [from, to] = weekRange(today);

  const sessions = Object.values(sessionMap).filter((s) => s.topicId === id);
  const resources = Object.values(resourceMap)
    .filter((r) => r.topicId === id)
    .sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);
  const ideas = Object.values(conceptMap)
    .filter((k) => k.topicId === id)
    .sort((a, b) => Number(a.understood) - Number(b.understood) || a.createdAt - b.createdAt);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(from, i);
    return { label: d.weekdaysShort[i], value: minutesBetween(sessions, date, date), highlight: date === today };
  });

  if (!topic) return <Screen back title={t('learning.title')}>{null}</Screen>;

  const { fg, soft } = topicColors(c, topic.color);
  const weekMin = minutesBetween(sessions, from, to);
  const totalMin = sessions.reduce((sum, s) => sum + s.minutes, 0);
  const recent = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const trades = Object.values(tradeMap).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const tabs: { value: Tab; label: string }[] = [
    { value: 'sessions', label: t('learning.sessions') },
    { value: 'resources', label: t('learning.resources') },
    { value: 'ideas', label: t('learning.ideas') },
    ...(topic.journal ? [{ value: 'journal' as Tab, label: t('learning.journalTab') }] : []),
  ];
  return (
    <Screen back title={topic.name} right={<IconButton icon="create-outline" onPress={() => setEditingTopic(topic)} label={t('learning.editTopic')} />}>
      <Card bg={soft} style={{ gap: space.md }}>
        <Row>
          <TopicBadge topic={topic} size={52} bg={c.surface} />
          <View style={{ flex: 1 }}>
            <Txt v="caption" color={fg}>
              {t('learning.thisWeek')}
            </Txt>
            <Txt style={{ fontSize: 30, fontWeight: '700', lineHeight: 36 }} color={fg}>
              {fmtMin(weekMin)}
            </Txt>
          </View>
        </Row>
        <MiniBar value={weekMin / Math.max(1, topic.weeklyGoalMin)} color={fg} track={c.surface} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="caption" color={fg}>
            {t('learning.weekOfGoal', { done: fmtMin(weekMin), goal: fmtMin(topic.weeklyGoalMin) })}
          </Txt>
          <Txt v="caption" color={fg}>
            {t('learning.total')} {fmtMin(totalMin)} · {sessions.length} {t('learning.sessionsCount').toLowerCase()}
          </Txt>
        </Row>
      </Card>

      {topic.journal ? (
        <View style={{ marginTop: space.md }}>
          <Banner text={t('trading.disclaimer')} icon="school-outline" />
        </View>
      ) : null}

      <Section>
        <TimerCard topic={topic} onStart={() => router.push({ pathname: '/focus/start', params: { topicId: topic.id } })} onManual={() => setSession(blankLearnSession(topic.id, 30))} />
      </Section>

      <Section title={t('learning.thisWeek')}>
        <Card>
          <BarChart data={week} color={fg} target={Math.round(topic.weeklyGoalMin / 7)} />
        </Card>
      </Section>

      <Section>
        <Segmented<Tab> value={tab} onChange={setTab} options={tabs} />
        <View style={{ marginTop: space.md }}>
          {tab === 'sessions' ? (
            <Card list>
              {recent.length === 0 ? <Empty text={t('learning.noSessions')} /> : null}
              {recent.map((s, i) => (
                <ListRow
                  key={s.id}
                  title={s.topic || fmtDate(s.date)}
                  subtitle={[s.topic ? fmtDate(s.date) : null, s.notes].filter(Boolean).join(' · ') || undefined}
                  last={i === recent.length - 1}
                  onPress={() => setSession(s)}
                  right={
                    <Txt style={{ fontWeight: '600' }} color={fg}>
                      {fmtMin(s.minutes)}
                    </Txt>
                  }
                />
              ))}
            </Card>
          ) : null}

          {tab === 'resources' ? (
            <>
              <Card list>
                {resources.length === 0 ? <Empty text={t('learning.noResources')} /> : null}
                {resources.map((r, i) => (
                  <Row key={r.id} style={{ paddingVertical: space.md, borderBottomWidth: i === resources.length - 1 ? 0 : 1, borderColor: c.border }}>
                    <Pressable hitSlop={8} onPress={() => getState().put('resources', { ...r, done: !r.done })}>
                      <Ionicons name={r.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={r.done ? c.success : c.textFaint} />
                    </Pressable>
                    <Pressable style={{ flex: 1 }} disabled={!r.url} onPress={() => void Linking.openURL(/^https?:\/\//.test(r.url) ? r.url : `https://${r.url}`)}>
                      <Txt color={r.done ? c.textDim : c.text} style={r.done ? { textDecorationLine: 'line-through' } : undefined}>
                        {r.title}
                      </Txt>
                      {r.url ? (
                        <Txt v="caption" color={c.info} numberOfLines={1}>
                          {r.url}
                        </Txt>
                      ) : null}
                    </Pressable>
                    <IconButton icon="close" size={18} color={c.textFaint} onPress={() => getState().remove('resources', r.id)} label={t('common.delete')} />
                  </Row>
                ))}
              </Card>
              <Button kind="secondary" icon="add" label={t('learning.addResource')} onPress={() => setAdding('resource')} style={{ marginTop: space.md }} />
            </>
          ) : null}

          {tab === 'ideas' ? (
            <>
              <Card list>
                {ideas.length === 0 ? <Empty text={t('learning.noIdeas')} /> : null}
                {ideas.map((k, i) => (
                  <Row key={k.id} style={{ paddingVertical: space.md, borderBottomWidth: i === ideas.length - 1 ? 0 : 1, borderColor: c.border }}>
                    <Pressable hitSlop={8} onPress={() => getState().put('concepts', { ...k, understood: !k.understood })} accessibilityLabel={t('trading.understood')}>
                      <Ionicons name={k.understood ? 'bulb' : 'bulb-outline'} size={22} color={k.understood ? c.warning : c.textFaint} />
                    </Pressable>
                    <Txt style={{ flex: 1 }} color={k.understood ? c.textDim : c.text}>
                      {k.title}
                    </Txt>
                    <IconButton icon="close" size={18} color={c.textFaint} onPress={() => getState().remove('concepts', k.id)} label={t('common.delete')} />
                  </Row>
                ))}
              </Card>
              <Button kind="secondary" icon="add" label={t('learning.addIdea')} onPress={() => setAdding('idea')} style={{ marginTop: space.md }} />
            </>
          ) : null}

          {tab === 'journal' && topic.journal ? (
            <>
              <Txt v="caption" style={{ marginBottom: space.sm }}>
                {t('trading.journalNote')}
              </Txt>
              <Card list>
                {trades.length === 0 ? <Empty text={t('common.empty')} /> : null}
                {trades.map((tr, i) => {
                  const result = tr.entry !== null && tr.exit !== null ? ((tr.exit - tr.entry) / tr.entry) * 100 * (tr.side === 'long' ? 1 : -1) : null;
                  return (
                    <ListRow
                      key={tr.id}
                      title={`${tr.symbol} · ${tr.side === 'long' ? t('trading.long') : t('trading.short')}`}
                      subtitle={[fmtDate(tr.date), tr.lessons || tr.rationale].filter(Boolean).join(' · ')}
                      last={i === trades.length - 1}
                      onPress={() => setTrade(tr)}
                      right={result !== null && Number.isFinite(result) ? <Txt color={result >= 0 ? c.success : c.danger}>{`${result >= 0 ? '+' : ''}${result.toFixed(1)}%`}</Txt> : undefined}
                    />
                  );
                })}
              </Card>
              <Button
                kind="secondary"
                icon="add"
                label={t('trading.addTrade')}
                onPress={() => setTrade({ id: uid(), date: today, symbol: '', side: 'long', entry: null, exit: null, size: null, rationale: '', lessons: '', createdAt: Date.now() })}
                style={{ marginTop: space.md }}
              />
            </>
          ) : null}
        </View>
      </Section>

      <SheetPresence item={editingTopic}>{(item) => <TopicSheet key={item.id} topic={item} onClose={() => setEditingTopic(null)} />}</SheetPresence>
      <SheetPresence item={session}>{(item) => <SessionSheet key={item.id} session={item} onClose={() => setSession(null)} />}</SheetPresence>
      <SheetPresence item={adding}>{(item) => <AddSheet key={item} kind={item} topicId={topic.id} onClose={() => setAdding(null)} />}</SheetPresence>
      <SheetPresence item={trade}>{(item) => <TradeSheet key={item.id} trade={item} onClose={() => setTrade(null)} />}</SheetPresence>
    </Screen>
  );
}
