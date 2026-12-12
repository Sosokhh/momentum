import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { Text } from '@/components/text';
import { FoodScanSheet } from '@/components/food-scan';
import { FormGroup, FormInput, FormPicker, FormRow, FormTimeRow } from '@/components/form';
import { Button, Chip, IconButton, Row, Sheet, Txt, parseNum } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { FOOD_EMOJI, FOOD_GROUPS, MEAL_SLOTS, mealHasContent, PORTION_STEP } from '@/lib/nutrition';
import { getState, useStore } from '@/lib/store';
import { space, useTheme, type Palette } from '@/lib/theme';
import { formatAmount } from '@/lib/trackers';
import type { FoodGroup, FoodItem, Meal, MealRating, MealSlot } from '@/lib/types';

const GROUP_COLOR: Record<FoodGroup, keyof Palette> = { protein: 'training', veg: 'success', carbs: 'focus', fat: 'wealth' };

export function groupColor(c: Palette, group: FoodGroup): string {
  return c[GROUP_COLOR[group]] as string;
}

export function CountRow({
  emoji,
  label,
  hint,
  value,
  display,
  step,
  color,
  onChange,
  readOnly,
}: {
  emoji: string;
  label: string;
  hint?: string;
  value: number;
  display?: string;
  step: number;
  color: string;
  onChange: (value: number) => void;
  readOnly?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontWeight: '600' }}>{label}</Txt>
        {hint ? <Txt v="caption">{hint}</Txt> : null}
      </View>
      {readOnly ? null : <IconButton icon="remove-circle-outline" size={28} color={value > 0 ? c.textDim : c.textFaint} onPress={() => onChange(Math.max(0, value - step))} label="−" />}
      <Txt style={{ minWidth: 40, textAlign: 'center', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{display ?? formatAmount(value)}</Txt>
      {readOnly ? null : <IconButton icon="add-circle" size={28} color={color} onPress={() => onChange(value + step)} label="+" />}
    </View>
  );
}

