import { Image } from 'expo-image';
import { useVideoPlayer, VideoView, type VideoSource } from 'expo-video';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { FocusScene } from '@/components/focus-scene';
import type { Settings } from '@/lib/types';

const OCEAN_VIDEO = require('../../assets/videos/focus-ocean.mp4');

function VideoBackground({ source }: { source: VideoSource }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
  });
  useEffect(() => {
    player.play();
  }, [player]);
  return <VideoView player={player} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} />;
}

function Dim() {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.22)' }]} />;
}

export function FocusBackground({ settings }: { settings: Pick<Settings, 'focusBgType' | 'focusBgUri' | 'focusScene'> }) {
  if (settings.focusBgType === 'scene' || !settings.focusBgUri) {
    if (settings.focusScene !== 'ocean') return <FocusScene scene={settings.focusScene} />;
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <VideoBackground source={OCEAN_VIDEO} />
        <Dim />
      </View>
    );
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {settings.focusBgType === 'video' ? (
        <VideoBackground key={settings.focusBgUri} source={settings.focusBgUri} />
      ) : (
        <Image source={{ uri: settings.focusBgUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={400} />
      )}
      <Dim />
    </View>
  );
}
