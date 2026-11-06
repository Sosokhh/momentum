import { useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

export const enterUp = FadeInDown.duration(360).easing(Easing.out(Easing.cubic));
export const enterFade = FadeIn.duration(260);
export const layout = LinearTransition.duration(240).easing(Easing.out(Easing.cubic));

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
