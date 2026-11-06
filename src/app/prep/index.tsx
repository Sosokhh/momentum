import { router } from 'expo-router';
import { useState } from 'react';

import { PrepSheet, prepStatus } from '@/components/prep';
import { Button, Card, Empty, IconButton, ListRow, Screen, Section, Txt, SheetPresence } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { SwipeToDelete } from '@/components/swipe-delete';
import { deletePrep } from '@/lib/deletes';
import { useI18n } from '@/lib/i18n';
import { sortPreps } from '@/lib/prep';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Preparation } from '@/lib/types';

export default function Preparations() {
  const { t, fmtDate } = useI18n();
  const { c } = useTheme();
  const preps = useStore((s) => s.preps);
  const goals = useStore((s) => s.skiGoals);
  const [editing, setEditing] = useState<Preparation | null>(null);
  const today = todayKey();
  const list = sortPreps(Object.values(preps), today);
  const add = () => setEditing({ id: uid(), name: '', date: '', createdAt: Date.now() });

  return (
    <Screen back title={t('training.prepTitle')} right={<IconButton icon="add" filled onPress={add} label={t('training.prepAdd')} />}>
      <Txt v="dim">{t('training.prepIntro')}</Txt>
      <Section>
        {list.length === 0 ? (
          <Empty icon="flag-outline" text={t('training.prepEmpty')} action={<Button label={t('training.prepAdd')} onPress={add} />} />
        ) : (
          <Card list>
            {list.map((p, i) => {
              const count = Object.values(goals).filter((g) => g.prepId === p.id).length;
              return (
                <SwipeToDelete key={p.id} name={p.name} onDelete={() => deletePrep(p.id)}>
                <ListRow
                  icon="flag"
                  iconColor={c.ski}
                  iconBg={c.skiSoft}
                  title={p.name}
                  subtitle={[prepStatus(t, p, today), p.date ? fmtDate(p.date) : null, t('training.prepGoalCount', { count })].filter(Boolean).join(' · ')}
                  last={i === list.length - 1}
                  onPress={() => router.push(`/prep/${p.id}`)}
                />
                </SwipeToDelete>
              );
            })}
          </Card>
        )}
      </Section>
      <SheetPresence item={editing}>{(item) => <PrepSheet key={item.id} prep={item} onClose={() => setEditing(null)} />}</SheetPresence>
    </Screen>
  );
}
