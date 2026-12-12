import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeInLeft, FadeInRight, LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

export const enterUp = FadeInDown.duration(360).easing(Easing.out(Easing.cubic));
export const enterFade = FadeIn.duration(260);
export function enterStep(step: number) {
  return FadeInDown.delay(step * 90).duration(420).easing(Easing.out(Easing.cubic));
}

export function EnterStep({ step, children }: { step: number; children: ReactNode }) {
  return <Animated.View entering={enterStep(step)}>{children}</Animated.View>;
}

export const layout = LinearTransition.duration(240).easing(Easing.out(Easing.cubic));

const STEP_ENTER_MS = 280;

export function useStepEnter(key: string) {
  const [previous, setPrevious] = useState(key);
  const [forward, setForward] = useState(true);
  if (previous !== key) {
    setForward(key > previous);
    setPrevious(key);
  }
  return (forward ? FadeInRight : FadeInLeft).duration(STEP_ENTER_MS).easing(Easing.out(Easing.cubic));
}

export function usePressScale(to = 0.97) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    onPressIn: () => scale.set(withSpring(to, SPRING)),
    onPressOut: () => scale.set(withSpring(1, SPRING)),
  };
}

export function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    const from = shown.current;
    if (from === target) return;
    const started = Date.now();
    let frame = requestAnimationFrame(function step() {
      const p = Math.min(1, (Date.now() - started) / duration);
      shown.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setValue(shown.current);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
