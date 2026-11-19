import { View } from 'react-native';

import { Card, IconBadge, Row, Txt, type IconName, Toggle } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { navItem, TOGGLEABLE_TOOLS, type NavId } from '@/lib/nav';
import { getState, useStore } from '@/lib/store';
import { space, useTheme, type Palette } from '@/lib/theme';

const TOOL_COLOR: Record<string, keyof Palette> = {
  training: 'training',
  meds: 'meds',
  nutrition: 'success',
  focus: 'focus',
  wealth: 'wealth',
  social: 'social',
  trading: 'learn',
  recovery: 'success',
  badges: 'focus',
};

export function ToolSwitches() {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const tools = useStore((s) => s.settings.tools);

  const toggle = (id: NavId, on: boolean) => {
    const next = on ? [...new Set([...tools, id])] : tools.filter((x) => x !== id);
    getState().updateSettings({ tools: TOGGLEABLE_TOOLS.filter((x) => next.includes(x)) });
  };

  return (
    <Card list>
      {TOGGLEABLE_TOOLS.map((id, i) => {
        const item = navItem(id)!;
        const key = TOOL_COLOR[id];
        return (
          <Row key={id} style={{ paddingVertical: space.md, borderBottomWidth: i === TOGGLEABLE_TOOLS.length - 1 ? 0 : 1, borderColor: c.border }}>
            <IconBadge icon={item.activeIcon as IconName} color={c[key]} bg={c[`${key}Soft` as keyof Palette]} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt style={{ fontWeight: '600' }}>{t(item.label)}</Txt>
              <Txt v="caption">{d.tools.desc[id as keyof typeof d.tools.desc]}</Txt>
            </View>
            <Toggle value={tools.includes(id)} onChange={(v) => toggle(id, v)} label={t(item.label)} />
          </Row>
        );
      })}
    </Card>
  );
}
