import { useState } from 'react';
import { View } from 'react-native';

import { PinDots, PinPad } from '@/components/pin-pad';
import { Segmented, Sheet, Txt } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { checkPin, clearPin, setPin } from '@/lib/pin';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

type Mode = 'set' | 'change' | 'remove';
type Step = 'current' | 'new' | 'confirm';

export function PinSetupSheet({ mode, onClose }: { mode: Mode; onClose: (changed: boolean) => void }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const savedLength = useStore((s) => s.settings.pinLength);
  const [step, setStep] = useState<Step>(mode === 'set' ? 'new' : 'current');
  const [length, setLength] = useState<4 | 6>(4);
  const [value, setValue] = useState('');
  const [first, setFirst] = useState('');
  const [errors, setErrors] = useState(0);
  const [message, setMessage] = useState('');
  const target = step === 'current' ? savedLength : length;

  const fail = (msg: string) => {
    setErrors((e) => e + 1);
    setMessage(msg);
    setValue('');
  };

  const onChange = (v: string) => {
    setValue(v);
    setMessage('');
    if (v.length < target) return;
    if (step === 'current') {
      void checkPin(v).then((ok) => {
        if (!ok) return fail(t('lock.wrongShort'));
        if (mode === 'remove') {
          clearPin();
          onClose(true);
          return;
        }
        setValue('');
        setStep('new');
      });
      return;
    }
    if (step === 'new') {
      setFirst(v);
      setValue('');
      setStep('confirm');
      return;
    }
    if (v !== first) {
      setFirst('');
      setStep('new');
      fail(t('lock.mismatch'));
      return;
    }
    void setPin(v).then(() => onClose(true));
  };

  const title = step === 'current' ? t('lock.currentPin') : step === 'new' ? t('lock.newPin') : t('lock.confirmPin');

  return (
    <Sheet visible onClose={() => onClose(false)} title={mode === 'remove' ? t('lock.removePin') : mode === 'change' ? t('lock.changePin') : t('lock.setPin')}>
      <View style={{ alignItems: 'center', gap: space.lg, paddingBottom: space.md }}>
        <Txt v="h3" center>
          {title}
        </Txt>
        {step === 'new' ? (
          <View style={{ alignSelf: 'stretch' }}>
            <Segmented<'4' | '6'>
              value={String(length) as '4' | '6'}
              onChange={(v) => {
                setLength(Number(v) as 4 | 6);
                setValue('');
              }}
              options={[
                { value: '4', label: t('lock.digits', { n: 4 }) },
                { value: '6', label: t('lock.digits', { n: 6 }) },
              ]}
            />
          </View>
        ) : null}
        <PinDots length={target} filled={value.length} error={errors} />
        <Txt v="caption" color={message ? c.danger : c.textDim}>
          {message || ' '}
        </Txt>
        <PinPad value={value} maxLength={target} onChange={onChange} deleteLabel={t('lock.delete')} />
      </View>
    </Sheet>
  );
}
