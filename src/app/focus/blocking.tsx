import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AppPicker } from '@/components/app-picker';
import { Banner, Button, Card, ChipGroup, Empty, Field, IconButton, Row, Screen, Section, Sheet, SwitchRow, TimeField, Txt, WeekdayPicker, SheetPresence } from '@/components/ui';
import { getBlocker, type BlockAuth } from '@/lib/blocker';
import { timeToMinutes, uid } from '@/lib/dates';
import { applySchedules, MIN_BLOCK_MINUTES, removeAllRestrictions, scheduleInWindow, type ScheduleApplyResult } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { BlockSchedule, BlockSelection } from '@/lib/types';

function useShieldText() {
  const { t } = useI18n();
  return { title: t('focus.shieldTitle'), subtitle: t('focus.shieldSubtitle'), button: t('focus.shieldButton') };
}

function ScheduleSheet({ initial, onClose, onSaved }: { initial: BlockSchedule; onClose: () => void; onSaved: (r: ScheduleApplyResult) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const selections = useStore((s) => s.blockSelections);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<BlockSchedule>) => setForm((f) => ({ ...f, ...patch }));
  const span = (timeToMinutes(form.end) - timeToMinutes(form.start) + 1440) % 1440;
  const tooShort = span < MIN_BLOCK_MINUTES;
  const invalid = tooShort || !form.selectionId || form.weekdays.length === 0;
  const exists = !!getState().blockSchedules[form.id];

  const save = async () => {
    setTried(true);
    if (invalid) return;
    getState().put('blockSchedules', { ...form, name: form.name.trim() || `${form.start}–${form.end}` });
    onClose();
    onSaved(await applySchedules());
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={exists ? form.name : t('focus.scheduleNew')}
      footer={
        <Row>
          {exists ? (
            <Button
              kind="danger"
              icon="trash-outline"
              label={t('common.delete')}
              onPress={async () => {
                getState().remove('blockSchedules', form.id);
                onClose();
                onSaved(await applySchedules());
              }}
            />
          ) : null}
          <Button flex label={t('common.save')} onPress={() => void save()} />
        </Row>
      }
    >
      <View style={{ gap: space.md }}>
        <Field label={t('common.name')} value={form.name} onChangeText={(name) => set({ name })} style={{ marginBottom: 0 }} />
        <WeekdayPicker value={form.weekdays} onChange={(weekdays) => set({ weekdays })} />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <TimeField label={t('focus.scheduleStart')} value={form.start} onChange={(start) => set({ start })} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label={t('focus.scheduleEnd')} value={form.end} onChange={(end) => set({ end })} />
          </View>
        </Row>
        {tried && tooShort ? (
          <Txt v="caption" color={c.danger}>
            {t('focus.scheduleMin')}
          </Txt>
        ) : null}
        <Txt v="label">{t('focus.blockApps')}</Txt>
        <ChipGroup<string>
          value={form.selectionId ?? ''}
          onChange={(id) => set({ selectionId: id || null })}
          options={Object.values(selections).map((s) => ({ value: s.id, label: s.name }))}
        />
        <SwitchRow label={t('wealth.bill.active')} value={form.enabled} onChange={(enabled) => set({ enabled })} />
      </View>
    </Sheet>
  );
}

function SelectionRow({ selection, onPick, onRename }: { selection: BlockSelection; onPick: () => void; onRename: () => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const empty = selection.apps + selection.categories + selection.domains === 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
      <Pressable style={{ flex: 1, gap: 2 }} onPress={onPick}>
        <Txt>{selection.name}</Txt>
        <Txt v="caption" color={empty ? c.warning : undefined}>
          {empty ? t('focus.selectionEmpty') : t('focus.selectionCounts', { apps: selection.apps, categories: selection.categories, domains: selection.domains })}
        </Txt>
      </Pressable>
      <IconButton icon="apps" size={20} color={c.accent} onPress={onPick} label={t('focus.selectionPick')} />
      <IconButton icon="create-outline" size={20} color={c.textDim} onPress={onRename} label={t('common.edit')} />
    </View>
  );
}

