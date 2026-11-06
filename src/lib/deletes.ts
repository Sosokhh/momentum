import { prepEntryIds } from './prep';
import { getState } from './store';

export function deleteMed(id: string) {
  const s = getState();
  s.remove('doseLogs', ...Object.values(s.doseLogs).filter((l) => l.medId === id).map((l) => l.id));
  s.remove('meds', id);
}

export function deleteHabit(id: string) {
  const s = getState();
  s.remove('habitLogs', ...Object.values(s.habitLogs).filter((l) => l.habitId === id).map((l) => l.id));
  s.remove('habits', id);
}

export function deleteActivity(id: string) {
  const s = getState();
  const activity = s.activities[id];
  if (!activity) return;
  const hasHistory = Object.values(s.activityLogs).some((l) => l.activityId === id);
  if (hasHistory) s.put('activities', { ...activity, archived: true });
  else s.remove('activities', id);
}

export function deleteWorkout(id: string) {
  const s = getState();
  s.remove('workouts', id);
  const log = Object.values(s.activityLogs).find((l) => l.workoutId === id);
  if (log) s.put('activityLogs', { ...log, workoutId: null });
}

export function deletePrep(id: string) {
  const s = getState();
  const goalIds = Object.values(s.skiGoals).filter((g) => g.prepId === id).map((g) => g.id);
  s.remove('skiEntries', ...prepEntryIds(s.skiEntries, goalIds));
  s.remove('skiGoals', ...goalIds);
  s.put('activities', ...Object.values(s.activities).filter((a) => a.prepId === id).map((a) => ({ ...a, prepId: undefined })));
  s.remove('preps', id);
}
