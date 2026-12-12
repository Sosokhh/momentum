import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/text';
import { useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import type { PageBg, PageBgRotate } from '@/lib/types';

const ROTATING: PageBg[] = ['mountains', 'waves', 'clouds', 'snow', 'skiing', 'forest', 'stars'];

const ROTATE_MS: Record<Exclude<PageBgRotate, 'off'>, number> = { hour: 3600000, sixHours: 21600000, day: 86400000, week: 604800000 };

function rotationStep(interval: number, now = Date.now()) {
  return Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / interval);
}

function useRotationStep(rotate: PageBgRotate) {
  const interval = rotate === 'off' ? null : ROTATE_MS[rotate];
  const [step, setStep] = useState(() => (interval ? rotationStep(interval) : 0));
  useEffect(() => {
    if (!interval) return;
    const refresh = () => setStep(rotationStep(interval));
    refresh();
    const timer = setInterval(refresh, 60000);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [interval]);
  return step;
}

function rotatingKinds(uri: string): PageBg[] {
  return uri ? [...ROTATING, 'photo'] : ROTATING;
}

export function rotationOffsetFor(pageBg: PageBg, rotate: PageBgRotate, uri: string) {
  if (rotate === 'off') return 0;
  const kinds = rotatingKinds(uri);
  const index = kinds.indexOf(pageBg);
  if (index < 0) return 0;
  return (index + kinds.length - rotationStep(ROTATE_MS[rotate]) % kinds.length) % kinds.length;
}

export function usePageBackground(): PageBg {
  const pageBg = useStore((s) => s.settings.pageBg);
  const uri = useStore((s) => s.settings.pageBgUri);
  const rotate = useStore((s) => s.settings.pageBgRotate);
  const offset = useStore((s) => s.settings.pageBgOffset);
  const step = useRotationStep(rotate);
  if (rotate !== 'off') {
    const kinds = rotatingKinds(uri);
    return kinds[(step + offset) % kinds.length];
  }
  return pageBg === 'photo' && !uri ? 'none' : pageBg;
}

function scatter(count: number, seed: number, width: number, height: number) {
  let x = seed;
  const next = () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
  return Array.from({ length: count }, () => ({ x: next() * width, y: next() * height, r: next() }));
}

const FLAKES = scatter(130, 11, 400, 660);
const BIG_FLAKES = scatter(30, 47, 400, 620);
const STARS = scatter(55, 29, 400, 420);

function useStrength() {
  const { c, isDark } = useTheme();
  return { c, k: isDark ? 1.3 : 1 };
}

function Bottom({ children }: { children: ReactNode }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice">
      {children}
    </Svg>
  );
}

function Mountains() {
  const { c, k } = useStrength();
  return (
    <Bottom>
      <Circle cx={300} cy={120} r={34} fill={c.warning} opacity={0.14 * k} />
      <Path d="M0 250 L60 190 L110 225 L170 150 L230 210 L290 160 L350 205 L400 175 L400 400 L0 400 Z" fill={c.info} opacity={0.15 * k} />
      <Path d="M0 295 L70 225 L120 265 L200 190 L270 260 L330 220 L400 265 L400 400 L0 400 Z" fill={c.accent} opacity={0.19 * k} />
      <Path d="M200 190 L185 204 L195 202 L202 211 L214 203 Z" fill={c.text} opacity={0.12 * k} />
      <Path d="M0 345 L90 285 L150 320 L230 270 L310 330 L400 300 L400 400 L0 400 Z" fill={c.accent} opacity={0.27 * k} />
    </Bottom>
  );
}

function Waves() {
  const { c, k } = useStrength();
  return (
    <Bottom>
      <Path d="M0 290 C60 270 120 310 200 290 C280 270 340 310 400 290 L400 400 L0 400 Z" fill={c.info} opacity={0.08 * k} />
      <Path d="M0 325 C70 305 130 345 200 325 C270 305 330 345 400 325 L400 400 L0 400 Z" fill={c.learn} opacity={0.1 * k} />
      <Path d="M0 358 C60 343 140 373 200 358 C260 343 340 373 400 358 L400 400 L0 400 Z" fill={c.learn} opacity={0.15 * k} />
    </Bottom>
  );
}

