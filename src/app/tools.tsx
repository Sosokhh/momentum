import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { TopicBadge } from '@/components/learn';
import { ToolSwitches } from '@/components/tool-switches';
import { TrackerSheet } from '@/components/tracker-sheet';
import { Button, Card, IconButton, Row, Screen, Section, Txt, SheetPresence } from '@/components/ui';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { blankTracker, sortedTrackers, deleteTracker } from '@/lib/trackers';
import type { Tracker } from '@/lib/types';

export default function ToolsScreen() {
  const { t } = useI18n();
  const { c } = useTheme();
  const trackerMap = useStore((s) => s.trackers);
  const [editing, setEditing] = useState<Tracker | null>(null);
  const trackers = sortedTrackers(trackerMap);

  return (
    <Screen back title={t('tools.title')}>
      <Txt v="caption" style={{ marginTop: space.sm }}>
        {t('tools.hint')}
      </Txt>

      <Section title={t('tools.builtIn')} style={{ marginTop: space.xl }}>
        <ToolSwitches />
        <Txt v="caption" style={{ marginTop: space.sm }}>
          {t('tools.always')}
        </Txt>
      </Section>

      <Section title={t('tools.mine')}>
        <Txt v="caption" style={{ marginBottom: space.sm }}>
          {t('tools.mineHint')}
        </Txt>
        {trackers.length > 0 ? (
          <Card list>
            {trackers.map((tr, i) => (
              <SwipeToDelete key={tr.id} name={tr.name} onDelete={() => deleteTracker(tr.id)}>
              <Row style={{ paddingVertical: space.sm, borderBottomWidth: i === trackers.length - 1 ? 0 : 1, borderColor: c.border }}>
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/tracker/[id]', params: { id: tr.id } })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <TopicBadge topic={tr} size={36} />
                  <Txt style={{ flex: 1, fontWeight: '600' }}>{tr.name}</Txt>
                </Pressable>
                <IconButton icon="create-outline" size={20} color={c.textDim} onPress={() => setEditing(tr)} label={t('tracker.edit')} />
              </Row>
              </SwipeToDelete>
            ))}
          </Card>
        ) : null}
        <Button kind="secondary" icon="add" label={t('tools.create')} onPress={() => setEditing(blankTracker(trackers.length))} style={{ marginTop: space.md }} />
      </Section>

      <SheetPresence item={editing}>{(item) => <TrackerSheet key={item.id} tracker={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
