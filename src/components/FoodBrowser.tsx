import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Sparkles, Star, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  FOOD_CATEGORIES,
  formatServing,
  optionNutrition,
  savedFoodOption,
  searchFoods,
  type FoodOption,
} from '@/lib/foodDatabase';
import { cn, round, safeError } from '@/lib/utils';
import { Button } from './ui/Button';
import { Field, Input, Segmented } from './ui/Field';
import { FoodGlyph } from './FoodGlyph';

type Tab = 'library' | 'saved' | 'favorites';

const ALLERGEN_LABEL: Record<string, string> = {
  peanuts: 'peanuts',
  tree_nuts: 'tree nuts',
  dairy: 'dairy',
  eggs: 'egg',
  soy: 'soy',
  shellfish: 'shellfish',
  wheat: 'wheat',
  fish: 'fish',
  sesame: 'sesame',
};

export function FoodBrowser({ onPick }: { onPick: (option: FoodOption, grams: number) => void }) {
  const { savedFoods, profile, addSavedFood, showToast } = useApp();
  const [tab, setTab] = useState<Tab>('library');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [customOpen, setCustomOpen] = useState(false);

  const options = useMemo(
    () => searchFoods(query, tab === 'library' ? category : 'All', savedFoods, tab),
    [query, category, savedFoods, tab],
  );

  const allergies = profile?.allergies ?? [];

  return (
    <div className="flex min-h-0 flex-col">
      <div className="sticky top-0 z-10 border-b border-line bg-surface px-5 pb-3 pt-4 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search foods, brands, or dishes…"
            className="h-11 pl-10 pr-9"
            aria-label="Search foods"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
              aria-label="Clear search"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Segmented<Tab>
            ariaLabel="Food list"
            size="sm"
            value={tab}
            onChange={(value) => {
              setTab(value);
              setCustomOpen(false);
            }}
            options={[
              { value: 'library', label: 'Explore' },
              { value: 'saved', label: `Saved${savedFoods.length ? ` (${savedFoods.length})` : ''}` },
              { value: 'favorites', label: 'Favorites' },
            ]}
          />
          <Button
            variant={customOpen ? 'soft' : 'ghost'}
            size="sm"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
          >
            <Plus className="size-4" aria-hidden />
            Custom food
          </Button>
        </div>

        {tab === 'library' && !customOpen && (
          <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {FOOD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                aria-pressed={category === cat}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition',
                  category === cat
                    ? 'bg-primary text-primary-fg'
                    : 'bg-surface-2 text-muted hover:text-ink',
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {customOpen ? (
        <CustomFoodForm
          onCancel={() => setCustomOpen(false)}
          onSave={async (food) => {
            const saved = await addSavedFood(food);
            const option = savedFoodOption(saved);
            showToast('Custom food saved to your foods');
            setCustomOpen(false);
            onPick(option, option.serving_grams);
          }}
        />
      ) : options.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <div className="glyph glyph-leaf mb-3 flex size-14 items-center justify-center rounded-2xl">
            {tab === 'favorites' ? <Star className="size-6" aria-hidden /> : <Search className="size-6" aria-hidden />}
          </div>
          <p className="title-md text-ink">
            {tab === 'saved'
              ? 'No saved foods yet'
              : tab === 'favorites'
                ? 'No favorites yet'
                : query
                  ? 'No foods match that search'
                  : 'Nothing in this category yet'}
          </p>
          <p className="mt-1.5 max-w-xs text-sm text-muted">
            {tab === 'saved' || tab === 'favorites'
              ? 'Create a custom food and it will appear here for quick logging.'
              : 'Try a different word, or create your own custom food.'}
          </p>
          <Button className="mt-4" size="sm" variant="outline" onClick={() => setCustomOpen(true)}>
            <Plus className="size-4" aria-hidden />
            Create a custom food
          </Button>
        </div>
      ) : (
        <div className="px-2.5 py-2 sm:px-3">
          <ul>
            {options.map((option) => {
              const per = optionNutrition(option, option.serving_grams);
              const conflicts = option.allergens.filter((a) => allergies.includes(a));
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => onPick(option, option.serving_grams)}
                    className="group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition hover:bg-surface-2 focus-visible:bg-surface-2"
                  >
                    <FoodGlyph name={option.name} className="size-12 rounded-2xl" iconClassName="size-5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-ink">{option.name}</p>
                        {option.source === 'saved' && (
                          <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-ink">Saved</span>
                        )}
                        {option.isFavorite && <Star className="size-3 fill-[#dfae45] text-[#dfae45]" aria-label="Favorite" />}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {option.brand ? `${option.brand} · ` : ''}
                        {formatServing(option)}
                      </p>
                      {conflicts.length > 0 && (
                        <p className="mt-0.5 text-[11px] font-medium text-[#a6542f]">
                          Contains {conflicts.map((c) => ALLERGEN_LABEL[c] ?? c).join(', ')} — matches your allergy list
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tnum font-display text-base font-bold leading-none text-ink">{Math.round(per.calories)}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">kcal</p>
                      <p className="mt-1 hidden text-[10.5px] text-muted sm:block">
                        P {round(per.protein)} · C {round(per.carbohydrates)} · F {round(per.fat)}
                      </p>
                    </div>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted transition group-hover:border-primary group-hover:bg-primary group-hover:text-primary-fg">
                      <Plus className="size-4" aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {tab === 'library' && (
            <p className="flex items-center justify-center gap-1.5 px-4 py-4 text-center text-[11.5px] text-muted">
              <Sparkles className="size-3.5 text-leaf" aria-hidden />
              Everyday values from Fare’s food library. Brand and recipe values vary.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function CustomFoodForm({
  onCancel,
  onSave,
}: {
  onCancel: () => void;
  onSave: (food: {
    name: string;
    brand: string | null;
    serving_size: number;
    serving_unit: string;
    serving_grams: number;
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    fiber: number;
    sugar: number;
    sodium: number;
    is_favorite: boolean;
  }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [grams, setGrams] = useState('100');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fiber, setFiber] = useState('');
  const [sugar, setSugar] = useState('');
  const [sodium, setSodium] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Add a name for this food.');
    const gramsNum = Number(grams);
    const cals = Number(calories);
    if (!Number.isFinite(gramsNum) || gramsNum <= 0) return setError('Serving weight must be greater than zero.');
    if (!calories.trim() || !Number.isFinite(cals) || cals < 0) return setError('Add calories per serving (0 or more).');
    const numberOrZero = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim().slice(0, 100),
        brand: brand.trim() ? brand.trim().slice(0, 60) : null,
        serving_size: 1,
        serving_unit: servingLabel.trim().slice(0, 40) || 'serving',
        serving_grams: gramsNum,
        calories: cals,
        protein: numberOrZero(protein),
        carbohydrates: numberOrZero(carbs),
        fat: numberOrZero(fat),
        fiber: numberOrZero(fiber),
        sugar: numberOrZero(sugar),
        sodium: numberOrZero(sodium),
        is_favorite: true,
      });
    } catch (err) {
      setError(safeError(err, 'We could not save that food.'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-6">
      <div className="rounded-2xl bg-primary-soft px-4 py-3 text-[13px] leading-relaxed text-ink">
        Add your own food with nutrition per serving. Fare uses the serving weight to scale portions when you log it.
      </div>
      {error && (
        <p className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-sm font-medium text-[var(--danger-ink)]" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Food name" htmlFor="custom-name" className="sm:col-span-2">
          <Input id="custom-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Homemade granola" maxLength={100} required />
        </Field>
        <Field label="Brand or restaurant" htmlFor="custom-brand" hint="optional">
          <Input id="custom-brand" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. My kitchen" maxLength={60} />
        </Field>
        <Field label="Serving label" htmlFor="custom-serving">
          <Input id="custom-serving" value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} placeholder="1 bowl" maxLength={40} />
        </Field>
        <Field label="Serving weight" htmlFor="custom-grams">
          <div className="relative">
            <Input id="custom-grams" type="number" inputMode="decimal" min={1} step="any" value={grams} onChange={(e) => setGrams(e.target.value)} className="pr-8" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">g</span>
          </div>
        </Field>
        <Field label="Calories per serving" htmlFor="custom-cal">
          <div className="relative">
            <Input id="custom-cal" type="number" inputMode="decimal" min={0} step="any" value={calories} onChange={(e) => setCalories(e.target.value)} placeholder="0" className="pr-12" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">kcal</span>
          </div>
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink">Macros per serving</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <MiniNum id="custom-protein" label="Protein (g)" value={protein} onChange={setProtein} />
          <MiniNum id="custom-carbs" label="Carbs (g)" value={carbs} onChange={setCarbs} />
          <MiniNum id="custom-fat" label="Fat (g)" value={fat} onChange={setFat} />
          <MiniNum id="custom-fiber" label="Fiber (g)" value={fiber} onChange={setFiber} />
          <MiniNum id="custom-sugar" label="Sugar (g)" value={sugar} onChange={setSugar} />
          <MiniNum id="custom-sodium" label="Sodium (mg)" value={sodium} onChange={setSodium} />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving}>
          Save & add
        </Button>
      </div>
    </form>
  );
}

function MiniNum({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">
        {label}
      </label>
      <Input id={id} type="number" inputMode="decimal" min={0} step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0" className="h-10" />
    </div>
  );
}