function Cloud({ x, y, s, fill, opacity }: { x: number; y: number; s: number; fill: string; opacity: number }) {
  return (
    <G opacity={opacity}>
      <Circle cx={x - 28 * s} cy={y} r={20 * s} fill={fill} />
      <Circle cx={x} cy={y - 12 * s} r={28 * s} fill={fill} />
      <Circle cx={x + 30 * s} cy={y - 2 * s} r={22 * s} fill={fill} />
      <Rect x={x - 48 * s} y={y} width={100 * s} height={20 * s} rx={10 * s} fill={fill} />
    </G>
  );
}

function Clouds() {
  const { c, k } = useStrength();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMin slice">
      <Cloud x={70} y={120} s={1.1} fill={c.info} opacity={0.16 * k} />
      <Cloud x={300} y={90} s={0.8} fill={c.info} opacity={0.12 * k} />
      <Cloud x={230} y={230} s={1.3} fill={c.ski} opacity={0.14 * k} />
      <Cloud x={50} y={330} s={0.7} fill={c.info} opacity={0.1 * k} />
      <Cloud x={340} y={400} s={1} fill={c.ski} opacity={0.12 * k} />
      <Cloud x={140} y={520} s={0.9} fill={c.info} opacity={0.1 * k} />
      <Cloud x={310} y={640} s={1.2} fill={c.info} opacity={0.12 * k} />
    </Svg>
  );
}

function Snow() {
  const { c, k } = useStrength();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice">
      {FLAKES.map((f, i) => (
        <Circle key={i} cx={f.x} cy={f.y} r={1.2 + f.r * 2.2} fill={c.ski} opacity={(0.2 + f.r * 0.22) * k} />
      ))}
      {BIG_FLAKES.map((f, i) => (
        <Circle key={`b${i}`} cx={f.x} cy={f.y} r={3.5 + f.r * 3} fill={c.info} opacity={(0.12 + f.r * 0.12) * k} />
      ))}
      <Path d="M0 640 C70 600 150 625 230 645 C300 662 350 615 400 605 L400 800 L0 800 Z" fill={c.ski} opacity={0.14 * k} />
      <Path d="M0 690 C90 660 180 700 270 680 C330 668 370 690 400 684 L400 800 L0 800 Z" fill={c.info} opacity={0.18 * k} />
      <Path d="M0 735 C80 715 170 745 260 732 C320 724 370 740 400 735 L400 800 L0 800 Z" fill={c.ski} opacity={0.24 * k} />
      <Path d="M0 735 C80 715 170 745 260 732 C320 724 370 740 400 735" fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.8} />
    </Svg>
  );
}

function TieredPine({ x, y, h, fill, opacity, snow = 0, trunk }: { x: number; y: number; h: number; fill: string; opacity: number; snow?: number; trunk?: string }) {
  const tiers = [0, 1, 2].map((i) => {
    const top = y - h + i * h * 0.24;
    const w = h * (0.17 + 0.1 * i);
    const th = h * 0.4;
    return { top, w, th };
  });
  return (
    <G opacity={opacity}>
      {trunk ? <Rect x={x - h * 0.035} y={y - h * 0.14} width={h * 0.07} height={h * 0.14} fill={trunk} /> : null}
      {tiers.map(({ top, w, th }, i) => (
        <Path key={i} d={`M${x} ${top} L${x - w} ${top + th} Q${x} ${top + th * 0.86} ${x + w} ${top + th} Z`} fill={fill} />
      ))}
      {snow > 0
        ? tiers.map(({ top, w, th }, i) => (
            <Path key={`s${i}`} d={`M${x} ${top} L${x - w * 0.45} ${top + th * 0.42} Q${x} ${top + th * 0.32} ${x + w * 0.45} ${top + th * 0.42} Z`} fill="#FFFFFF" opacity={snow} />
          ))
        : null}
    </G>
  );
}

