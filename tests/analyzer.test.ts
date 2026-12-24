import { describe, expect, it } from 'vitest';
import { analyzeLocally, rescaleItem, suggestMealName, totalOfItems } from '@/lib/analyzer';
import { samplePlateItems, seedItem, seedItemByName } from '@/lib/foodDatabase';

describe('built-in meal analysis', () => {
  it('parses a mixed breakfast description without duplicate breads', async () => {
    const result = await analyzeLocally({
      description: '2 scrambled eggs, 2 slices of sourdough toast with butter, and a small cappuccino',
    });
    const names = result.items.map((i) => i.name);
    expect(names).toContain('Scrambled eggs');
    expect(names).toContain('Sourdough bread');
    expect(names).toContain('Butter');
    expect(names).toContain('Cappuccino');
    expect(names).not.toContain('Whole wheat bread');
    expect(result.items).toHaveLength(4);

    const grams = Object.fromEntries(result.items.map((i) => [i.name, i.grams]));
    expect(grams['Scrambled eggs']).toBe(100);
    expect(grams['Sourdough bread']).toBe(120);
    expect(grams['Butter']).toBe(14);
    expect(grams['Cappuccino']).toBe(240);
    expect(result.source).toBe('builtin');
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it('names egg dishes by preparation and honors counts', async () => {
    const fried = await analyzeLocally({ description: '1 fried egg and 3 scrambled eggs' });
    expect(fried.items.map((i) => i.name)).toEqual(['Fried egg', 'Scrambled eggs']);
    expect(fried.items.map((i) => i.grams)).toEqual([50, 150]);
  });

  it('falls back to a clearly labelled estimate for unknown foods', async () => {
    const result = await analyzeLocally({ description: "grandma's purple surprise" });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].is_estimated).toBe(true);
    expect(result.items[0].confidence).toBeLessThan(0.5);
    expect(result.notes).toMatch(/rough estimates/i);
  });

  it('falls back to a plate template for generic photo names', async () => {
    const result = await analyzeLocally({ imageName: 'IMG_2034.jpg' });
    expect(result.source).toBe('builtin');
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.meal_name.length).toBeGreaterThan(0);
  });

  it('builds sample plates with library items and distinct names', async () => {
    const items = samplePlateItems('avocado-toast');
    expect(items.length).toBeGreaterThan(2);
    expect(items.map((i) => i.name)).toContain('Soft-boiled egg');
    expect(totalOfItems(items).calories).toBeGreaterThan(200);
  });

  it('keeps serving names stable when aliases are used', () => {
    const egg = seedItemByName('Soft-boiled egg', 100);
    expect(egg?.id).toBeTruthy();
    expect(egg?.name).toBe('Egg');
    expect(seedItem('butter').grams).toBeGreaterThan(0);
  });

  it('summarises a meal name from its items', () => {
    expect(suggestMealName([])).toBe('Meal');
    expect(suggestMealName([seedItem('banana', 120)])).toBe('Banana');
    expect(suggestMealName([seedItem('salmon', 140), seedItem('brown-rice', 150), seedItem('broccoli', 90)])).toMatch(/bowl$/);
    expect(suggestMealName([seedItem('egg', 50), seedItem('sourdough', 60)])).toMatch(/plate$/);
  });

  it('rescaleItem is lossless for unchanged grams', () => {
    const item = seedItem('chicken-breast', 150);
    expect(rescaleItem(item, 150).nutrition).toEqual(item.nutrition);
  });
});
