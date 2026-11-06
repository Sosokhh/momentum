import DateTimePicker from '@react-native-community/datetimepicker';

import { useTheme } from '@/lib/theme';

export function TimePicker({ hour, minute, onChange }: { hour: number; minute: number; onChange: (hour: number, minute: number) => void }) {
  const { isDark } = useTheme();
  const value = new Date();
  value.setHours(hour, minute, 0, 0);
  return <DateTimePicker style={{ alignSelf: 'center' }} mode="time" display="spinner" locale="en-GB" themeVariant={isDark ? 'dark' : 'light'} value={value} onChange={(_, date) => date && onChange(date.getHours(), date.getMinutes())} />;
}
