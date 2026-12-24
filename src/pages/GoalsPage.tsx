import { useEffect, useMemo, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { AlertCircle, Droplet, Flame, Info, RotateCcw, Save, Sparkles, Target } from 'lucide-react';
import type { NutritionGoals, Units } from '@/types';
import { useApp } from '@/context/AppContext';
import {
  computeTargets,
  defaultGoalValues,
  type GoalValues,
} from '@/lib/nutrition';
import {
  cn,
  formatKcal,
  formatWater,
  mlToOz,
  ozToMl,
  round,
  safeError,
} from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';

interface GoalsForm {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  water: string;
  trackCalories: boolean;
  trackProtein: boolean;
  trackCarbs: boolean;
  trackFat: boolean;
  trackFiber: boolean;
  trackWater: boolean;
}

type FieldKey = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'water';
type FormErrors = Partial<Record<FieldKey, string>>;

function waterToInput(ml: number, units: Units): string {
  return String(units === 'metric' ? Math.round(ml) : Math.round(mlToOz(ml)));
}

function valuesToForm(values: GoalValues, units: Units, isMinor: boolean): GoalsForm {
  return {
    calories: values.calorie_target == null ? '' : String(Math.round(values.calorie_target)),
    protein: String(Math.round(values.protein_target)),
    carbs: String(Math.round(values.carbs_target)),
    fat: String(Math.round(values.fat_target)),
    fiber: String(Math.round(values.fiber_target)),
    water: waterToInput(values.water_target_ml, units),
    trackCalories: isMinor ? false : values.track_calories,
    trackProtein: values.track_protein,
    trackCarbs: values.track_carbs,
    trackFat: values.track_fat,
    trackFiber: values.track_fiber,
    trackWater: values.track_water,
  };
}

function goalsToForm(goals: NutritionGoals | null, units: Units, isMinor: boolean): GoalsForm {
  const defaults = defaultGoalValues();
  return {
    calories:
      isMinor || goals?.calorie_target == null ? '' : String(Math.round(goals.calorie_target)),
    protein: String(Math.round(goals?.protein_target ?? defaults.protein_target)),
    carbs: String(Math.round(goals?.carbs_target ?? defaults.carbs_target)),
    fat: String(Math.round(goals?.fat_target ?? defaults.fat_target)),
    fiber: String(Math.round(goals?.fiber_target ?? defaults.fiber_target)),
    water: waterToInput(goals?.water_target_ml ?? defaults.water_target_ml, units),
    trackCalories: isMinor ? false : goals?.track_calories ?? true,
    trackProtein: goals?.track_protein ?? true,
    trackCarbs: goals?.track_carbs ?? true,
    trackFat: goals?.track_fat ?? true,
    trackFiber: goals?.track_fiber ?? true,
    trackWater: goals?.track_water ?? true,
  };
}

function parseNumber(value: string): number {
  return Number(value.trim().replace(',', '.'));
}

function validate(form: GoalsForm, units: Units, isMinor: boolean): FormErrors {
  const errors: FormErrors = {};
  const check = (key: FieldKey, enabled: boolean, min: number, max: number, label: string, unit: string) => {
    if (!enabled) return;
    const n = parseNumber(form[key]);
    if (!Number.isFinite(n) || form[key].trim() === '') {
      errors[key] = `Enter a ${label}.`;
    } else if (n < min || n > max) {
      errors[key] = `Use a value between ${min} and ${max} ${unit}.`;
    }
  };
  check('calories', form.trackCalories && !isMinor, 800, 6000, 'calorie target', 'kcal');
  check('protein', form.trackProtein, 20, 400, 'protein target', 'g');
  check('carbs', form.trackCarbs, 20, 800, 'carb target', 'g');
  check('fat', form.trackFat, 10, 300, 'fat target', 'g');
  check('fiber', form.trackFiber, 5, 100, 'fiber target', 'g');
  if (form.trackWater) {
    if (units === 'metric') check('water', true, 500, 8000, 'water target', 'ml');
    else check('water', true, 17, 270, 'water target', 'fl oz');
  }
  return errors;
}

function formToValues(form: GoalsForm, units: Units, isMinor: boolean): GoalValues {
  const num = (key: FieldKey, fallback: number) => {
    const n = parseNumber(form[key]);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const waterNum = num('water', units === 'metric' ? 2400 : 81);
  const waterMl = Math.round((units === 'metric' ? waterNum : ozToMl(waterNum)) / 10) * 10;
  return {
    calorie_target: isMinor || !form.trackCalories ? null : Math.round(num('calories', 2000)),
    protein_target: Math.round(num('protein', 100)),
    carbs_target: Math.round(num('carbs', 250)),
    fat_target: Math.round(num('fat', 67)),
    fiber_target: Math.round(num('fiber', 28)),
    water_target_ml: waterMl,
    track_calories: isMinor ? false : form.trackCalories,
    track_protein: form.trackProtein,
    track_carbs: form.trackCarbs,
    track_fat: form.trackFat,
    track_fiber: form.trackFiber,
    track_water: form.trackWater,
  };
}

export function GoalsPage() {
  const { goals, profile, updateGoals, showToast } = useApp();
  const units: Units = profile?.units ?? 'imperial';
  const isMinor = profile?.age != null && profile.age < 18;
  const waterUnit = units === 'metric' ? 'ml' : 'fl oz';

  const savedForm = useMemo(() => goalsToForm(goals, units, isMinor), [goals, units, isMinor]);
  const savedSnapshot = JSON.stringify(savedForm);

  const [form, setForm] = useState<GoalsForm>(savedForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Keep the form in sync when saved goals change underneath it (and it has no unsaved edits).
  useEffect(() => {
    setForm((current) => (JSON.stringify(current) === savedSnapshot ? current : savedForm));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedSnapshot]);

  const suggested = useMemo(() => computeTargets(profile), [profile]);
  const defaults = useMemo(() => defaultGoalValues(), []);
  const dirty = JSON.stringify(form) !== savedSnapshot;

  const update = <K extends keyof GoalsForm>(key: K, value: GoalsForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveError(null);
    const errorKey = key as FieldKey;
    if (errors[errorKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
  };

  const applyValues = (values: GoalValues, label: string) => {
    setForm(valuesToForm(values, units, isMinor));
    setErrors({});
    setSaveError(null);
    showToast(`${label} applied. Review and save to keep them.`, 'info');
  };

  const waterHint = useMemo(() => {
    const ml = units === 'metric' ? parseNumber(form.water) : ozToMl(parseNumber(form.water));
    if (!Number.isFinite(ml) || ml <= 0) return `Suggested: ${formatWater(suggested.water_target_ml, units)}`;
    const glasses = Math.max(1, Math.round(ml / 250));
    return `About ${glasses} × 250 ml glasses (${formatWater(ml, units)})`;
  }, [form.water, units, suggested.water_target_ml]);

  const macroSplit = useMemo(() => {
    const p = parseNumber(form.protein) * 4;
    const c = parseNumber(form.carbs) * 4;
    const f = parseNumber(form.fat) * 9;
    const parts = [
      { key: 'protein', label: 'Protein', kcal: Number.isFinite(p) && p > 0 ? p : 0, color: '#3e7e5b' },
      { key: 'carbs', label: 'Carbs', kcal: Number.isFinite(c) && c > 0 ? c : 0, color: '#dfae45' },
      { key: 'fat', label: 'Fat', kcal: Number.isFinite(f) && f > 0 ? f : 0, color: '#d9825b' },
    ];
    const total = parts.reduce((sum, part) => sum + part.kcal, 0);
    return {
      total,
      parts: parts.map((part) => ({
        ...part,
        pct: total > 0 ? Math.round((part.kcal / total) * 100) : 0,
      })),
    };
  }, [form.protein, form.carbs, form.fat]);

  const macroCalories = Math.round(macroSplit.total);
  const calorieNumber = parseNumber(form.calories);
  const calorieGap =
    form.trackCalories && !isMinor && Number.isFinite(calorieNumber) && calorieNumber > 0 && macroCalories > 0
      ? Math.round(calorieNumber - macroCalories)
      : null;

  const handleSave = async () => {
    setSaveError(null);
    const nextErrors = validate(form, units, isMinor);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSaveError('Check the highlighted targets before saving.');
      return;
    }
    setSaving(true);
    try {
      await updateGoals(formToValues(form, units, isMinor));
      showToast('Daily goals updated');
    } catch (e) {
      setSaveError(safeError(e, 'We could not save your goals. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const targetCount = [
    form.trackCalories && !isMinor,
    form.trackProtein,
    form.trackCarbs,
    form.trackFat,
    form.trackFiber,
    form.trackWater,
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-leaf">Goals</p>
          <h1 className="title-xl mt-1.5 text-ink">Set your own pace.</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
            Choose the targets that help you feel your best. Track all of them or only the ones that matter to you — you
            can change them any time.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-2xl border border-line bg-surface px-3.5 py-2 text-xs font-medium text-muted shadow-card sm:self-auto">
          <Target className="size-4 text-leaf" aria-hidden />
          {targetCount} of 6 targets tracked
        </div>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form
          className="min-w-0 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          noValidate
        >
          {saveError && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {saveError}
            </div>
          )}

          {/* Start from */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="title-md text-ink">Need a starting point?</h2>
                <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted">
                  Apply Fare’s suggestion based on your profile, or start from balanced reference values. You can fine-tune
                  everything below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 lg:shrink-0">
                <Button variant="pear" size="sm" onClick={() => applyValues(suggested, 'Suggested targets')}>
                  <Sparkles className="size-4" aria-hidden />
                  Suggest for me
                </Button>
                <Button variant="outline" size="sm" onClick={() => applyValues(defaults, 'Balanced defaults')}>
                  Balanced defaults
                </Button>
              </div>
            </div>
          </section>

          {/* Energy */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#fdf0e6] text-[#b4653c]">
                  <Flame className="size-[18px]" aria-hidden />
                </span>
                <div>
                  <h2 className="title-md text-ink">Energy</h2>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                    Your daily calorie target. Fare never applies a deficit or sets a calorie goal below maintenance.
                  </p>
                </div>
              </div>
              <TrackSwitch
                label="Track calories"
                checked={form.trackCalories && !isMinor}
                disabled={isMinor}
                onChange={(checked) => update('trackCalories', checked)}
              />
            </div>

            {isMinor ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-primary-soft px-4 py-3 text-[13px] leading-relaxed text-muted">
                <Info className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                <span>
                  Calorie targets stay off for teens. Instead, focus on regular meals, a variety of foods, and how you feel.
                  Your macro and hydration targets below are balanced starting points.
                </span>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start">
                <Field
                  label="Calorie target"
                  htmlFor="goal-calories"
                  hint={`Suggested: ${suggested.calorie_target ? formatKcal(suggested.calorie_target) : '—'}`}
                  error={errors.calories}
                >
                  <div className="relative">
                    <Input
                      id="goal-calories"
                      type="text"
                      inputMode="numeric"
                      value={form.calories}
                      onChange={(e) => update('calories', e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                      disabled={!form.trackCalories}
                      invalid={Boolean(errors.calories)}
                      placeholder="2000"
                      className="tnum pr-14 font-semibold"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">kcal</span>
                  </div>
                </Field>
                <div className="rounded-2xl bg-surface-2/70 px-4 py-3.5 text-[12.5px] leading-relaxed text-muted sm:mt-6">
                  {form.trackCalories ? (
                    <>
                      A gentle maintenance estimate is{' '}
                      <span className="font-semibold text-ink">
                        {suggested.calorie_target ? `${formatKcal(suggested.calorie_target)} kcal` : 'not available yet'}
                      </span>
                      {suggested.calorie_target ? ' based on your profile.' : '. Add your age, height, and weight in Settings for a personal estimate.'}{' '}
                      Listen to your hunger and adjust as needed.
                    </>
                  ) : (
                    'Calorie tracking is off. Your dashboard will show calories eaten without a target or progress bar, and no foods are marked “over”.'
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Macros */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                  <Target className="size-[18px]" aria-hidden />
                </span>
                <div>
                  <h2 className="title-md text-ink">Macronutrients</h2>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                    Protein, carbs, and fat shape your meals and keep energy steady.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <MacroField
                id="goal-protein"
                label="Protein"
                value={form.protein}
                unit="g"
                hint={`Suggested: ${round(suggested.protein_target)} g`}
                error={errors.protein}
                tracked={form.trackProtein}
                onChange={(value) => update('protein', value)}
                onToggle={(checked) => update('trackProtein', checked)}
                accent="#3e7e5b"
              />
              <MacroField
                id="goal-carbs"
                label="Carbohydrates"
                value={form.carbs}
                unit="g"
                hint={`Suggested: ${round(suggested.carbs_target)} g`}
                error={errors.carbs}
                tracked={form.trackCarbs}
                onChange={(value) => update('carbs', value)}
                onToggle={(checked) => update('trackCarbs', checked)}
                accent="#dfae45"
              />
              <MacroField
                id="goal-fat"
                label="Fat"
                value={form.fat}
                unit="g"
                hint={`Suggested: ${round(suggested.fat_target)} g`}
                error={errors.fat}
                tracked={form.trackFat}
                onChange={(value) => update('fat', value)}
                onToggle={(checked) => update('trackFat', checked)}
                accent="#d9825b"
              />
            </div>

            {macroSplit.total > 0 && (
              <div className="mt-5 rounded-2xl bg-surface-2/70 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">How your macros split</p>
                  <p className="tnum text-[11.5px] text-muted">≈ {formatKcal(macroCalories)} kcal from macros</p>
                </div>
                <div className="mt-3 flex h-2.5 w-full gap-1 overflow-hidden rounded-full" aria-hidden>
                  {macroSplit.parts.map((part) =>
                    part.pct > 0 ? (
                      <span
                        key={part.key}
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${part.pct}%`, backgroundColor: part.color }}
                      />
                    ) : null,
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
                  {macroSplit.parts.map((part) => (
                    <span key={part.key} className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full" style={{ backgroundColor: part.color }} aria-hidden />
                      {part.label} <span className="tnum font-semibold text-ink">{part.pct}%</span>
                    </span>
                  ))}
                </div>
                {calorieGap !== null && Math.abs(calorieGap) > Math.max(120, calorieNumber * 0.08) && (
                  <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
                    {calorieGap > 0
                      ? `Your macro targets add up to about ${formatKcal(macroCalories)} kcal, ${formatKcal(calorieGap)} kcal below your energy target.`
                      : `Your macro targets add up to about ${formatKcal(macroCalories)} kcal, ${formatKcal(Math.abs(calorieGap))} kcal above your energy target.`}{' '}
                    That’s okay — save what feels right for you, or nudge one of the numbers.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Fiber + water */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#e4f1f7] text-[#2f6f8f]">
                <Droplet className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 className="title-md text-ink">Fiber &amp; hydration</h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  Small daily habits that make a real difference to how you feel.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">Fiber</p>
                    <p className="text-xs text-muted">Aim for plants, beans, and whole grains.</p>
                  </div>
                  <TrackSwitch
                    label="Track fiber"
                    hideLabel
                    checked={form.trackFiber}
                    onChange={(checked) => update('trackFiber', checked)}
                  />
                </div>
                <Field
                  className="mt-3"
                  label="Daily fiber target"
                  htmlFor="goal-fiber"
                  hint={`Suggested: ${round(suggested.fiber_target)} g`}
                  error={errors.fiber}
                >
                  <div className="relative">
                    <Input
                      id="goal-fiber"
                      type="text"
                      inputMode="numeric"
                      value={form.fiber}
                      onChange={(e) => update('fiber', e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                      disabled={!form.trackFiber}
                      invalid={Boolean(errors.fiber)}
                      placeholder="28"
                      className="tnum pr-10 font-semibold"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">g</span>
                  </div>
                </Field>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">Water</p>
                    <p className="text-xs text-muted">Sip regularly through the day.</p>
                  </div>
                  <TrackSwitch
                    label="Track water"
                    hideLabel
                    checked={form.trackWater}
                    onChange={(checked) => update('trackWater', checked)}
                  />
                </div>
                <Field
                  className="mt-3"
                  label="Daily water goal"
                  htmlFor="goal-water"
                  hint={`Suggested: ${formatWater(suggested.water_target_ml, units)}`}
                  error={errors.water}
                >
                  <div className="relative">
                    <Input
                      id="goal-water"
                      type="text"
                      inputMode="numeric"
                      value={form.water}
                      onChange={(e) => update('water', e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                      disabled={!form.trackWater}
                      invalid={Boolean(errors.water)}
                      placeholder={units === 'metric' ? '2400' : '81'}
                      className="tnum pr-14 font-semibold"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">{waterUnit}</span>
                  </div>
                </Field>
                <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{form.trackWater ? waterHint : 'Water tracking is off for your dashboard.'}</p>
              </div>
            </div>
          </section>

          <div className="sticky bottom-20 z-20 flex flex-col-reverse gap-2.5 rounded-[24px] border border-line bg-surface/95 p-3.5 shadow-float backdrop-blur-md sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
            <p className="px-1.5 text-xs text-muted">
              {dirty ? (
                <span className="font-semibold text-ink">You have unsaved changes.</span>
              ) : (
                'Your goals are up to date.'
              )}
            </p>
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                onClick={() => {
                  setForm(savedForm);
                  setErrors({});
                  setSaveError(null);
                }}
                disabled={!dirty || saving}
                className="flex-1 sm:flex-none"
              >
                <RotateCcw className="size-4" aria-hidden />
                Discard
              </Button>
              <Button type="submit" loading={saving} disabled={!dirty} className="flex-1 sm:flex-none">
                {!saving && <Save className="size-4" aria-hidden />}
                Save goals
              </Button>
            </div>
          </div>
        </form>

        {/* Suggestion sidebar */}
        <aside className="space-y-4 xl:sticky xl:top-6">
          <section className="card-surface overflow-hidden">
            <div className="hero-glow px-5 py-5 text-white sm:px-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-pear">
                <Sparkles className="size-3.5" aria-hidden />
                Suggested for you
              </div>
              <h2 className="font-display mt-2 text-[1.55rem] font-bold leading-tight tracking-[-0.035em]">
                A steady, no-deficit starting point.
              </h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/75">
                {isMinor
                  ? 'Calorie targets stay off for teens. Balanced macros and hydration support steady energy.'
                  : profile?.age && profile?.height_cm && profile?.weight_kg
                    ? 'Estimated maintenance from your age, height, weight, activity, and goal.'
                    : 'Balanced reference values for your goal. Add body details in Settings for a personal estimate.'}
              </p>
            </div>
            <dl className="divide-y divide-line px-5 sm:px-6">
              <SuggestionRow label="Calories" value={suggested.calorie_target ? `${formatKcal(suggested.calorie_target)} kcal` : 'Off for now'} />
              <SuggestionRow label="Protein" value={`${round(suggested.protein_target)} g`} />
              <SuggestionRow label="Carbohydrates" value={`${round(suggested.carbs_target)} g`} />
              <SuggestionRow label="Fat" value={`${round(suggested.fat_target)} g`} />
              <SuggestionRow label="Fiber" value={`${round(suggested.fiber_target)} g`} />
              <SuggestionRow label="Water" value={formatWater(suggested.water_target_ml, units)} />
            </dl>
            <div className="px-5 pb-5 pt-4 sm:px-6">
              <Button variant="soft" className="w-full" onClick={() => applyValues(suggested, 'Suggested targets')}>
                <Sparkles className="size-4" aria-hidden />
                Apply suggestion
              </Button>
            </div>
          </section>

          <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
              <div>
                <h3 className="text-sm font-semibold text-ink">A compass, not a verdict</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                  Targets are here to guide gentle choices, not to grade your day. If you have a medical condition, are
                  pregnant, or have a history of disordered eating, talk with a qualified professional before setting
                  nutrition goals.
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function TrackSwitch({
  label,
  checked,
  onChange,
  disabled = false,
  hideLabel = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  return (
    <label className={cn('flex items-center gap-2', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
      {!hideLabel && <span className="text-xs font-medium text-muted">{label}</span>}
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="relative h-6 w-11 shrink-0 rounded-full bg-line transition-colors data-[state=checked]:bg-primary disabled:cursor-not-allowed"
        aria-label={label}
      >
        <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 data-[state=checked]:translate-x-[22px]" />
      </Switch.Root>
    </label>
  );
}

function MacroField({
  id,
  label,
  value,
  unit,
  hint,
  error,
  tracked,
  onChange,
  onToggle,
  accent,
}: {
  id: string;
  label: string;
  value: string;
  unit: string;
  hint: string;
  error?: string;
  tracked: boolean;
  onChange: (value: string) => void;
  onToggle: (checked: boolean) => void;
  accent: string;
}) {
  return (
    <div className={cn('rounded-2xl border border-line bg-surface p-4 transition', !tracked && 'bg-surface-2/40')}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: accent }} aria-hidden />
          {label}
        </span>
        <Switch.Root
          checked={tracked}
          onCheckedChange={onToggle}
          className="relative h-5 w-9 shrink-0 rounded-full bg-line transition-colors data-[state=checked]:bg-primary"
          aria-label={`Track ${label.toLowerCase()}`}
        >
          <Switch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 data-[state=checked]:translate-x-[18px]" />
        </Switch.Root>
      </div>
      <Field className="mt-3" label="Daily target" htmlFor={id} hint={tracked ? hint : 'Tracking off'} error={tracked ? error : undefined}>
        <div className="relative">
          <Input
            id={id}
            type="text"
            inputMode="numeric"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
            disabled={!tracked}
            invalid={Boolean(error)}
            placeholder="0"
            className="tnum pr-10 font-semibold"
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">{unit}</span>
        </div>
      </Field>
    </div>
  );
}

function SuggestionRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="tnum text-[13.5px] font-semibold text-ink">{value}</dd>
    </div>
  );
}