function Skiing() {
  const { c, k } = useStrength();
  return (
    <Bottom>
      <Circle cx={330} cy={92} r={26} fill={c.warning} opacity={0.14 * k} />
      <Path d="M0 210 L70 150 L120 185 L190 110 L250 170 L310 125 L400 190 L400 400 L0 400 Z" fill={c.info} opacity={0.13 * k} />
      <Path d="M190 110 L172 128 L184 125 L192 134 L204 124 L210 128 Z M310 125 L296 138 L306 136 L313 143 L322 136 Z M70 150 L58 160 L68 159 L74 165 L82 160 Z" fill="#FFFFFF" opacity={0.55} />
      <Path d="M0 250 L90 195 L160 235 L240 185 L330 240 L400 215 L400 400 L0 400 Z" fill={c.ski} opacity={0.14 * k} />
      <Path d="M20 210 L250 120" stroke={c.text} strokeWidth={1} opacity={0.18 * k} />
      {[70, 140, 205].map((x) => {
        const y = 210 - ((x - 20) * 90) / 230;
        return (
          <G key={x} opacity={0.22 * k}>
            <Path d={`M${x} ${y} L${x} ${y + 9}`} stroke={c.text} strokeWidth={1} />
            <Rect x={x - 6} y={y + 9} width={12} height={5} rx={1.5} fill={c.text} />
          </G>
        );
      })}
      <Path d="M0 278 C110 255 250 300 400 335 L400 400 L0 400 Z" fill={c.ski} opacity={0.2 * k} />
      <Path d="M0 300 C140 290 260 330 400 370 L400 400 L0 400 Z" fill={c.info} opacity={0.12 * k} />
      <Path d="M88 270 C140 276 112 292 160 299 C206 306 182 320 226 327 C246 330 250 336 262 339" fill="none" stroke={c.ski} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 5" opacity={0.6 * k} />
      <Path d="M80 274 C132 280 104 296 152 303 C198 310 174 324 218 331 C238 334 242 340 254 343" fill="none" stroke={c.ski} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 5" opacity={0.6 * k} />
      {[
        { x: 132, y: 286, color: c.danger },
        { x: 204, y: 312, color: c.info },
        { x: 252, y: 334, color: c.danger },
      ].map((f) => (
        <G key={f.x} opacity={0.5 * k}>
          <Path d={`M${f.x} ${f.y} L${f.x} ${f.y - 22}`} stroke={c.text} strokeWidth={1.6} strokeLinecap="round" />
          <Path d={`M${f.x} ${f.y - 22} L${f.x + 13} ${f.y - 17} L${f.x} ${f.y - 12} Z`} fill={f.color} />
        </G>
      ))}
      <TieredPine x={26} y={300} h={46} fill={c.accent} opacity={0.32 * k} snow={0.7} trunk={c.text} />
      <TieredPine x={54} y={306} h={34} fill={c.accent} opacity={0.26 * k} snow={0.7} />
      <TieredPine x={8} y={318} h={30} fill={c.accent} opacity={0.24 * k} snow={0.7} />
      <TieredPine x={350} y={385} h={52} fill={c.accent} opacity={0.34 * k} snow={0.7} trunk={c.text} />
      <TieredPine x={382} y={392} h={40} fill={c.accent} opacity={0.3 * k} snow={0.7} />
      <TieredPine x={322} y={392} h={30} fill={c.accent} opacity={0.26 * k} snow={0.7} />
    </Bottom>
  );
}