export default function BlockingScreen() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const shield = useShieldText();
  const selections = useStore((s) => s.blockSelections);
  const schedules = useStore((s) => s.blockSchedules);
  const timer = useStore((s) => s.settings.focusTimer);
  const blocker = getBlocker();
  const [auth, setAuth] = useState<BlockAuth>(() => blocker.status());
  const [picking, setPicking] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<BlockSelection | null>(null);
  const [editing, setEditing] = useState<BlockSchedule | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const selList = Object.values(selections).sort((a, b) => a.createdAt - b.createdAt);
  const schedList = Object.values(schedules).sort((a, b) => a.createdAt - b.createdAt);
  const activeSchedules = schedList.filter((s) => scheduleInWindow(s));

  const request = async () => {
    const status = await blocker.request();
    setAuth(status);
    if (status === 'approved') blocker.configureShield(shield);
  };

  const describe = (r: ScheduleApplyResult) =>
    setResult(
      r.ok
        ? t('focus.scheduleApplied', { count: r.count })
        : r.error === 'tooMany'
          ? t('focus.scheduleTooMany')
          : r.error === 'unavailable'
            ? t('focus.blockNeedsAuth')
            : t('focus.scheduleFailed', { detail: r.detail ?? '' }),
    );

  const newSelection = () => {
    const id = uid();
    getState().put('blockSelections', { id, name: `${t('focus.selectionNew')} ${selList.length + 1}`, apps: 0, categories: 0, domains: 0, createdAt: Date.now(), updatedAt: Date.now() });
    setPicking(id);
  };

  return (
    <Screen back title={t('focus.blocking')}>
      <Txt style={{ marginTop: space.sm }}>{t('focus.blockingIntro')}</Txt>
      <Txt v="caption" style={{ marginTop: space.sm }}>
        {t('focus.blockingOverride')}
      </Txt>

      {blocker.unavailable ? (
        <Section title={t('focus.unavailableTitle')} icon="information-circle" color={c.info}>
          <Card tone="info">
            <Txt>{blocker.unavailable === 'android' ? t('focus.unavailableAndroid') : t('focus.unavailableExpoGo')}</Txt>
          </Card>
        </Section>
      ) : (
        <>
          <Section title={t('focus.authStatus')} icon="shield-checkmark" color={auth === 'approved' ? c.success : c.warning}>
            <Card style={{ gap: space.md }}>
              <Txt v="h3" color={auth === 'approved' ? c.success : auth === 'denied' ? c.danger : c.text}>
                {auth === 'approved' ? t('focus.authApproved') : auth === 'denied' ? t('focus.authDenied') : t('focus.authNotDetermined')}
              </Txt>
              {auth === 'denied' ? <Txt>{t('focus.authDeniedHelp')}</Txt> : null}
              {auth !== 'approved' ? (
                <>
                  <Txt v="caption">{t('focus.authWhy')}</Txt>
                  <Button icon="shield-checkmark-outline" label={t('focus.authRequest')} onPress={() => void request()} />
                  {auth === 'denied' ? <Button kind="secondary" icon="settings-outline" label={t('focus.openIosSettings')} onPress={() => void Linking.openSettings()} /> : null}
                </>
              ) : (
                <Button kind="ghost" label={t('focus.authRevoke')} onPress={async () => setAuth(await blocker.revoke())} />
              )}
            </Card>
          </Section>

          {auth === 'approved' ? (
            <>
              <Section title={t('focus.activeNow')} icon="lock-closed" color={c.danger}>
                <Card style={{ gap: space.sm }}>
                  {!timer.block && activeSchedules.length === 0 ? <Txt v="caption">{t('focus.activeNone')}</Txt> : null}
                  {timer.block ? <Txt>{t('focus.statusActiveBody', { name: selections[timer.block.selectionId]?.name ?? '', time: new Date(timer.block.until).toTimeString().slice(0, 5) })}</Txt> : null}
                  {activeSchedules.map((s) => (
                    <Txt key={s.id}>
                      {s.name} · {s.start}–{s.end} · {selections[s.selectionId ?? '']?.name}
                    </Txt>
                  ))}
                  <Button kind="danger" icon="lock-open-outline" label={t('focus.removeAll')} onPress={() => setConfirmRemove(true)} />
                </Card>
              </Section>

              <Section title={t('focus.selections')} action={<IconButton icon="add" onPress={newSelection} label={t('focus.selectionNew')} />}>
                <Txt v="caption" style={{ marginBottom: space.sm }}>
                  {t('focus.selectionsHint')}
                </Txt>
                <Card list>
                  {selList.length === 0 ? <Empty icon="apps-outline" text={t('focus.selectionsHint')} action={<Button small icon="add" label={t('focus.selectionNew')} onPress={newSelection} />} /> : null}
                  {selList.map((s) => (
                    <SelectionRow key={s.id} selection={s} onPick={() => setPicking(s.id)} onRename={() => setRenaming(s)} />
                  ))}
                </Card>
              </Section>

              <Section
                title={t('focus.schedules')}
                action={
                  selList.length > 0 ? (
                    <IconButton
                      icon="add"
                      onPress={() => setEditing({ id: uid(), name: '', weekdays: [0, 1, 2, 3, 4], start: '09:00', end: '13:00', selectionId: selList[0].id, enabled: true, createdAt: Date.now() })}
                      label={t('focus.scheduleNew')}
                    />
                  ) : undefined
                }
              >
                <Txt v="caption" style={{ marginBottom: space.sm }}>
                  {t('focus.schedulesHint')}
                </Txt>
                {result ? (
                  <View style={{ marginBottom: space.sm }}>
                    <Banner tone="info" text={result} />
                  </View>
                ) : null}
                <Card list>
                  {schedList.length === 0 ? (
                    <Txt v="caption" style={{ paddingVertical: space.md }}>
                      —
                    </Txt>
                  ) : null}
                  {schedList.map((s) => (
                    <Pressable key={s.id} onPress={() => setEditing(s)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Txt>{s.name}</Txt>
                        <Txt v="caption">
                          {s.weekdays.map((w) => d.weekdaysShort[w]).join(' ')} · {s.start}–{s.end} · {selections[s.selectionId ?? '']?.name ?? '—'}
                          {scheduleInWindow(s) ? ` · ${t('focus.scheduleNow')}` : ''}
                        </Txt>
                      </View>
                      <Txt v="caption" color={s.enabled ? c.success : c.textFaint}>
                        {s.enabled ? '●' : '○'}
                      </Txt>
                    </Pressable>
                  ))}
                </Card>
              </Section>
            </>
          ) : null}
        </>
      )}

      {picking ? (
        <AppPicker
          selectionId={picking}
          header={t('focus.pickerHeader')}
          onChange={(counts) => {
            const s = getState().blockSelections[picking];
            if (s) getState().put('blockSelections', { ...s, ...counts, updatedAt: Date.now() });
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}

      <SheetPresence item={renaming}>
        {(renaming) => (
        <Sheet
          visible
          onClose={() => setRenaming(null)}
          title={t('focus.selectionName')}
          footer={
            <Row>
              <Button
                kind="danger"
                icon="trash-outline"
                label={t('common.delete')}
                onPress={() => {
                  const id = renaming.id;
                  getState().remove('blockSelections', id);
                  getState().put(
                    'focusPresets',
                    ...Object.values(getState().focusPresets)
                      .filter((p) => p.selectionId === id)
                      .map((p) => ({ ...p, selectionId: null })),
                  );
                  getState().put(
                    'blockSchedules',
                    ...Object.values(getState().blockSchedules)
                      .filter((s) => s.selectionId === id)
                      .map((s) => ({ ...s, selectionId: null, enabled: false })),
                  );
                  setRenaming(null);
                  void applySchedules().then(describe);
                }}
              />
              <Button
                flex
                label={t('common.save')}
                onPress={() => {
                  getState().put('blockSelections', { ...renaming, name: renaming.name.trim() || t('focus.selectionNew'), updatedAt: Date.now() });
                  setRenaming(null);
                }}
              />
            </Row>
          }
        >
          <Field value={renaming.name} onChangeText={(name) => setRenaming({ ...renaming, name })} style={{ marginBottom: 0 }} />
        </Sheet>
        )}
      </SheetPresence>

      <SheetPresence item={editing}>{(item) => <ScheduleSheet key={item.id} initial={item} onClose={() => setEditing(null)} onSaved={describe} />}</SheetPresence>

      <SheetPresence item={confirmRemove}>
        {() => (
        <Sheet
          visible
          onClose={() => setConfirmRemove(false)}
          title={t('focus.removeAll')}
          footer={
            <View style={{ gap: space.sm }}>
              <Button
                kind="danger"
                label={t('focus.removeAll')}
                onPress={() => {
                  removeAllRestrictions();
                  setConfirmRemove(false);
                  setResult(t('focus.activeNone'));
                }}
              />
              <Button kind="secondary" label={t('common.cancel')} onPress={() => setConfirmRemove(false)} />
            </View>
          }
        >
          <Txt>{t('focus.removeAllBody')}</Txt>
        </Sheet>
        )}
      </SheetPresence>
    </Screen>
  );
}
