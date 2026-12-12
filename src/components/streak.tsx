import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { todayKey } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { computeStreak, streakDays, type StreakState } from '@/lib/streak';
import { useTheme } from '@/lib/theme';

export function useStreakState(): StreakState {
  const doseLogs = useStore((s) => s.doseLogs);
  const activityLogs = useStore((s) => s.activityLogs);
  const habitLogs = useStore((s) => s.habitLogs);
  const habits = useStore((s) => s.habits);
  const focusSessions = useStore((s) => s.focusSessions);
  const workouts = useStore((s) => s.workouts);
  const meds = useStore((s) => s.meds);
  const goals = useStore((s) => s.goals);
  const goalEntries = useStore((s) => s.goalEntries);
  const reviews = useStore((s) => s.reviews);
  const activities = useStore((s) => s.activities);
  return { doseLogs, activityLogs, habitLogs, habits, focusSessions, workouts, meds, goals, goalEntries, reviews, activities };
}

export function useStreak() {
  const state = useStreakState();
  const goalPct = useStore((s) => s.settings.dailyGoalPct);
  const tools = useStore((s) => s.settings.tools);
  const today = todayKey();
  const days = streakDays(state, today, { goalPct, tools });
  return { streak: computeStreak(days.counted, today, days.rest), state, today, rule: { goalPct, tools } };
}

export const FLAME = '#F29A2E';

export function StreakFlame({ count, size = 96, lit = true }: { count: number; size?: number; lit?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size * 1.05, alignItems: 'center' }}>
      <Ionicons name="flame" size={size} color={lit ? FLAME : c.textFaint} />
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          minWidth: size * 0.42,
          paddingHorizontal: size * 0.06,
          height: size * 0.42,
          borderRadius: size * 0.21,
          backgroundColor: c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: lit ? FLAME : c.textDim, fontWeight: '800', fontSize: size * 0.28, fontVariant: ['tabular-nums'] }}>{count}</Text>
      </View>
    </View>
  );
}
