import { useState } from 'react';

import { Button, DateField, Field, Sheet } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { daysUntil } from '@/lib/prep';
import { getState } from '@/lib/store';
import type { Preparation } from '@/lib/types';

type Translate = ReturnType<typeof useI18n>['t'];

export function prepStatus(t: Translate, prep: Preparation, today: string): string {
  const days = daysUntil(prep, today);
  if (days === null) return t('training.prepNoDate');
  if (days === 0) return t('training.prepToday');
  return days > 0 ? t('training.prepCountdown', { days }) : t('training.prepPast');
}

export function PrepSheet({ prep, onClose, footerExtra }: { prep: Preparation | null; onClose: () => void; footerExtra?: React.ReactNode }) {
  const { t } = useI18n();
  const [form, setForm] = useState(prep);
  if (!form) return null;
  const valid = !!form.name.trim();
  const save = () => {
    if (!valid) return;
    getState().put('preps', { ...form, name: form.name.trim() });
    onClose();
  };
  return (
    <Sheet
      visible={!!prep}
      onClose={onClose}
      title={footerExtra ? t('training.prepEdit') : t('training.prepAdd')}
      footer={
        <>
          {footerExtra}
          <Button label={t('common.save')} onPress={save} disabled={!valid} />
        </>
      }
    >
      <Field label={t('training.prepName')} value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder={t('training.prepNamePlaceholder')} />
      <DateField label={t('common.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} clearable style={{ marginBottom: 0 }} />
    </Sheet>
  );
}
