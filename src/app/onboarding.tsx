import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { MiniBar } from '@/components/charts';
import { TopicBadge } from '@/components/learn';
import { ToolSwitches } from '@/components/tool-switches';
import { Banner, Button, Card, Chip, Field, IconButton, Row, Screen, Section, Segmented, Txt, type IconName } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { toolEnabled } from '@/lib/nav';
import { getPermission, requestPermission, type PermissionState } from '@/lib/notifications';
import { HABIT_SUGGESTIONS, habitFromSuggestion, TOPIC_SUGGESTIONS, topicFromSuggestion } from '@/lib/seed';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { Language, ThemePref } from '@/lib/types';

const TOTAL = 4;

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export default function Onboarding() {
  const { t, d, lang } = useI18n();
  const { c } = useTheme();
  const settings = useStore((s) => s.settings);
  const existingHabits = useStore((s) => s.habits);
  const existingTopics = useStore((s) => s.learnTopics);
  const [step, setStep] = useState(1);
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [habits, setHabits] = useState<string[]>(() => HABIT_SUGGESTIONS.filter((h) => existingHabits[h.id]).map((h) => h.id));
  const [topics, setTopics] = useState<string[]>(() => TOPIC_SUGGESTIONS.filter((x) => existingTopics[x.id]).map((x) => x.id));
  const learningOn = toolEnabled('trading', settings.tools);

  useEffect(() => {
    void getPermission().then(setPerm);
  }, [step]);

  const applyPicks = () => {
    const s = getState();
    const habitOrder = Object.keys(s.habits).length;
    s.put('habits', ...habits.filter((id) => !s.habits[id]).map((id, i) => habitFromSuggestion(id, lang, habitOrder + i)!));
    if (learningOn) {
      const topicOrder = Object.keys(s.learnTopics).length;
      s.put('learnTopics', ...topics.filter((id) => !s.learnTopics[id]).map((id, i) => topicFromSuggestion(id, lang, topicOrder + i)!));
    }
  };

  const finish = (complete: boolean) => {
    applyPicks();
    getState().updateSettings({ onboarded: true, setupComplete: complete || settings.setupComplete });
    router.replace('/');
  };

  const titles = [t('onboarding.s1'), t('onboarding.sTools'), t('onboarding.sStart'), t('onboarding.s8')];

  return (
    <Screen
      title={step === 1 ? t('onboarding.title') : titles[step - 1]}
      subtitle={t('onboarding.step', { n: step, total: TOTAL })}
      footer={
        <Row>
          {step > 1 ? <IconButton icon="chevron-back" filled onPress={() => setStep(step - 1)} label={t('common.back')} /> : null}
          <Button flex label={step === TOTAL ? t('onboarding.finish') : t('common.next')} onPress={() => (step === TOTAL ? finish(true) : setStep(step + 1))} />
        </Row>
      }
    >
      <MiniBar value={step / TOTAL} height={4} />
      <Button small kind="ghost" label={t('onboarding.finishLater')} onPress={() => finish(false)} style={{ alignSelf: 'flex-end', marginTop: space.xs }} />

      {step === 1 ? (
        <Section style={{ marginTop: space.lg }}>
          <Txt v="dim" style={{ marginBottom: space.lg }}>
            {t('onboarding.intro')}
          </Txt>
          <Field label={t('lock.yourName')} placeholder={t('lock.namePlaceholder')} value={settings.userName} onChangeText={(userName) => getState().updateSettings({ userName })} />
          <Txt v="label" style={{ marginBottom: space.sm }}>
            {t('settings.language')}
          </Txt>
          <Segmented<Language>
            value={settings.language}
            onChange={(language) => getState().updateSettings({ language })}
            options={[
              { value: 'ka', label: 'ქართული' },
              { value: 'en', label: 'English' },
            ]}
          />
          <Txt v="label" style={{ marginTop: space.xl, marginBottom: space.sm }}>
            {t('settings.theme')}
          </Txt>
          <Segmented<ThemePref>
            value={settings.theme}
            onChange={(theme) => getState().updateSettings({ theme })}
            options={(['system', 'light', 'dark'] as ThemePref[]).map((v) => ({ value: v, label: d.settings.themes[v] }))}
          />
          <Txt v="caption" style={{ marginTop: space.xl }}>
            {t('settings.privacy')}
          </Txt>
        </Section>
      ) : null}

      {step === 2 ? (
        <Section style={{ marginTop: space.lg }}>
          <Txt v="dim" style={{ marginBottom: space.md }}>
            {t('onboarding.sToolsBody')}
          </Txt>
          <ToolSwitches />
          <Txt v="caption" style={{ marginTop: space.md }}>
            {t('onboarding.trackersLater')}
          </Txt>
        </Section>
      ) : null}

      {step === 3 ? (
        <Section style={{ marginTop: space.lg }}>
          <Txt v="dim" style={{ marginBottom: space.lg }}>
            {t('onboarding.sStartBody')}
          </Txt>
          <Txt v="label" style={{ marginBottom: space.sm }}>
            {t('onboarding.habits')}
          </Txt>
          <Card list>
            {HABIT_SUGGESTIONS.map((h, i) => {
              const on = habits.includes(h.id);
              const unit = h.unit[lang];
              return (
                <Pressable
                  key={h.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => setHabits(toggle(habits, h.id))}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: i === HABIT_SUGGESTIONS.length - 1 ? 0 : 1, borderColor: c.border }}
                >
                  <Ionicons name={h.icon as IconName} size={22} color={on ? c.accent : c.textDim} />
                  <View style={{ flex: 1 }}>
                    <Txt>{h.name[lang]}</Txt>
                    {h.target !== null ? <Txt v="caption">{`${h.target} ${unit}`.trim()}</Txt> : null}
                  </View>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? c.accent : c.textFaint} />
                </Pressable>
              );
            })}
          </Card>

          {learningOn ? (
            <>
              <Txt v="label" style={{ marginTop: space.xl, marginBottom: space.sm }}>
                {t('onboarding.topics')}
              </Txt>
              <Row wrap>
                {TOPIC_SUGGESTIONS.map((x) => (
                  <Chip key={x.id} label={x.name[lang]} selected={topics.includes(x.id)} onPress={() => setTopics(toggle(topics, x.id))} />
                ))}
              </Row>
              {topics.length > 0 ? (
                <Row style={{ marginTop: space.sm }}>
                  {TOPIC_SUGGESTIONS.filter((x) => topics.includes(x.id)).map((x) => (
                    <TopicBadge key={x.id} topic={x} size={32} />
                  ))}
                </Row>
              ) : null}
            </>
          ) : null}

          <Txt v="caption" style={{ marginTop: space.lg }}>
            {t('onboarding.trackersLater')}
          </Txt>
        </Section>
      ) : null}

      {step === 4 ? (
        <Section style={{ marginTop: space.lg }}>
          <Txt v="dim" style={{ marginBottom: space.lg }}>
            {t('onboarding.s8body')}
          </Txt>
          {perm === 'granted' ? (
            <Banner tone="accent" icon="checkmark-circle-outline" text={t('onboarding.enabled')} />
          ) : perm === 'denied' ? (
            <Banner tone="warning" text={t('onboarding.denied')} />
          ) : (
            <Button icon="notifications-outline" label={t('onboarding.enable')} onPress={() => void requestPermission().then(setPerm)} />
          )}
        </Section>
      ) : null}
    </Screen>
  );
}
