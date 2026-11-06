import assert from 'node:assert/strict';

import { putMeta } from '@/lib/db';
import { DEFAULT_SETTINGS } from '@/lib/seed';

async function main() {
  putMeta('settings', { ...DEFAULT_SETTINGS, language: 'en', onboarded: true, introSeen: true });

  const { getState } = await import('@/lib/store');
  const { blankMeal, changeWater, dayTotals, goalsMet, lastDaysGoals, mealHasContent, mealsOn, slotForTime, waterOn } = await import('@/lib/nutrition');
  const s = () => getState();

  assert.equal(slotForTime('08:30'), 'breakfast');
  assert.equal(slotForTime('13:00'), 'lunch');
  assert.equal(slotForTime('19:45'), 'dinner');
  assert.equal(slotForTime('16:30'), 'snack');
  assert.equal(slotForTime('23:10'), 'snack');
  console.log('PASS a new meal gets a slot from the time of day');

  const day = '2026-10-29';
  const empty = blankMeal(day);
  assert.equal(mealHasContent(empty), false);
  assert.equal(mealHasContent({ ...empty, rating: 2 }), true);
  console.log('PASS an empty meal cannot be saved, a rated one can');

  const breakfast = { ...blankMeal(day), time: '08:00', portions: { protein: 1, veg: 0, carbs: 1, fat: 0.5 }, kcal: null };
  const lunch = { ...blankMeal(day), time: '13:00', portions: { protein: 2, veg: 2, carbs: 1, fat: 1 }, kcal: 650 };
  s().put('meals', lunch, breakfast);
  const meals = mealsOn(s().meals, day);
  assert.deepEqual(meals.map((m) => m.time), ['08:00', '13:00']);
  const totals = dayTotals(meals);
  assert.deepEqual(totals.portions, { protein: 3, veg: 2, carbs: 2, fat: 1.5 });
  assert.equal(totals.kcal, 650);
  assert.equal(dayTotals([breakfast]).kcal, null);
  console.log('PASS portions add up per day and calories stay optional');

  changeWater(day, 1);
  changeWater(day, 1);
  changeWater(day, 1);
  assert.equal(waterOn(s().waterLogs, day), 3);
  changeWater(day, -5);
  assert.equal(waterOn(s().waterLogs, day), 0);
  assert.equal(s().waterLogs[day], undefined);
  changeWater(day, 8);
  console.log('PASS water counts glasses and never goes below zero');

  const goals = s().settings.nutritionGoals;
  assert.deepEqual(goalsMet(totals.portions, 8, goals), { met: 2, total: 5 });
  assert.deepEqual(goalsMet(totals.portions, 8, { ...goals, veg: 0, carbs: 0 }), { met: 2, total: 3 });
  const week = lastDaysGoals(s().meals, s().waterLogs, goals, day, 7);
  assert.equal(week.length, 7);
  assert.equal(week[6].date, day);
  assert.equal(week[6].met, 2);
  assert.equal(week[0].met, 0);
  console.log('PASS goals set to 0 are ignored and the week view counts goals met');

  const { foodItem, isBarcode, kcalFor, parseProduct, defaultGrams } = await import('@/lib/food');
  assert.equal(isBarcode('5449000000996'), true);
  assert.equal(isBarcode(' 40084107 '), true);
  assert.equal(isBarcode('12ab'), false);
  assert.equal(isBarcode('1234'), false);
  const cola = parseProduct('5449000000996', {
    status: 1,
    product: { product_name: 'Coca-Cola Original', brands: 'Coca-Cola', serving_quantity: 330, nutriments: { 'energy-kcal_100g': 42.4 }, image_front_small_url: 'https://x/y.jpg' },
  });
  assert.ok(cola);
  assert.equal(cola.name, 'Coca-Cola Original');
  assert.equal(defaultGrams(cola), 330);
  assert.equal(kcalFor(cola, 330), 140);
  assert.equal(kcalFor(cola, 100), 42);
  const fromKj = parseProduct('40084107', { status: 1, product: { brands: 'Brand', serving_quantity: '', nutriments: { energy_100g: 2092 } } });
  assert.ok(fromKj);
  assert.equal(fromKj.name, 'Brand');
  assert.equal(fromKj.kcal100, 500);
  assert.equal(defaultGrams(fromKj), 100);
  const noKcal = parseProduct('4860001234567', { status: 1, product: { product_name: 'Bread', nutriments: {} } });
  assert.ok(noKcal);
  assert.equal(kcalFor(noKcal, 100), null);
  assert.equal(foodItem(noKcal, 100), null);
  assert.equal(parseProduct('00000001', { status: 0 }), null);
  console.log('PASS Open Food Facts products give calories per amount, from kcal or kJ, and missing ones are reported');

  const scanned = { ...blankMeal(day), foods: [foodItem(cola, 330)!] };
  assert.equal(mealHasContent(scanned), true);
  console.log('PASS a meal with only a scanned product can be saved');

  const { firstEditableDay, isEditableDay } = await import('@/lib/dates');
  assert.equal(firstEditableDay('2026-11-01'), '2026-10-31');
  assert.equal(isEditableDay('2026-11-01', '2026-11-01'), true);
  assert.equal(isEditableDay('2026-10-31', '2026-11-01'), true);
  assert.equal(isEditableDay('2026-10-30', '2026-11-01'), false);
  assert.equal(isEditableDay('2026-11-02', '2026-11-01'), false);
  assert.equal(isEditableDay('2026-02-28', '2026-03-01'), true);
  console.log('PASS only today and yesterday can be changed, across month ends too');

  const { isDailyHabit, periodProgress, periodRange, periodStreak, setHabit } = await import('@/lib/domain');
  const { dayPlan } = await import('@/lib/today');
  assert.deepEqual(periodRange('week', '2026-10-29'), { from: '2026-10-26', to: '2026-11-01' });
  assert.deepEqual(periodRange('month', '2026-02-10'), { from: '2026-02-01', to: '2026-02-28' });
  const gym = { id: 'hb-gym', name: 'Gym', icon: 'barbell-outline', period: 'week' as const, timesPerPeriod: 3, target: null, unit: '', reminder: '', notes: '', archived: false, order: 9, createdAt: new Date('2026-10-01T09:00:00').getTime() };
  const calls = { ...gym, id: 'hb-call', name: 'Call grandma', period: 'month' as const, timesPerPeriod: 1 };
  s().put('habits', gym, calls);
  assert.equal(isDailyHabit(gym), false);
  for (const date of ['2026-10-26', '2026-10-28']) setHabit(gym, date, { done: true });
  assert.deepEqual(periodProgress(gym, s().habitLogs, '2026-10-29'), { count: 2, goal: 3, met: false, from: '2026-10-26', to: '2026-11-01' });
  setHabit(gym, '2026-10-29', { done: true });
  assert.equal(periodProgress(gym, s().habitLogs, '2026-10-29').met, true);
  assert.equal(periodProgress(gym, s().habitLogs, '2026-11-02').count, 0);
  assert.equal(dayPlan(s(), '2026-10-29').habits.some((h) => h.habit.id === 'hb-gym'), false);
  console.log('PASS a weekly goal counts ticked days in its week and stays out of the daily plan');

  const { goalsSummary } = await import('@/lib/domain');
  assert.deepEqual(periodRange('year', '2026-10-29'), { from: '2026-01-01', to: '2026-12-31' });
  const books = { ...gym, id: 'hb-books', name: 'Finish a book', period: 'year' as const, timesPerPeriod: 2 };
  s().put('habits', books);
  for (const date of ['2025-12-31', '2026-01-01']) setHabit(books, date, { done: true });
  assert.equal(periodProgress(books, s().habitLogs, '2026-10-29').count, 1);
  assert.equal(periodProgress(books, s().habitLogs, '2025-06-01').count, 1);
  setHabit(books, '2026-10-29', { done: true });
  assert.equal(periodProgress(books, s().habitLogs, '2026-10-29').met, true);
  assert.equal(dayPlan(s(), '2026-10-29').habits.some((h) => h.habit.id === 'hb-books'), false);
  assert.deepEqual(goalsSummary([gym, calls, books], s().habitLogs, '2026-10-29'), [
    { period: 'week', met: 1, total: 1 },
    { period: 'month', met: 0, total: 1 },
    { period: 'year', met: 1, total: 1 },
  ]);
  s().remove('habits', 'hb-books');
  s().remove('habitLogs', ...Object.values(s().habitLogs).filter((l) => l.habitId === 'hb-books').map((l) => l.id));
  console.log('PASS a yearly goal counts ticked days in its calendar year, and the summary counts goals met per period');

  for (const date of ['2026-10-19', '2026-10-21', '2026-10-23', '2026-10-05', '2026-10-06', '2026-10-07']) setHabit(gym, date, { done: true });
  assert.deepEqual(periodStreak(gym, s().habitLogs, '2026-10-29'), { current: 2, best: 2 });
  assert.deepEqual(periodStreak(gym, s().habitLogs, '2026-11-03'), { current: 2, best: 2 });
  setHabit(calls, '2026-09-15', { done: true });
  setHabit(calls, '2026-10-02', { done: true });
  assert.deepEqual(periodStreak(calls, s().habitLogs, '2026-10-29'), { current: 2, best: 2 });
  assert.deepEqual(periodStreak(calls, s().habitLogs, '2026-12-05'), { current: 0, best: 2 });
  console.log('PASS weekly and monthly streaks count goals met in a row, and an unfinished current period does not break them');

  const { isOnceGoal, onceDoneLog, toggleOnceGoal } = await import('@/lib/domain');
  const trip = { ...gym, id: 'hb-trip', name: 'Book the trip', period: 'once' as const, timesPerPeriod: undefined, dueDate: '2026-11-10' };
  s().put('habits', trip);
  assert.equal(isOnceGoal(trip), true);
  assert.equal(onceDoneLog(trip, s().habitLogs), undefined);
  toggleOnceGoal(trip, '2026-11-02');
  assert.equal(onceDoneLog(trip, s().habitLogs)?.date, '2026-11-02');
  assert.equal(dayPlan(s(), '2026-11-03').habits.some((h) => h.habit.id === 'hb-trip'), false);
  assert.deepEqual(goalsSummary([gym, calls, trip], s().habitLogs, '2026-10-29').map((g) => g.period), ['week', 'month']);
  toggleOnceGoal(trip, '2026-11-03');
  assert.equal(onceDoneLog(trip, s().habitLogs), undefined);
  assert.equal(Object.values(s().habitLogs).some((l) => l.habitId === 'hb-trip'), false);
  console.log('PASS a one-time goal is done once, unticking clears the day it was done, and it stays out of the daily plan and period goals');
}

void main().catch((e) => {
  console.error(`FAIL ${(e as Error).message}`);
  process.exitCode = 1;
});
