import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { layout } from '@/components/motion';
import { Button, Card, IconButton, Row, Screen, Section, Txt, tap, type IconName } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { cleanBar, DEFAULT_BAR, MAX_BAR, moveItem, NAV_ITEMS, navItem, toggleItem, toolEnabled, type NavId } from '@/lib/nav';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';

export default function NavigationEditor() {
  const { t } = useI18n();
  const { c } = useTheme();
  const tools = useStore((s) => s.settings.tools);
  const saved = cleanBar(useStore((s) => s.settings.tabBar), tools);
  const [bar, setBar] = useState<NavId[]>(saved);
  const rest = NAV_ITEMS.filter((i) => !bar.includes(i.id) && toolEnabled(i.id, tools));
  const full = bar.length >= MAX_BAR;
  const dirty = bar.join() !== saved.join();
  const change = (next: NavId[]) => {
    tap();
    setBar(next);
  };
  const commit = () => {
    tap();
    getState().updateSettings({ tabBar: bar });
    if (router.canGoBack()) router.back();
  };

  return (
    <Screen
      back
      title={t('nav.title')}
      footer={
        <View style={{ gap: space.sm }}>
          {dirty ? (
            <Txt v="caption" center>
              {t('nav.unsaved')}
            </Txt>
          ) : null}
          <Row>
            <Button flex kind="secondary" label={t('nav.discard')} disabled={!dirty} onPress={() => setBar(saved)} />
            <Button flex label={t('common.save')} icon="checkmark" disabled={!dirty} onPress={commit} />
          </Row>
        </View>
      }
    >
      <Txt v="caption" style={{ marginTop: space.sm }}>
        {t('nav.hint')}
      </Txt>

      <Section title={t('nav.preview')} style={{ marginTop: space.xl }}>
        <View style={{ flexDirection: 'row', height: 74, borderRadius: 37, padding: 8, backgroundColor: c.surface }}>
          {bar.map((id, i) => {
            const item = navItem(id)!;
            return (
              <Animated.View
                key={id}
                layout={layout}
                entering={FadeIn.duration(200)}
                exiting={FadeOut.duration(150)}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 29, backgroundColor: i === 0 ? c.tabPill : 'transparent' }}
              >
                <Ionicons name={(i === 0 ? item.activeIcon : item.icon) as IconName} size={22} color={i === 0 ? c.tabActive : c.tabInactive} />
                <Txt v="caption" numberOfLines={1} color={i === 0 ? c.tabActive : c.tabInactive} style={{ fontSize: 12, lineHeight: 15 }}>
                  {t(item.label)}
                </Txt>
              </Animated.View>
            );
          })}
        </View>
        <Txt v="caption" style={{ marginTop: space.sm }}>
          {t('nav.longPress')}
        </Txt>
      </Section>

      <Section title={`${t('nav.inBar')} · ${bar.length}/${MAX_BAR}`}>
        <Card list>
          {bar.map((id, i) => {
            const item = navItem(id)!;
            const locked = id === 'index';
            return (
              <Animated.View key={id} layout={layout} entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}>
                <Ionicons name={item.activeIcon as IconName} size={22} color={c.accent} />
                <View style={{ flex: 1 }}>
                  <Txt>{t(item.label)}</Txt>
                  {locked ? <Txt v="caption">{t('nav.homeLocked')}</Txt> : null}
                </View>
                {!locked ? (
                  <>
                    <IconButton icon="chevron-back" size={20} color={i > 1 ? c.text : c.textFaint} onPress={() => change(moveItem(bar, id, -1))} label={t('nav.moveUp')} />
                    <IconButton icon="chevron-forward" size={20} color={i < bar.length - 1 ? c.text : c.textFaint} onPress={() => change(moveItem(bar, id, 1))} label={t('nav.moveDown')} />
                    <IconButton icon="remove-circle" size={22} color={c.danger} onPress={() => change(toggleItem(bar, id))} label={t('nav.remove')} />
                  </>
                ) : (
                  <Ionicons name="lock-closed" size={16} color={c.textFaint} style={{ marginRight: space.md }} />
                )}
              </Animated.View>
            );
          })}
        </Card>
      </Section>

      <Section title={t('nav.available')}>
        {full ? (
          <Txt v="caption" color={c.warning} style={{ marginBottom: space.sm }}>
            {t('nav.max')}
          </Txt>
        ) : null}
        <Card list>
          {rest.map((item) => (
            <Animated.View key={item.id} layout={layout} entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, opacity: full ? 0.5 : 1 }}>
              <Ionicons name={item.icon as IconName} size={22} color={c.textDim} />
              <Txt style={{ flex: 1 }}>{t(item.label)}</Txt>
              <IconButton icon="add-circle" size={24} color={full ? c.textFaint : c.success} onPress={() => !full && change(toggleItem(bar, item.id))} label={t('nav.add')} />
            </Animated.View>
          ))}
        </Card>
      </Section>

      <Section>
        <Button kind="secondary" icon="refresh" label={t('nav.reset')} onPress={() => change(cleanBar(DEFAULT_BAR, tools))} />
      </Section>
    </Screen>
  );
}
