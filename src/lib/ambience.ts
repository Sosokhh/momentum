import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import type { Settings } from './types';

type Sound = Settings['focusSound'];

const SOURCES: Record<Exclude<Sound, 'none'>, number> = {
  rain: require('../../assets/sounds/rain.m4a'),
  ocean: require('../../assets/sounds/ocean.m4a'),
  brown: require('../../assets/sounds/brown.m4a'),
};

let loop: AudioPlayer | null = null;
let loaded: Sound = 'none';
let bell: AudioPlayer | null = null;
let modeSet = false;

function prepare() {
  if (modeSet) return;
  modeSet = true;
  void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
}

export function setAmbience(sound: Sound, volume: number, playing: boolean) {
  try {
    prepare();
    if (sound === 'none') {
      loop?.pause();
      return;
    }
    if (!loop) {
      loop = createAudioPlayer(SOURCES[sound]);
      loaded = sound;
    } else if (loaded !== sound) {
      loop.replace(SOURCES[sound]);
      loaded = sound;
    }
    loop.loop = true;
    loop.volume = Math.max(0, Math.min(1, volume));
    if (playing) loop.play();
    else loop.pause();
  } catch {
    loop = null;
  }
}

export function stopAmbience() {
  try {
    loop?.pause();
  } catch {
    loop = null;
  }
}

export function playBell(volume: number) {
  try {
    prepare();
    if (!bell) bell = createAudioPlayer(require('../../assets/sounds/bell.m4a'));
    bell.volume = Math.max(0.2, Math.min(1, volume + 0.2));
    void bell.seekTo(0).then(() => bell?.play());
  } catch {
    bell = null;
  }
}