export function MealSheet({ meal, onClose }: { meal: Meal | null; onClose: () => void }) {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const stored = useStore((s) => (meal ? s.meals[meal.id] : undefined));
  const [form, setForm] = useState<Meal | null>(meal);
  const [kcal, setKcal] = useState(meal?.kcal !== null && meal?.kcal !== undefined ? String(meal.kcal) : '');
  const [scanning, setScanning] = useState(false);
  if (!form) return null;
  const set = (patch: Partial<Meal>) => setForm({ ...form, ...patch });
  const kcalNum = parseNum(kcal);
  const invalid = kcalNum !== null && (Number.isNaN(kcalNum) || kcalNum < 0);
  const foods = form.foods ?? [];
  const currentKcal = kcalNum === null || invalid ? 0 : kcalNum;

  const addFood = (item: FoodItem) => {
    set({ foods: [...foods, item] });
    setKcal(String(Math.round(currentKcal + item.kcal)));
  };

  const removeFood = (item: FoodItem) => {
    const rest = foods.filter((f) => f.id !== item.id);
    set({ foods: rest });
    const left = Math.max(0, Math.round(currentKcal - item.kcal));
    setKcal(left === 0 && rest.length === 0 ? '' : String(left));
  };
  const next: Meal = { ...form, kcal: kcalNum === null || invalid ? null : Math.round(kcalNum), note: form.note.trim() };
  const canSave = !invalid && mealHasContent(next);

  const save = () => {
    if (!canSave) return;
    getState().put('meals', next);
    onClose();
  };

  const remove = () => {
    const run = () => {
      getState().remove('meals', form.id);
      onClose();
    };
    if (Platform.OS === 'web') return run();
    Alert.alert(t('nutrition.deleteTitle'), t('nutrition.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <Sheet
      visible={!!meal}
      onClose={onClose}
      title={stored ? t('nutrition.editMeal') : t('nutrition.newMeal')}
      footer={
        <Row>
          {stored ? <Button kind="danger" icon="trash-outline" label={t('common.delete')} onPress={remove} /> : null}
          <Button flex label={t('common.save')} onPress={save} disabled={!canSave} />
        </Row>
      }
    >
      <FormGroup style={{ marginTop: 0 }}>
        <FormPicker<MealSlot> label={t('nutrition.meal')} value={form.slot} options={MEAL_SLOTS.map((v) => ({ value: v, label: d.nutrition.slots[v] }))} onChange={(slot) => set({ slot })} />
        <FormTimeRow label={t('nutrition.time')} value={form.time} onChange={(time) => set({ time })} />
      </FormGroup>

      <FormGroup title={t('nutrition.plate')} footer={t('nutrition.portionsHint')}>
        {FOOD_GROUPS.map((g) => (
          <CountRow
            key={g}
            emoji={FOOD_EMOJI[g]}
            label={d.nutrition.groups[g]}
            hint={d.nutrition.hand[g]}
            value={form.portions[g]}
            step={PORTION_STEP}
            color={groupColor(c, g)}
            onChange={(v) => set({ portions: { ...form.portions, [g]: v } })}
          />
        ))}
      </FormGroup>

      <FormGroup title={t('nutrition.rating')}>
        <View style={{ flexDirection: 'row', gap: space.sm, paddingVertical: space.md }}>
          {([1, 2, 3] as MealRating[]).map((r) => (
            <Chip key={r} label={d.nutrition.ratings[r]} selected={form.rating === r} onPress={() => set({ rating: form.rating === r ? null : r })} />
          ))}
        </View>
      </FormGroup>

      <FormGroup title={t('nutrition.products')} footer={foods.length === 0 ? t('nutrition.productsHint') : undefined}>
        {foods.map((f) => (
          <FormRow
            key={f.id}
            label={f.name}
            value={`${formatAmount(f.grams)} g · ${f.kcal} ${t('nutrition.kcal')}`}
            right={<IconButton icon="close-circle" size={20} color={c.textFaint} onPress={() => removeFood(f)} label={t('common.delete')} />}
          />
        ))}
        <FormRow label={t('nutrition.scan')} icon="barcode-outline" color={c.accent} onPress={() => setScanning(true)} />
      </FormGroup>

      <FormGroup>
        <FormInput label={t('nutrition.calories')} value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="—" error={invalid ? t('common.invalidNumber') : null} />
        <FormInput value={form.note} onChangeText={(note) => set({ note })} placeholder={t('nutrition.notePlaceholder')} />
      </FormGroup>
      <FoodScanSheet visible={scanning} onClose={() => setScanning(false)} onAdd={addFood} />
    </Sheet>
  );
}

export function NutritionGoalsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, d } = useI18n();
  const { c } = useTheme();
  const goals = useStore((s) => s.settings.nutritionGoals);
  const set = (key: FoodGroup | 'water', value: number) => getState().updateSettings({ nutritionGoals: { ...goals, [key]: value } });

  return (
    <Sheet visible={visible} onClose={onClose} title={t('nutrition.goals')}>
      <FormGroup style={{ marginTop: 0 }} footer={t('nutrition.goalsHint')}>
        {FOOD_GROUPS.map((g) => (
          <CountRow
            key={g}
            emoji={FOOD_EMOJI[g]}
            label={d.nutrition.groups[g]}
            hint={d.nutrition.hand[g]}
            value={goals[g]}
            display={goals[g] > 0 ? undefined : '—'}
            step={1}
            color={groupColor(c, g)}
            onChange={(v) => set(g, v)}
          />
        ))}
        <CountRow emoji="💧" label={t('nutrition.water')} hint={t('nutrition.glasses')} value={goals.water} display={goals.water > 0 ? undefined : '—'} step={1} color={c.info} onChange={(v) => set('water', v)} />
      </FormGroup>
    </Sheet>
  );
}