function Forest() {
  const { c, k } = useStrength();
  const far = Array.from({ length: 17 }, (_, i) => ({ x: i * 25 - 4, h: 46 + ((i * 7) % 4) * 8 }));
  const mid = Array.from({ length: 10 }, (_, i) => ({ x: i * 44 + 10, h: 70 + ((i * 5) % 3) * 14 }));
  const near = [
    { x: 18, h: 120 },
    { x: 62, h: 96 },
    { x: 330, h: 104 },
    { x: 378, h: 128 },
  ];
  return (
    <Bottom>
      <Circle cx={300} cy={110} r={44} fill={c.warning} opacity={0.08 * k} />
      <Circle cx={300} cy={110} r={26} fill={c.warning} opacity={0.12 * k} />
      <Path d="M90 120 q6 -6 12 0 q6 -6 12 0 M128 98 q5 -5 10 0 q5 -5 10 0 M60 92 q4 -4 8 0 q4 -4 8 0" stroke={c.text} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.22 * k} />
      <Path d="M0 300 C80 285 160 295 240 288 C310 282 360 292 400 286 L400 400 L0 400 Z" fill={c.accent} opacity={0.08 * k} />
      {far.map((t) => (
        <TieredPine key={`f${t.x}`} x={t.x} y={302} h={t.h} fill={c.accent} opacity={0.12 * k} />
      ))}
      <Rect x={0} y={292} width={400} height={26} fill={c.bg} opacity={0.35} />
      <Path d="M0 345 C90 330 190 342 280 334 C340 329 380 338 400 335 L400 400 L0 400 Z" fill={c.accent} opacity={0.14 * k} />
      {mid.map((t) => (
        <TieredPine key={`m${t.x}`} x={t.x} y={348} h={t.h} fill={c.accent} opacity={0.2 * k} trunk={c.text} />
      ))}
      <Path d="M0 380 C100 368 200 384 300 374 C350 369 380 376 400 374 L400 400 L0 400 Z" fill={c.success} opacity={0.22 * k} />
      {near.map((t) => (
        <TieredPine key={`n${t.x}`} x={t.x} y={402} h={t.h} fill={c.success} opacity={0.32 * k} trunk={c.text} />
      ))}
    </Bottom>
  );
}

function Stars() {
  const { c, k } = useStrength();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice">
      {STARS.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y + 40} r={0.8 + s.r * 1.6} fill={c.info} opacity={(0.2 + s.r * 0.35) * k} />
      ))}
      <Circle cx={310} cy={120} r={28} fill={c.warning} opacity={0.22 * k} />
      <Circle cx={322} cy={110} r={26} fill={c.bg} />
      <Path d="M0 660 C70 620 140 640 210 660 C280 680 340 630 400 640 L400 800 L0 800 Z" fill={c.info} opacity={0.12 * k} />
      <Path d="M0 720 C100 690 200 730 300 710 C350 700 380 712 400 708 L400 800 L0 800 Z" fill={c.info} opacity={0.18 * k} />
    </Svg>
  );
}

const ART: Record<Exclude<PageBg, 'none' | 'photo'>, { draw: () => ReactNode; full: boolean }> = {
  mountains: { draw: () => <Mountains />, full: false },
  waves: { draw: () => <Waves />, full: false },
  clouds: { draw: () => <Clouds />, full: true },
  snow: { draw: () => <Snow />, full: true },
  skiing: { draw: () => <Skiing />, full: false },
  forest: { draw: () => <Forest />, full: false },
  stars: { draw: () => <Stars />, full: true },
};

export function BackgroundPreview({ label, onClose }: { label: string; onClose: () => void }) {
  const { c } = useTheme();
  useEffect(() => {
    const id = setTimeout(onClose, 2500);
    return () => clearTimeout(id);
  }, [onClose]);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
        <PageBackground />
        <Animated.View entering={FadeIn.delay(150).duration(300)} style={{ position: 'absolute', top: '42%', alignSelf: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: 999, backgroundColor: c.surface }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{label}</Text>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

export function PageBackground() {
  const kind = usePageBackground();
  const uri = useStore((s) => s.settings.pageBgUri);
  const { isDark } = useTheme();
  if (kind === 'none') return null;
  if (kind === 'photo') {
    return <Image source={{ uri }} style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.22 : 0.18 }]} contentFit="cover" pointerEvents="none" />;
  }
  const art = ART[kind];
  if (!art) return null;
  return (
    <View pointerEvents="none" style={art.full ? StyleSheet.absoluteFill : { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' }}>
      {art.draw()}
    </View>
  );
}
