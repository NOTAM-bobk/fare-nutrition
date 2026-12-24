import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Check } from 'lucide-react';
import type { FoodEntry, MealType } from '@/types';
import { useApp } from '@/context/AppContext';
import {
  optionNutrition,
  optionToFoodItem,
  type FoodOption,
} from '@/lib/foodDatabase';
import {
  cn,
  combineDateAndTime,
  dateKeyOf,
  defaultMealType,
  formatDateLong,
  round,
  safeError,
  todayKey,
} from '@/lib/utils';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Input, Label, Segmented } from './ui/Field';
import { FoodGlyph } from './FoodGlyph';
import { FoodBrowser } from './FoodBrowser';

const MEAL_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
];

export function AddFoodDialog({
  open,
  onOpenChange,
  dateKey,
  defaultMeal,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateKey?: string;
  defaultMeal?: MealType;
  onAdded?: (entry: FoodEntry) => void;
}) {
  const { addEntry, showToast } = useApp();
  const targetDate = dateKey ?? todayKey();
  const [step, setStep] = useState<'browse' | 'configure'>('browse');
  const [option, setOption] = useState<FoodOption | null>(null);
  const [amountMode, setAmountMode] = useState<'servings' | 'grams'>('servings');
  const [servingsInput, setServingsInput] = useState('1');
  const [gramsInput, setGramsInput] = useState('100');
  const [meal, setMeal] = useState<MealType>(defaultMealType());
  const [time, setTime] = useState('12:00');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('browse');
      setOption(null);
      setAmountMode('servings');
      setServingsInput('1');
      setGramsInput('100');
      setMeal(defaultMeal ?? defaultMealType());
      const isToday = targetDate === todayKey();
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setTime(isToday ? `${hh}:${mm}` : '12:00');
      setError(null);
      setSaving(false);
    }
    // Only reset when the dialog opens or its target date changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, targetDate, defaultMeal]);

  const effectiveGrams = option
    ? amountMode === 'servings'
      ? Math.max(0, Number(servingsInput) || 0) * option.serving_grams
      : Math.max(0, Number(gramsInput) || 0)
    : 0;
  const nutrition = option ? optionNutrition(option, effectiveGrams) : null;

  const switchMode = (mode: 'servings' | 'grams') => {
    if (!option || mode === amountMode) return;
    if (mode === 'grams') {
      const grams = Math.round((Number(servingsInput) || 0) * option.serving_grams);
      setGramsInput(String(grams || option.serving_grams));
    } else {
      const servings = round((Number(gramsInput) || 0) / option.serving_grams, 2);
      setServingsInput(String(servings || 0.25));
    }
    setAmountMode(mode);
  };

  const pickOption = (picked: FoodOption) => {
    setOption(picked);
    setAmountMode('servings');
    setServingsInput('1');
    setGramsInput(String(Math.round(picked.serving_grams)));
    setError(null);
    setStep('configure');
  };

  const submit = async () => {
    if (!option || !nutrition) return;
    if (!Number.isFinite(effectiveGrams) || effectiveGrams <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (effectiveGrams > 3000) {
      setError('That portion is very large. Enter 3000 g or less.');
      return;
    }
    if (!time) {
      setError('Choose a time for this meal.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const item = optionToFoodItem(option, effectiveGrams, 1);
      const consumedAt = combineDateAndTime(targetDate, time);
      const created = await addEntry({
        food_name: option.name,
        meal_type: meal,
        image_url: option.image ?? null,
        serving_size: option.serving_grams,
        serving_unit: 'g',
        quantity: Math.round(effectiveGrams),
        nutrients: nutrition,
        source: option.source === 'saved' ? 'saved' : 'manual',
        confidence: 1,
        ai_estimated: false,
        notes: null,
        consumed_at: consumedAt,
        ingredients: [item],
      });
      showToast(
        targetDate === todayKey()
          ? `Added ${option.name} to ${meal === 'snack' ? 'snacks' : meal}`
          : `Added ${option.name} to ${formatDateLong(dateKeyOf(consumedAt))}`,
      );
      onAdded?.(created);
      onOpenChange(false);
    } catch (e) {
      setError(safeError(e, 'We could not add that food. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      title={step === 'browse' ? 'Add food' : 'How much?'}
      description={
        step === 'browse'
          ? 'Pick from Fare’s food library, saved foods, or create your own.'
          : option
            ? `${option.name} · ${formatDateLong(targetDate)}`
            : undefined
      }
      side="center"
      className="sm:max-w-[620px]"
      bodyClassName="px-0 py-0"
      footer={
        step === 'configure' && option ? (
          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={() => setStep('browse')} disabled={saving}>
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </Button>
            <Button size="sm" onClick={submit} loading={saving} disabled={!nutrition || effectiveGrams <= 0}>
              <Check className="size-4" aria-hidden />
              Add to diary
            </Button>
          </div>
        ) : undefined
      }
    >
      {step === 'browse' ? (
        <FoodBrowser onPick={pickOption} />
      ) : (
        option &&
        nutrition && (
          <div className="space-y-5 px-5 py-5 sm:px-6">
            {error && (
              <p className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center gap-3.5 rounded-2xl bg-surface-2 p-3.5">
              <FoodGlyph name={option.name} className="size-12 rounded-2xl" iconClassName="size-5" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{option.name}</p>
                <p className="text-xs text-muted">
                  {option.brand ? `${option.brand} · ` : ''}
                  {option.serving_label} · {Math.round(option.serving_grams)} g
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Amount</Label>
                <Segmented
                  ariaLabel="Amount unit"
                  className="mb-2.5 flex w-full"
                  value={amountMode}
                  onChange={switchMode}
                  options={[
                    { value: 'servings', label: 'Servings' },
                    { value: 'grams', label: 'Grams' },
                  ]}
                />
                {amountMode === 'servings' ? (
                  <>
                    <div className="relative">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0.25}
                        step={0.25}
                        value={servingsInput}
                        onChange={(e) => setServingsInput(e.target.value)}
                        aria-label="Number of servings"
                        className="pr-20"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
                        serving{Number(servingsInput) === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[0.5, 1, 1.5, 2].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setServingsInput(String(v))}
                          className={cn(
                            'rounded-full px-3 py-1 text-xs font-semibold transition',
                            Number(servingsInput) === v ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink',
                          )}
                        >
                          {v}×
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="relative">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        step={10}
                        value={gramsInput}
                        onChange={(e) => setGramsInput(e.target.value)}
                        aria-label="Weight in grams"
                        className="pr-8"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">g</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[50, 100, 150, 200].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setGramsInput(String(v))}
                          className={cn(
                            'rounded-full px-3 py-1 text-xs font-semibold transition',
                            Number(gramsInput) === v ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink',
                          )}
                        >
                          {v} g
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-2xl bg-primary px-4 py-3.5 text-primary-fg">
                <p className="text-xs font-medium opacity-70">This portion</p>
                <p className="tnum font-display mt-1 text-[2.1rem] font-bold leading-none">
                  {Math.round(nutrition.calories)}
                  <span className="ml-1.5 text-xs font-medium opacity-70">kcal</span>
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-[11.5px]">
                  <div>
                    <p className="opacity-65">Protein</p>
                    <p className="tnum font-semibold">{round(nutrition.protein)} g</p>
                  </div>
                  <div>
                    <p className="opacity-65">Carbs</p>
                    <p className="tnum font-semibold">{round(nutrition.carbohydrates)} g</p>
                  </div>
                  <div>
                    <p className="opacity-65">Fat</p>
                    <p className="tnum font-semibold">{round(nutrition.fat)} g</p>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] opacity-65">
                  {Math.round(effectiveGrams)} g · Fiber {round(nutrition.fiber)} g
                </p>
              </div>
            </div>

            <div>
              <Label>Meal</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MEAL_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMeal(m.value)}
                    aria-pressed={meal === m.value}
                    className={cn(
                      'rounded-xl border px-2 py-2 text-[13px] font-semibold transition',
                      meal === m.value
                        ? 'border-primary bg-primary text-primary-fg'
                        : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="add-food-time">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3.5 text-leaf" aria-hidden />
                    Time
                  </span>
                </Label>
                <Input id="add-food-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div>
                <Label>Day</Label>
                <div className="field-base flex items-center bg-surface-2 text-[13px] font-medium">
                  {targetDate === todayKey() ? 'Today' : formatDateLong(targetDate)}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </Sheet>
  );
}
