import { addDays, timeOf, timeToMinutes, uid } from './dates';
import { getState } from './store';
import type { DateKey, FoodGroup, Meal, MealSlot, NutritionGoals, WaterLog } from './types';

export const FOOD_GROUPS: FoodGroup[] = ['protein', 'veg', 'carbs', 'fat'];
export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const FOOD_EMOJI: Record<FoodGroup, string> = { protein: '🍗', veg: '🥦', carbs: '🍞', fat: '🥑' };
export const PORTION_STEP = 0.5;

export function emptyPortions(): Record<FoodGroup, number> {
  return { protein: 0, veg: 0, carbs: 0, fat: 0 };
}

export function slotForTime(time: string): MealSlot {
  const m = timeToMinutes(time);
  if (m >= 5 * 60 && m < 11 * 60) return 'breakfast';
  if (m >= 12 * 60 && m < 16 * 60) return 'lunch';
  if (m >= 18 * 60 && m < 22 * 60) return 'dinner';
  return 'snack';
}

export function blankMeal(date: DateKey, now = Date.now()): Meal {
  const time = timeOf(now);
  return { id: uid(), date, slot: slotForTime(time), time, portions: emptyPortions(), rating: null, kcal: null, note: '', createdAt: now };
}

export function mealHasContent(meal: Meal): boolean {
  return FOOD_GROUPS.some((g) => meal.portions[g] > 0) || (meal.foods ?? []).length > 0 || meal.rating !== null || meal.kcal !== null || meal.note.trim() !== '';
}

export function mealsOn(meals: Record<string, Meal>, date: DateKey): Meal[] {
  return Object.values(meals)
    .filter((m) => m.date === date)
    .sort((a, b) => a.time.localeCompare(b.time) || a.createdAt - b.createdAt);
}

export function dayTotals(meals: Meal[]): { portions: Record<FoodGroup, number>; kcal: number | null } {
  const portions = emptyPortions();
  let kcal: number | null = null;
  for (const meal of meals) {
    for (const g of FOOD_GROUPS) portions[g] += meal.portions[g] ?? 0;
    if (meal.kcal !== null) kcal = (kcal ?? 0) + meal.kcal;
  }
  return { portions, kcal };
}

export function waterOn(logs: Record<string, WaterLog>, date: DateKey): number {
  return logs[date]?.glasses ?? 0;
}

export function setWater(date: DateKey, glasses: number) {
  const next = Math.max(0, Math.round(glasses));
  if (next === 0) getState().remove('waterLogs', date);
  else getState().put('waterLogs', { id: date, date, glasses: next });
}

export function changeWater(date: DateKey, delta: number) {
  setWater(date, waterOn(getState().waterLogs, date) + delta);
}

export function goalsMet(portions: Record<FoodGroup, number>, water: number, goals: NutritionGoals): { met: number; total: number } {
  let met = 0;
  let total = 0;
  for (const key of [...FOOD_GROUPS, 'water'] as const) {
    const goal = goals[key];
    if (goal <= 0) continue;
    total++;
    if ((key === 'water' ? water : portions[key]) >= goal) met++;
  }
  return { met, total };
}

export function lastDaysGoals(meals: Record<string, Meal>, water: Record<string, WaterLog>, goals: NutritionGoals, today: DateKey, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    return { date, ...goalsMet(dayTotals(mealsOn(meals, date)).portions, waterOn(water, date), goals) };
  });
}
