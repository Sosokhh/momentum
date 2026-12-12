import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export function ProfileAvatar({ size }: { size: number }) {
  const { c } = useTheme();
  const name = useStore((s) => s.settings.userName);
  const uri = useStore((s) => s.settings.profilePhotoUri);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={shape} contentFit="cover" />;
  return (
    <View style={[shape, { backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }]}>
      {name ? <Text style={{ color: c.bg, fontSize: size * 0.42, fontWeight: '600' }}>{name.charAt(0).toUpperCase()}</Text> : <Ionicons name="person" size={size * 0.46} color={c.bg} />}
    </View>
  );
}
