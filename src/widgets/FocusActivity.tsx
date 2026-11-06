import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, monospacedDigit, padding, tint } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type FocusActivityProps = {
  title: string;
  subtitle: string;
  start: number;
  end: number;
  paused: boolean;
  remaining: string;
  isBreak: boolean;
};

const FocusActivity = (props: FocusActivityProps, environment: LiveActivityEnvironment) => {
  'widget';
  const accent = environment.isLuminanceReduced ? '#FFFFFF' : props.isBreak ? '#7FA7DA' : '#63B39C';
  const dim = environment.colorScheme === 'dark' ? '#A2A6AD' : '#5F636B';
  const range = { lower: new Date(props.start), upper: new Date(props.end) };
  const symbol = props.isBreak ? 'cup.and.saucer.fill' : 'timer';
  const clock = props.paused ? (
    <Text modifiers={[font({ size: 34, weight: 'bold', design: 'rounded' }), monospacedDigit(), foregroundStyle(accent)]}>{props.remaining}</Text>
  ) : (
    <Text timerInterval={range} countsDown modifiers={[font({ size: 34, weight: 'bold', design: 'rounded' }), monospacedDigit(), foregroundStyle(accent)]} />
  );
  const small = props.paused ? (
    <Text modifiers={[monospacedDigit(), foregroundStyle(accent)]}>{props.remaining}</Text>
  ) : (
    <Text timerInterval={range} countsDown modifiers={[monospacedDigit(), foregroundStyle(accent)]} />
  );

  return {
    banner: (
      <VStack modifiers={[padding({ all: 16 })]} spacing={10}>
        <HStack spacing={12}>
          <Image systemName={symbol} color={accent} size={22} />
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 16, weight: 'semibold' })]}>{props.title}</Text>
            <Text modifiers={[font({ size: 13 }), foregroundStyle(dim)]}>{props.subtitle}</Text>
          </VStack>
          <Spacer />
          {clock}
        </HStack>
        {props.paused ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent)]} />}
      </VStack>
    ),
    compactLeading: <Image systemName={symbol} color={accent} />,
    compactTrailing: small,
    minimal: <Image systemName={symbol} color={accent} />,
    expandedLeading: (
      <VStack alignment="leading" modifiers={[padding({ leading: 8, top: 8 })]} spacing={4}>
        <Image systemName={symbol} color={accent} size={22} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' })]}>{props.title}</Text>
      </VStack>
    ),
    expandedTrailing: <VStack modifiers={[padding({ trailing: 8, top: 8 })]}>{clock}</VStack>,
    expandedBottom: (
      <VStack modifiers={[padding({ horizontal: 8, bottom: 8 })]} spacing={6}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(dim)]}>{props.subtitle}</Text>
        {props.paused ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent)]} />}
      </VStack>
    ),
  };
};

export default createLiveActivity<FocusActivityProps>('FocusActivity', FocusActivity);
