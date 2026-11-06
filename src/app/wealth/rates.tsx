import { useState } from 'react';
import { View } from 'react-native';

import { useFinance } from '@/components/money';
import { Button, Card, DateField, Empty, Field, IconButton, Screen, Section, Segmented, Txt } from '@/components/ui';
import { todayKey, uid } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { getState } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { FxRate } from '@/lib/types';

export default function RatesScreen() {
  const { t, fmtDate } = useI18n();
  const { c } = useTheme();
  const finance = useFinance();
  const [currency, setCurrency] = useState<FxRate['currency']>('USD');
  const [rateText, setRateText] = useState('');
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const value = Number(rateText.replace(',', '.').trim());
  const invalid = rateText.trim() === '' || !Number.isFinite(value) || value <= 0;
  const rates = Object.values(finance.fxRates).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const add = () => {
    setTried(true);
    if (invalid) return;
    getState().put('fxRates', { id: uid(), currency, gel: value, date, note: note.trim(), createdAt: Date.now() });
    setRateText('');
    setNote('');
    setTried(false);
  };

  return (
    <Screen back title={t('wealth.rates')}>
      <Card tone="info" style={{ marginTop: space.md }}>
        <Txt v="caption" color={c.text}>
          {t('wealth.rate.note')}
        </Txt>
      </Card>
      <Section title={t('wealth.addRate')}>
        <Segmented<FxRate['currency']>
          value={currency}
          onChange={setCurrency}
          options={[
            { value: 'USD', label: '1 USD' },
            { value: 'EUR', label: '1 EUR' },
          ]}
        />
        <View style={{ height: space.md }} />
        <Field label={t('wealth.rate.perUnit')} value={rateText} onChangeText={setRateText} keyboardType="decimal-pad" placeholder="2.70" error={tried && invalid ? t('wealth.rate.invalid') : null} />
        <DateField label={t('common.date')} value={date} onChange={setDate} />
        <Field label={t('common.note')} value={note} onChangeText={setNote} />
        <Button icon="add" label={t('common.add')} onPress={add} />
      </Section>
      <Section title={t('wealth.rates')}>
        <Card list>
          {rates.length === 0 ? <Empty icon="cash-outline" text={t('wealth.rate.empty')} /> : null}
          {rates.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontWeight: '600' }}>
                  1 {r.currency} = {r.gel} ₾
                </Txt>
                <Txt v="caption">{[fmtDate(r.date), r.note].filter(Boolean).join(' · ')}</Txt>
              </View>
              <IconButton icon="close" size={18} color={c.textDim} onPress={() => getState().remove('fxRates', r.id)} label={t('common.delete')} />
            </View>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
