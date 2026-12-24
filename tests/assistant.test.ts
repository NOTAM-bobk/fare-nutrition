import { describe, expect, it } from 'vitest';
import { EMPTY_NUTRITION, type FoodEntry, type Profile } from '@/types';
import { localAssistantAnswer, type AssistantContext } from '@/lib/assistant';
import { defaultGoalValues } from '@/lib/nutrition';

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

function context(overrides: Partial<AssistantContext> = {}): AssistantContext {
  const profile: Profile = {
    id: 'u1',
    email: 'maya@example.com',
    name: 'Maya Chen',
    avatar_url: null,
    age: 30,
    height_cm: 168,
    weight_kg: 64,
    biological_sex: 'female',
    activity_level: 'moderately_active',
    primary_goal: 'healthy_eating',
    dietary_preferences: [],
    allergies: [],
    other_dietary: '',
    other_allergies: '',
    units: 'imperial',
    timezone: 'America/New_York',
    theme: 'light',
    onboarding_completed: true,
    created_at: '',
    updated_at: '',
  };
  return {
    profile,
    goals: { user_id: 'u1', ...defaultGoalValues(), created_at: '', updated_at: '' },
    todayEntries: [],
    yesterdayEntries: [],
    todayWaterMl: 0,
    yesterdayWaterMl: 0,
    units: 'imperial',
    ...overrides,
  };
}

describe('local coach routing', () => {
  it('greets and handles help', () => {
    expect(localAssistantAnswer('hi', context())).toMatch(/^Hi Maya\./);
    expect(localAssistantAnswer('help', context())).toMatch(/^Hi Maya\. I can help you/);
  });

  it('answers hydration with a gap toward the goal', () => {
    const answer = localAssistantAnswer('How is my water?', context({ todayWaterMl: 1200 }));
    expect(answer).toMatch(/logged/i);
    expect(answer).toMatch(/to go/);
  });

  it('routes snack questions to high-protein snacks and filters allergens', () => {
    const answer = localAssistantAnswer(
      'Give me some high-protein snack ideas',
      context({ profile: { ...context().profile!, allergies: ['shellfish', 'fish'] } }),
    );
    expect(answer).toMatch(/snack ideas/i);
    expect(answer).not.toMatch(/Tuna/);
    expect(answer).toMatch(/Plain Greek yogurt|Cottage cheese|Edamame/);
  });

  it('does not suggest shellfish when only a shellfish allergy is listed', () => {
    const answer = localAssistantAnswer(
      'Give me some high-protein snack ideas',
      context({ profile: { ...context().profile!, allergies: ['shellfish'] } }),
    );
    expect(answer).not.toMatch(/Shrimp|Prawn/);
  });

  it('suggests meals from the library and respects diet preferences', () => {
    const answer = localAssistantAnswer(
      'Help me plan a balanced dinner',
      context({ profile: { ...context().profile!, dietary_preferences: ['vegan'] } }),
    );
    expect(answer).not.toMatch(/Chicken|Salmon|yogurt|Egg/i);
    expect(answer).toMatch(/ideas from Fare's food library/);
  });

  it('summarises today when meals are logged and handles an empty day', () => {
    const empty = localAssistantAnswer('What have I eaten today?', context());
    expect(empty).toMatch(/no meals logged for today/i);

    const filled = localAssistantAnswer(
      'What have I eaten today?',
      context({
        todayEntries: [
          entry({ meal_type: 'breakfast', food_name: 'Berry yogurt bowl', calories: 420, protein: 24, carbohydrates: 55, fat: 12, fiber: 8 }),
          entry({ meal_type: 'lunch', food_name: 'Chicken salad', calories: 520, protein: 42, carbohydrates: 30, fat: 24, fiber: 9 }),
        ],
      }),
    );
    expect(filled).toMatch(/Berry yogurt bowl/);
    expect(filled).toMatch(/Chicken salad/);
    expect(filled).toMatch(/940 kcal/);
    expect(filled).toMatch(/66 g protein/);
  });

  it('handles a missing recent summary and a populated weekly summary', () => {
    expect(localAssistantAnswer('How has my week been?', context())).toMatch(/no logged meals in the last 7 days/i);
    const weekly = localAssistantAnswer(
      'Show me my 7 day trend',
      context({ recent: { days: 7, daysLogged: 5, mealsLogged: 14, avgCalories: 1900, avgProtein: 105, avgFiber: 27, avgWaterMl: 2100 } }),
    );
    expect(weekly).toMatch(/5 of 7 days/);
    expect(weekly).toMatch(/1900 kcal/);
  });

  it('keeps the next-meal wording consistent when the energy target is met', () => {
    const answer = localAssistantAnswer(
      'What should I eat next?',
      context({
        todayEntries: [entry({ calories: 2300, protein: 130, carbohydrates: 230, fat: 85, fiber: 30 })],
      }),
    );
    expect(answer).toMatch(/at or past your energy target/);
    expect(answer).toMatch(/smaller or lighter/);
    expect(answer).not.toMatch(/keep the next choice light/);
  });

  it('falls back to a capability list for unknown questions', () => {
    expect(localAssistantAnswer('tell me a joke about penguins', context())).toMatch(/I can help with a few things/);
  });
});
