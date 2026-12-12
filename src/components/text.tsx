import type { ComponentPropsWithRef } from 'react';
import { Text as RNText, TextInput as RNTextInput, useWindowDimensions } from 'react-native';

export const MAX_FONT_SCALE = 1.35;
export const TIGHT_FONT_SCALE = 1.15;

export function useLargeText() {
  return useWindowDimensions().fontScale > TIGHT_FONT_SCALE;
}

export function Text(props: ComponentPropsWithRef<typeof RNText>) {
  return <RNText {...props} maxFontSizeMultiplier={props.maxFontSizeMultiplier ?? MAX_FONT_SCALE} />;
}

export function TextInput(props: ComponentPropsWithRef<typeof RNTextInput>) {
  return <RNTextInput {...props} maxFontSizeMultiplier={props.maxFontSizeMultiplier ?? MAX_FONT_SCALE} />;
}
