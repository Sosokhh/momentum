import { useColorScheme, type TextStyle } from 'react-native';

import { useStore } from './store';

const light = {
  bg: '#F5F5F2',
  surface: '#FFFFFF',
  surfaceAlt: '#E8E8E2',
  text: '#15171B',
  textDim: '#5F636B',
  textFaint: '#999CA3',
  border: '#E3E3DE',
  accent: '#2D6A5A',
  accentSoft: '#E1EEE9',
  onAccent: '#FFFFFF',
  success: '#2F8559',
  successSoft: '#E2F2E8',
  warning: '#A86A12',
  warningSoft: '#F7EEDC',
  unrecorded: '#D9A441',
  danger: '#B53A2E',
  dangerSoft: '#F7E3E0',
  info: '#3A659C',
  infoSoft: '#E2EAF4',
  training: '#C8553D',
  trainingSoft: '#F9E5DE',
  meds: '#3A659C',
  medsSoft: '#E2EAF4',
  focus: '#B7791F',
  focusSoft: '#F8ECD6',
  social: '#B83C68',
  socialSoft: '#F7E1EA',
  learn: '#2B7A8C',
  learnSoft: '#DCEEF1',
  ski: '#2F7FC1',
  skiSoft: '#DFECF8',
  wealth: '#8B6A12',
  wealthSoft: '#F3EAD2',
  tabBar: 'rgba(237,238,234,0.88)',
  tabInactive: '#1C1D21',
  tabPill: 'rgba(20,22,30,0.07)',
  tabActive: '#2D6A5A',
  overlay: 'rgba(10,12,15,0.35)',
};

export type Palette = typeof light;

const dark: Palette = {
  bg: '#0D0E10',
  surface: '#17181B',
  surfaceAlt: '#212328',
  text: '#ECEDEF',
  textDim: '#A2A6AD',
  textFaint: '#6C7078',
  border: '#272A2F',
  accent: '#63B39C',
  accentSoft: '#1A2C26',
  onAccent: '#0D0E10',
  success: '#5BBF8A',
  successSoft: '#18291F',
  warning: '#E0A44A',
  warningSoft: '#2C2416',
  unrecorded: '#E0A44A',
  danger: '#E5776B',
  dangerSoft: '#2E1B19',
  info: '#7FA7DA',
  infoSoft: '#1A2230',
  training: '#F08A6E',
  trainingSoft: '#33201B',
  meds: '#7FA7DA',
  medsSoft: '#1A2230',
  focus: '#E8B04F',
  focusSoft: '#2E2515',
  social: '#EC7FA4',
  socialSoft: '#301B24',
  learn: '#5FB8CA',
  learnSoft: '#16282C',
  ski: '#6FB0E8',
  skiSoft: '#172533',
  wealth: '#D9B24E',
  wealthSoft: '#2C2614',
  tabBar: 'rgba(48,49,55,0.86)',
  tabInactive: '#ECEDEF',
  tabPill: 'rgba(255,255,255,0.1)',
  tabActive: '#63B39C',
  overlay: 'rgba(0,0,0,0.55)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, gutter: 20, section: 40 };
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const typeScale = {
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6, lineHeight: 32 },
  h1: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6, lineHeight: 32 },
  h2: { fontSize: 20, fontWeight: '600', letterSpacing: -0.2, lineHeight: 26 },
  h3: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  body: { fontSize: 16, lineHeight: 23 },
  dim: { fontSize: 16, lineHeight: 23 },
  caption: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  fieldLabel: { fontSize: 13, lineHeight: 18 },
  number: { fontSize: 44, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export function useTheme() {
  const pref = useStore((s) => s.settings.theme);
  const system = useColorScheme();
  const isDark = pref === 'dark' || (pref === 'system' && system === 'dark');
  return { c: isDark ? dark : light, isDark };
}
