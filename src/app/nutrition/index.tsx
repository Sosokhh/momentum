import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { BarChart, MiniBar } from '@/components/charts';
import { DayStrip, dayStatus } from '@/components/day-strip';
import { CountRow, groupColor, MealSheet, NutritionGoalsSheet } from '@/components/nutrition';
import { Badge, Button, Card, IconButton, Row, Screen, Section, Txt, SheetPresence } from '@/components/ui';
import { isEditableDay, todayKey, weekdayOf } from '@/lib/dates';
import { SwipeToDelete } from '@/components/swipe-delete';
import { useI18n } from '@/lib/i18n';
import { blankMeal, dayTotals, FOOD_EMOJI, FOOD_GROUPS, goalsMet, lastDaysGoals, mealsOn, setWater, waterOn } from '@/lib/nutrition';
import { getState, useStore } from '@/lib/store';
import { space, useTheme } from '@/lib/theme';
import { formatAmount } from '@/lib/trackers';
import type { Meal } from '@/lib/types';

export default function NutritionScreen() {
  const { add } = useLocalSearchParams<{ add?: string }>();
  const { t, d } = useI18n();
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const waterLogs = useStore((s) => s.waterLogs);
  const goals = useStore((s) => s.settings.nutritionGoals);
  const today = todayKey();
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState<Meal | null>(() => (add ? blankMeal(todayKey()) : null));
  const [goalsOpen, setGoalsOpen] = useState(false);
  const date = picked ?? today;
  const locked = !isEditableDay(date, today);

  const dayMeals = mealsOn(meals, date);
  const totals = dayTotals(dayMeals);
  const water = waterOn(waterLogs, date);
  const met = goalsMet(totals.portions, water, goals);
  const week = lastDaysGoals(meals, waterLogs, goals, today, 7).map((x) => ({ label: d.weekdaysShort[weekdayOf(x.date)], value: x.met, highlight: x.date === date }));
  const goalCount = met.total;
  const firstUse = [...Object.values(meals).map((m) => m.date), ...Object.keys(waterLogs)].sort()[0] ?? today;
  const statusFor = (day: string) => {
    const dayMet = goalsMet(dayTotals(mealsOn(meals, day)).portions, waterOn(waterLogs, day), goals);
    return dayStatus(dayMet.met, dayMet.total, day, today, firstUse);
  };

  return (
    <Screen back title={t('nutrition.title')} right={<IconButton icon="options-outline" onPress={() => setGoalsOpen(true)} label={t('nutrition.goals')} />}>
      <View style={{ marginTop: space.lg }}>
        <DayStrip today={today} selected={date} onSelect={(day) => setPicked(day === today ? null : day)} statusFor={statusFor} futureSelectable={false} />
      </View>

      <Card style={{ gap: space.md, marginTop: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="h3">{t('nutrition.plate')}</Txt>
          {goalCount > 0 ? <Badge label={t('nutrition.goalsMet', { met: met.met, total: met.total })} tone={met.met >= met.total ? 'success' : 'neutral'} /> : null}
        </Row>
        {FOOD_GROUPS.map((g) => {
          const value = totals.portions[g];
          const goal = goals[g];
          return (
            <View key={g} style={{ gap: space.sm }}>
              <Row>
                <Text style={{ fontSize: 18 }}>{FOOD_EMOJI[g]}</Text>
                <Txt style={{ flex: 1 }}>{d.nutrition.groups[g]}</Txt>
                <Txt v="caption" style={{ fontVariant: ['tabular-nums'] }}>
                  {formatAmount(value)}
                  {goal > 0 ? ` / ${goal}` : ''}
                </Txt>
              </Row>
              {goal > 0 ? <MiniBar value={value / goal} color={groupColor(c, g)} /> : null}
            </View>
          );
        })}
        {totals.kcal !== null ? <Txt v="caption">{t('nutrition.kcalTotal', { kcal: totals.kcal })}</Txt> : null}
      </Card>

      <Card style={{ marginTop: space.md, gap: space.sm }}>
        <CountRow
          emoji="💧"
          label={t('nutrition.water')}
          hint={goals.water > 0 ? `${water} / ${goals.water} ${t('nutrition.glasses')}` : t('nutrition.glasses')}
          value={water}
          step={1}
          color={c.info}
          onChange={(v) => setWater(date, v)}
          readOnly={locked}
        />
        {goals.water > 0 ? <MiniBar value={water / goals.water} color={c.info} /> : null}
      </Card>

      <Section title={t('nutrition.meals')}>
        <Card list>
          {dayMeals.length === 0 ? (
            <Txt v="dim" style={{ paddingVertical: space.lg, textAlign: 'center' }}>
              {t('nutrition.noMeals')}
            </Txt>
          ) : null}
          {dayMeals.map((meal, i) => {
            const summary = FOOD_GROUPS.filter((g) => meal.portions[g] > 0)
              .map((g) => `${FOOD_EMOJI[g]} ${formatAmount(meal.portions[g])}`)
              .join('  ');
            const extra = [meal.rating ? d.nutrition.ratings[meal.rating] : '', meal.kcal !== null ? `${meal.kcal} ${t('nutrition.kcal')}` : '', ...(meal.foods ?? []).map((f) => f.name), meal.note].filter(Boolean).join(' · ');
            return (
              <SwipeToDelete key={meal.id} name={d.nutrition.slots[meal.slot]} onDelete={() => getState().remove('meals', meal.id)} enabled={!locked}>
              <Pressable
                accessibilityRole="button"
                disabled={locked}
                onPress={() => setEditing(meal)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: i === dayMeals.length - 1 ? 0 : 1, borderColor: c.border, opacity: pressed ? 0.7 : 1 })}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt style={{ fontWeight: '600' }}>
                    {d.nutrition.slots[meal.slot]} · {meal.time}
                  </Txt>
                  {summary ? <Txt>{summary}</Txt> : null}
                  {extra ? (
                    <Txt v="caption" numberOfLines={1}>
                      {extra}
                    </Txt>
                  ) : null}
                </View>
                {locked ? null : <Ionicons name="chevron-forward" size={18} color={c.textFaint} />}
              </Pressable>
              </SwipeToDelete>
            );
          })}
        </Card>
        {locked ? null : <Button icon="add" label={t('nutrition.addMeal')} onPress={() => setEditing(blankMeal(date))} style={{ marginTop: space.md }} />}
      </Section>

      {goalCount > 0 ? (
        <Section title={t('nutrition.week')}>
          <Card style={{ gap: space.sm }}>
            <Txt v="caption">{t('nutrition.weekHint')}</Txt>
            <BarChart data={week} color={c.success} target={goalCount} />
          </Card>
        </Section>
      ) : null}

      <SheetPresence item={editing}>{(item) => <MealSheet key={item.id} meal={item} onClose={() => setEditing(null)} />}</SheetPresence>
      <NutritionGoalsSheet visible={goalsOpen} onClose={() => setGoalsOpen(false)} />
    </Screen>
  );
}
