import { describe, expect, it } from 'vitest';
import { EMPTY_NUTRITION, type FoodEntry } from '@/types';
import {
  computeTargets,
  defaultGoalValues,
  macroPercentages,
  scaleNutrition,
  sumEntries,
  sumNutrition,
} from '@/lib/nutrition';
import { rescaleItem } from '@/lib/analyzer';
import { seedItem } from '@/lib/foodDatabase';

function entry(overrides: Partial<FoodEntry>): FoodEntry {
  return {
    id: 'e1',
    food_name: 'Test meal',
    meal_type: 'lunch',
    image_url: null,
    serving_size: 1,
    serving_unit: 'serving',
    quantity: 1,
    ...EMPTY_NUTRITION,
    source: 'manual',
    confidence: null,
    ai_estimated: false,
    notes: null,
    consumed_at: '2026-12-23T12:00:00.000Z',
    created_at: '2026-12-23T12:00:00.000Z',
    ingredients: [],
    ...overrides,
  };
}

describe('nutrition math', () => {
  it('scales every nutrient and rounds to one decimal', () => {
    const scaled = scaleNutrition({ ...EMPTY_NUTRITION, calories: 100, protein: 10, fiber: 2.25 }, 1.5);
    expect(scaled.calories).toBe(150);
    expect(scaled.protein).toBe(15);
    expect(scaled.fiber).toBe(3.4);
  });

  it('sums entries and ignores non-numeric values', () => {
    const total = sumEntries([
      entry({ calories: 420, protein: 30, carbohydrates: 40, fat: 12, fiber: 6 }),
      entry({ calories: 180, protein: 12, carbohydrates: 20, fat: 6, fiber: 3 }),
    ]);
    expect(total.calories).toBe(600);
    expect(total.protein).toBe(42);
    expect(total.fiber).toBe(9);
    const safe = sumNutrition([{ calories: 100 }, { calories: Number.NaN }]);
    expect(safe.calories).toBe(100);
  });

  it('computes macro percentages that add up to 100 when calories exist', () => {
    const pct = macroPercentages({ ...EMPTY_NUTRITION, protein: 30, carbohydrates: 50, fat: 20 });
    expect(pct.protein + pct.carbs + pct.fat).toBe(100);
    expect(pct).toEqual({ protein: 24, carbs: 40, fat: 36 });
    expect(macroPercentages(EMPTY_NUTRITION)).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });

  it('keeps a target for adults but turns calorie tracking off for minors', () => {
    const adult = computeTargets({
      age: 30,
      height_cm: 170,
      weight_kg: 70,
      biological_sex: 'female',
      activity_level: 'moderately_active',
      primary_goal: 'healthy_eating',
    });
    expect(adult.calorie_target).toBeGreaterThan(1600);
    expect(adult.calorie_target).toBeLessThanOrEqual(4400);
    expect(adult.protein_target).toBeGreaterThan(55);

    const teen = computeTargets({ age: 16, height_cm: 165, weight_kg: 58, biological_sex: 'female' });
    expect(teen.calorie_target).toBeNull();
    expect(teen.track_calories).toBe(false);
    expect(defaultGoalValues().water_target_ml).toBe(2400);
  });
});

describe('rescaleItem', () => {
  it('scales nutrition proportionally to a new gram amount', () => {
    const item = seedItem('sourdough', 60);
    const before = item.nutrition.calories;
    const doubled = rescaleItem(item, 120);
    expect(doubled.grams).toBe(120);
    expect(doubled.nutrition.calories).toBeCloseTo(before * 2, 0);
    expect(doubled.name).toBe(item.name);
  });

  it('zeroes nutrition at 0 g and clamps absurd amounts', () => {
    const item = seedItem('banana', 100);
    expect(rescaleItem(item, 0).nutrition.calories).toBe(0);
    expect(rescaleItem(item, 99999).grams).toBe(3000);
  });
});
