import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useState } from 'react';
import { ActivityIndicator, Image, Platform, View } from 'react-native';

import { FormGroup, FormInput } from '@/components/form';
import { Button, Row, Sheet, Txt, parseNum, tap } from '@/components/ui';
import { defaultGrams, foodItem, isBarcode, kcalFor, lookupBarcode, type Product } from '@/lib/food';
import { useI18n } from '@/lib/i18n';
import { radius, space, useTheme } from '@/lib/theme';
import type { FoodItem } from '@/lib/types';

type Phase = { kind: 'scan' } | { kind: 'loading' } | { kind: 'found'; product: Product } | { kind: 'notFound' } | { kind: 'failed'; barcode: string };

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;
const CAMERA = Platform.OS !== 'web';

export function FoodScanSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (item: FoodItem) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'scan' });
  const [code, setCode] = useState('');
  const [grams, setGrams] = useState('');

  const find = (barcode: string) => {
    setPhase({ kind: 'loading' });
    void lookupBarcode(barcode).then((result) => {
      if (result.status === 'found') {
        setGrams(String(defaultGrams(result.product)));
        setPhase({ kind: 'found', product: result.product });
      } else if (result.status === 'notFound') setPhase({ kind: 'notFound' });
      else setPhase({ kind: 'failed', barcode });
    });
  };

  const scanned = (result: BarcodeScanningResult) => {
    if (!isBarcode(result.data)) return;
    tap();
    find(result.data);
  };

  const restart = () => {
    setCode('');
    setPhase({ kind: 'scan' });
  };

  const close = () => {
    restart();
    onClose();
  };

  const gramsNum = parseNum(grams);
  const validGrams = gramsNum !== null && !Number.isNaN(gramsNum) && gramsNum > 0;

  return (
    <Sheet visible={visible} onClose={close} title={t('nutrition.scanTitle')}>
      {phase.kind === 'scan' ? (
        <>
          {CAMERA && permission?.granted ? (
            <View style={{ height: 240, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' }}>
              <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }} onBarcodeScanned={scanned} />
            </View>
          ) : null}
          {CAMERA && permission?.granted ? (
            <Txt v="caption" center style={{ marginTop: space.sm }}>
              {t('nutrition.scanHint')}
            </Txt>
          ) : null}
          {CAMERA && permission && !permission.granted ? (
            <View style={{ gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surface }}>
              <Txt>{t('nutrition.cameraNeeded')}</Txt>
              {permission.canAskAgain ? <Button kind="secondary" icon="camera-outline" label={t('nutrition.allowCamera')} onPress={() => void requestPermission()} /> : null}
            </View>
          ) : null}
          <FormGroup title={CAMERA ? t('nutrition.orType') : undefined} style={CAMERA ? undefined : { marginTop: 0 }}>
            <FormInput label={t('nutrition.barcode')} value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="4860…" />
          </FormGroup>
          <Button kind="secondary" icon="search" label={t('nutrition.find')} disabled={!isBarcode(code)} onPress={() => find(code.trim())} style={{ marginTop: space.md }} />
        </>
      ) : null}

      {phase.kind === 'loading' ? (
        <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <ActivityIndicator color={c.accent} />
          <Txt v="caption">{t('nutrition.searching')}</Txt>
        </View>
      ) : null}

      {phase.kind === 'notFound' || phase.kind === 'failed' ? (
        <View style={{ gap: space.md, paddingVertical: space.md }}>
          <Txt>{phase.kind === 'notFound' ? t('nutrition.notFound') : t('nutrition.lookupFailed')}</Txt>
          <Row>
            {phase.kind === 'failed' ? <Button flex kind="secondary" icon="refresh" label={t('nutrition.retry')} onPress={() => find(phase.barcode)} /> : null}
            <Button flex icon="barcode-outline" label={t('nutrition.scanAgain')} onPress={restart} />
          </Row>
        </View>
      ) : null}

      {phase.kind === 'found' ? (
        <View style={{ gap: space.md }}>
          <Row style={{ gap: space.md }}>
            {phase.product.image ? <Image source={{ uri: phase.product.image }} style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: c.surface }} resizeMode="contain" /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="h3" numberOfLines={2}>
                {phase.product.name}
              </Txt>
              {phase.product.brand ? (
                <Txt v="caption" numberOfLines={1}>
                  {phase.product.brand}
                </Txt>
              ) : null}
              <Txt v="caption">{phase.product.kcal100 !== null ? t('nutrition.per100', { kcal: Math.round(phase.product.kcal100) }) : t('nutrition.noKcal')}</Txt>
            </View>
          </Row>
          {phase.product.kcal100 !== null ? (
            <>
              <FormGroup style={{ marginTop: 0 }}>
                <FormInput label={t('nutrition.amount')} value={grams} onChangeText={setGrams} keyboardType="decimal-pad" error={grams.trim() && !validGrams ? t('common.invalidNumber') : null} />
              </FormGroup>
              <Button
                icon="add"
                label={t('nutrition.addProduct', { kcal: validGrams ? kcalFor(phase.product, gramsNum as number) ?? 0 : 0 })}
                disabled={!validGrams}
                onPress={() => {
                  const item = foodItem(phase.product, gramsNum as number);
                  if (!item) return;
                  onAdd(item);
                  close();
                }}
              />
            </>
          ) : null}
          <Button kind="ghost" icon="barcode-outline" label={t('nutrition.scanAgain')} onPress={restart} />
          <Txt v="caption" center>
            {t('nutrition.source')}
          </Txt>
        </View>
      ) : null}
    </Sheet>
  );
}
