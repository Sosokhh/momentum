import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PickerSheet } from '@/components/form';
import { TopicBadge } from '@/components/learn';
import { openSos, RecoverySheet } from '@/components/recovery';
import { Button, Card, IconButton, Row, Screen, SheetPresence, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { blankRecovery, logsFor, sortedRecoveries, splitDuration, streakStart } from '@/lib/recovery';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/today';
import type { Recovery } from '@/lib/types';

export default function RecoveryList() {
  const { t } = useI18n();
  const { c } = useTheme();
  const items = useStore((s) => s.recoveries);
  const logs = useStore((s) => s.urgeLogs);
  const now = useNow(60000);
  const [editing, setEditing] = useState<Recovery | null>(null);
  const [choosing, setChoosing] = useState(false);
  const list = sortedRecoveries(items);
  const add = () => setEditing(blankRecovery(list.length));
  const sos = () => (list.length === 1 ? openSos(list[0].id) : setChoosing(true));

  return (
    <Screen back title={t('recovery.title')} right={<IconButton icon="add" filled onPress={add} label={t('recovery.add')} />}>
      {list.length === 0 ? (
        <Card style={{ gap: space.md, marginTop: space.sm }}>
          <Txt>{t('recovery.intro')}</Txt>
          <Button icon="add" label={t('recovery.add')} onPress={add} />
        </Card>
      ) : (
        <View style={{ gap: space.xs, marginTop: space.sm }}>
          <Button icon="hand-left" label={t('recovery.sos')} onPress={sos} />
          <Txt v="caption" style={{ textAlign: 'center' }}>
            {t('recovery.sosHint')}
          </Txt>
        </View>
      )}

      {list.length > 0 ? (
          <View style={{ gap: space.sm, marginTop: space.xl }}>
            {list.map((item) => {
              const own = logsFor(logs, item.id);
              const free = splitDuration(now - streakStart(item, own));
              return (
                <Card key={item.id} onPress={() => router.push({ pathname: '/recovery/[id]', params: { id: item.id } })}>
                  <Row>
                    <TopicBadge topic={item} />
                    <Txt style={{ flex: 1, fontWeight: '600' }}>{item.name}</Txt>
                    <Txt numberOfLines={1} color={c.textDim} style={{ flexShrink: 0, fontSize: 16, fontWeight: '500', fontVariant: ['tabular-nums'] }}>
                      {free.days} {t('recovery.days')}
                    </Txt>
                    <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
                  </Row>
                </Card>
              );
            })}
          </View>
      ) : null}

      <PickerSheet<string>
        visible={choosing}
        title={t('recovery.choose')}
        options={list.map((x) => ({ value: x.id, label: x.name, leading: <TopicBadge topic={x} size={28} /> }))}
        value=""
        onChange={openSos}
        onClose={() => setChoosing(false)}
      />
      <SheetPresence item={editing}>{(item) => <RecoverySheet key={item.id} item={item} onClose={() => setEditing(null)} onCreated={(x) => (x.kind ? router.push({ pathname: '/recovery/[id]', params: { id: x.id, setup: '1' } }) : undefined)} />}</SheetPresence>
    </Screen>
  );
}
