import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { getState } from './store';

function keepCopy(uri: string, kind: 'image' | 'video', folder = 'focus-backgrounds'): string {
  if (Platform.OS === 'web') return uri;
  const dir = new Directory(Paths.document, folder);
  if (!dir.exists) dir.create();
  for (const item of dir.list()) item.delete();
  const ext = (uri.split('?')[0].split('.').pop() ?? (kind === 'video' ? 'mp4' : 'jpg')).toLowerCase();
  const target = new File(dir, `background-${Date.now()}.${ext}`);
  new File(uri).copy(target);
  return target.uri;
}

export async function pickBackground(kind: 'image' | 'video'): Promise<boolean> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: kind === 'video' ? ['videos'] : ['images'],
    allowsEditing: false,
    quality: 0.9,
    videoMaxDuration: 120,
  });
  if (result.canceled || !result.assets?.[0]) return false;
  const uri = keepCopy(result.assets[0].uri, kind);
  getState().updateSettings({ focusBgType: kind, focusBgUri: uri });
  return true;
}

export async function pickPageBackground(): Promise<boolean> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
  if (result.canceled || !result.assets?.[0]) return false;
  const uri = keepCopy(result.assets[0].uri, 'image', 'page-backgrounds');
  getState().updateSettings({ pageBg: 'photo', pageBgUri: uri });
  return true;
}

export async function pickProfilePhoto(): Promise<boolean> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  if (result.canceled || !result.assets?.[0]) return false;
  const uri = keepCopy(result.assets[0].uri, 'image', 'profile-photo');
  getState().updateSettings({ profilePhotoUri: uri });
  return true;
}

export function removeProfilePhoto() {
  const uri = getState().settings.profilePhotoUri;
  getState().updateSettings({ profilePhotoUri: '' });
  if (uri && Platform.OS !== 'web') {
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}

export function resetBackground() {
  getState().updateSettings({ focusBgType: 'scene', focusBgUri: '' });
}
