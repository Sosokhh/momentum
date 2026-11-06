import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, ChipGroup, Sheet, Txt } from '@/components/ui';
import { getBlocker } from '@/lib/blocker';
import { MIN_BLOCK_MINUTES } from '@/lib/focus';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export function BlockChoice({ value, onChange, minutes }: { value: string; onChange: (id: string) => void; minutes: number }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const selections = useStore((s) => s.blockSelections);
  const blocker = getBlocker();
  if (blocker.unavailable) {
    return (
      <Txt v="caption" color={c.textDim}>
        {t('focus.blockUnavailableShort')}
      </Txt>
    );
  }
  if (blocker.status() !== 'approved') {
    return (
      <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
        <Txt v="caption">{t('focus.blockNeedsAuth')}</Txt>
        <Button small kind="secondary" icon="shield-checkmark-outline" label={t('focus.blocking')} onPress={() => router.push('/focus/blocking')} />
      </View>
    );
  }
  const list = Object.values(selections).sort((a, b) => a.createdAt - b.createdAt);
  return (
    <View style={{ gap: space.sm }}>
      <ChipGroup<string> value={value} onChange={onChange} options={[{ value: '', label: t('focus.noBlock') }, ...list.map((s) => ({ value: s.id, label: s.name }))]} />
      {value && minutes < MIN_BLOCK_MINUTES ? (
        <Txt v="caption" color={c.warning}>
          {t('focus.blockTooShort')}
        </Txt>
      ) : null}
      {list.length === 0 ? <Button small kind="ghost" icon="add" label={t('focus.selectionNew')} onPress={() => router.push('/focus/blocking')} /> : null}
    </View>
  );
}

export function EndConfirm({ doneMin, blocked, onKeep, onEnd }: { doneMin: number; blocked: boolean; onKeep: () => void; onEnd: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet
      visible
      onClose={onKeep}
      title={t('focus.endConfirmTitle')}
      footer={
        <View style={{ gap: space.sm }}>
          <Button label={t('focus.keepGoing')} onPress={onKeep} />
          <Button kind="danger" label={t('focus.endNow')} onPress={onEnd} />
        </View>
      }
    >
      <Txt>{doneMin < 1 ? t('focus.endConfirmEmpty') : t('focus.endConfirmBody', { done: doneMin })}</Txt>
      {blocked ? (
        <Txt v="caption" style={{ marginTop: space.sm }}>
          {t('focus.endConfirmBlocked')}
        </Txt>
      ) : null}
    </Sheet>
  );
}
