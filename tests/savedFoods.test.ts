import { describe, expect, it } from 'vitest';
import type { SavedFood } from '@/types';
import { savedFoodOption, savedFoodServingLabel } from '@/lib/foodDatabase';

function savedFood(overrides: Partial<SavedFood> = {}): SavedFood {
  return {
    id: 's1',
    name: 'Plain Greek yogurt',
    brand: null,
    serving_size: 1,
    serving_unit: '1 cup (170 g)',
    serving_grams: 170,
    calories: 124,
    protein: 15,
    carbohydrates: 7,
    fat: 3,
    fiber: 0,
    sugar: 5,
    sodium: 60,
    is_favorite: true,
    created_at: '2026-12-23T12:00:00.000Z',
    ...overrides,
  };
}

describe('saved food serving labels', () => {
  it('does not double-prefix complete labels', () => {
    expect(savedFoodServingLabel(savedFood({ serving_unit: '1 cup (170 g)' }))).toBe('1 cup (170 g)');
    expect(savedFoodServingLabel(savedFood({ serving_unit: '1 large egg' }))).toBe('1 large egg');
    expect(savedFoodServingLabel(savedFood({ serving_unit: '2 tbsp' }))).toBe('2 tbsp');
    expect(savedFoodServingLabel(savedFood({ serving_unit: 'about 8 shrimp' }))).toBe('about 8 shrimp');
    expect(savedFoodServingLabel(savedFood({ serving_unit: '1 bowl' }))).toBe('1 bowl');
  });

  it('prefixes the count for bare or legacy units', () => {
    expect(savedFoodServingLabel(savedFood({ serving_size: 1, serving_unit: 'serving' }))).toBe('1 serving');
    expect(savedFoodServingLabel(savedFood({ serving_size: 2, serving_unit: 'serving' }))).toBe('2 servings');
    expect(savedFoodServingLabel(savedFood({ serving_size: 2, serving_unit: 'cup' }))).toBe('2 cups');
    expect(savedFoodServingLabel(savedFood({ serving_size: 1.5, serving_unit: 'tbsp' }))).toBe('1.5 tbsp');
    expect(savedFoodServingLabel(savedFood({ serving_size: 1, serving_unit: '' }))).toBe('1 serving');
  });

  it('uses the normalized label in the picker option', () => {
    const option = savedFoodOption(savedFood({ serving_unit: '1 cup (170 g)', serving_size: 1 }));
    expect(option.serving_label).toBe('1 cup (170 g)');
    expect(option.serving_grams).toBe(170);
    expect(option.name).toBe('Plain Greek yogurt');
  });
});
