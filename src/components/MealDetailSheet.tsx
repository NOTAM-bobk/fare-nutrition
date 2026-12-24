import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { FoodEntry, MealType } from '@/types';
import { useApp } from '@/context/AppContext';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Input, Label } from './ui/Field';
import { FoodGlyph } from './FoodGlyph';
import { entryImage } from './MealRow';
import { entryNutrition, nutrientUnit, sumNutrition } from '@/lib/nutrition';
import { rescaleItem } from '@/lib/analyzer';
import { round1, safeError, uid } from '@/lib/utils';
import { cn, datetimeLocalValue, defaultMealType, formatDateLong, formatTime, fromDatetimeLocal, round } from '@/lib/utils';

const MEAL_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
];

const EXTRA_KEYS: (keyof ReturnType<typeof entryNutrition>)[] = [
  'fiber',
  'sugar',
  'sodium',
  'saturated_fat',
  'unsaturated_fat',
  'cholesterol',
  'potassium',
  'calcium',
  'iron',
  'vitamin_a',
  'vitamin_c',
  'vitamin_d',
  'vitamin_b12',
];

function sourceLabel(entry: FoodEntry): string {
  if (entry.source === 'scan' && entry.ai_estimated) return 'AI estimate';
  if (entry.source === 'saved') return 'Saved food';
  if (entry.source === 'assistant') return 'Fare Coach';
  return 'Manual entry';
}

export function MealDetailSheet({
  entry,
  onClose,
}: {
  entry: FoodEntry | null;
  onClose: () => void;
}) {
  const { addEntry, updateEntry, deleteEntry, showToast } = useApp();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FoodEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const baseRef = useRef<FoodEntry | null>(null);

  useEffect(() => {
    if (entry) {
      setOpen(true);
      setEditing(false);
      setDraft(structuredClone(entry));
      baseRef.current = structuredClone(entry);
      setConfirmDelete(false);
      setError(null);
      setImgFailed(false);
    } else {
      setOpen(false);
    }
  }, [entry]);

  const close = () => {
    setOpen(false);
    setEditing(false);
    setConfirmDelete(false);
    setError(null);
    onClose();
  };

  const display = editing && draft ? draft : entry;
  if (!entry || !display) {
    return <Sheet open={false} onOpenChange={() => undefined} title="Meal details">{null}</Sheet>;
  }

  const nutrition = entryNutrition(display);
  const imgSrc = entryImage(display);
  const showPhoto = Boolean(imgSrc) && !imgFailed && !(editing && draft?.image_url !== entry.image_url);
  const extraRows = EXTRA_KEYS.filter((key) => key !== 'fiber' && (entryNutrition(entry)[key] > 0 || (draft ? entryNutrition(draft)[key] : 0) > 0));

  const startEdit = () => {
    baseRef.current = structuredClone(entry);
    setDraft(structuredClone(entry));
    setEditing(true);
    setError(null);
  };

  const cancelEdit = () => {
    setDraft(structuredClone(entry));
    setEditing(false);
    setConfirmDelete(false);
    setError(null);
  };

  const handleServingsChange = (raw: string) => {
    if (!draft) return;
    const qty = Number(raw);
    if (!Number.isFinite(qty) || qty <= 0) {
      setDraft({ ...draft, quantity: qty });
      return;
    }
    const base = baseRef.current ?? entry;
    const factor = qty / (base.quantity || 1);
    const scaled = entryNutrition(base);
    const next: FoodEntry = { ...draft, quantity: qty };
    for (const key of Object.keys(scaled) as (keyof typeof scaled)[]) {
      next[key] = round1(scaled[key] * factor);
    }
    next.ingredients = base.ingredients.map((item) => rescaleItem(item, item.grams * factor));
    setDraft(next);
  };

  const handleIngredientGrams = (index: number, raw: string) => {
    if (!draft) return;
    const grams = Math.max(0, Number(raw) || 0);
    const nextIngredients = draft.ingredients.map((item, i) => (i === index ? rescaleItem(item, grams) : item));
    const totals = sumNutrition(nextIngredients.map((i) => i.nutrition));
    setDraft({ ...draft, ingredients: nextIngredients, ...totals });
  };

  const setMacro = (key: 'calories' | 'protein' | 'carbohydrates' | 'fat' | 'fiber', raw: string) => {
    if (!draft) return;
    const value = Math.max(0, Number(raw) || 0);
    setDraft({ ...draft, [key]: value });
  };

  const validate = (): string | null => {
    if (!draft) return 'Nothing to save.';
    if (!draft.food_name.trim()) return 'Add a name for this meal.';
    if (!Number.isFinite(draft.quantity) || draft.quantity <= 0) return 'Servings must be greater than zero.';
    for (const key of ['calories', 'protein', 'carbohydrates', 'fat', 'fiber'] as const) {
      if (!Number.isFinite(Number(draft[key])) || Number(draft[key]) < 0) return 'Nutrition values cannot be negative.';
    }
    if (Number.isNaN(new Date(draft.consumed_at).getTime())) return 'Choose a valid date and time.';
    return null;
  };

  const saveEdit = async () => {
    if (!draft) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateEntry({
        ...draft,
        food_name: draft.food_name.trim(),
        ingredients: draft.ingredients.map((i) => ({ ...i, name: i.name.trim() || 'Ingredient' })),
      });
      showToast('Meal updated');
      close();
    } catch (e) {
      setError(safeError(e, 'We could not save your changes. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  const removeEntry = async () => {
    setSaving(true);
    setError(null);
    try {
      await deleteEntry(entry.id);
      showToast('Meal removed');
      close();
    } catch (e) {
      setError(safeError(e, 'We could not delete that meal. Try again.'));
      setSaving(false);
    }
  };

  const logAgain = async () => {
    setSaving(true);
    setError(null);
    try {
      const n = entryNutrition(entry);
      const now = new Date().toISOString();
      await addEntry({
        food_name: entry.food_name,
        meal_type: defaultMealType(),
        image_url: entry.image_url && !entry.image_url.startsWith('storage:') ? entry.image_url : null,
        serving_size: entry.serving_size,
        serving_unit: entry.serving_unit,
        quantity: entry.quantity,
        nutrients: n,
        source: entry.source,
        confidence: entry.confidence,
        ai_estimated: entry.ai_estimated,
        notes: entry.notes,
        consumed_at: now,
        ingredients: entry.ingredients.map((i) => ({ ...i, id: uid('item-') })),
      });
      showToast('Added to today’s diary');
      close();
    } catch (e) {
      setError(safeError(e, 'We could not add that meal again. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
        else setOpen(true);
      }}
      title={editing ? 'Edit meal' : 'Meal details'}
      description={editing ? 'Adjust portions and nutrition — totals update as you go.' : `${formatDateLong(datetimeLocalToDateKey(entry.consumed_at))} · ${formatTime(entry.consumed_at)}`}
      footer={
        editing ? (
          confirmDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-ink">Remove this meal?</span>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={saving}>
                  Keep it
                </Button>
                <Button variant="danger" size="sm" onClick={removeEntry} loading={saving}>
                  Remove meal
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="danger-soft"
                size="sm"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                aria-label="Delete meal"
              >
                <Trash2 className="size-4" aria-hidden />
                Delete
              </Button>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={cancelEdit} disabled={saving}>
                  Cancel
                </Button>
                <Button size="sm" onClick={saveEdit} loading={saving}>
                  Save changes
                </Button>
              </div>
            </div>
          )
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="sm" onClick={logAgain} loading={saving}>
              <RotateCcw className="size-4" aria-hidden />
              Log again
            </Button>
            <Button size="sm" onClick={startEdit}>
              <Pencil className="size-4" aria-hidden />
              Edit meal
            </Button>
          </div>
        )
      }
    >
      {error && (
        <div className="mb-4 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]" role="alert">
          {error}
        </div>
      )}

      {!editing ? (
        <div className="space-y-5">
          {showPhoto ? (
            <div className="overflow-hidden rounded-3xl bg-surface-2">
              <img
                src={imgSrc as string}
                alt={display.food_name}
                onError={() => setImgFailed(true)}
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-3xl bg-surface-2 p-4">
              <FoodGlyph name={display.food_name} mealType={display.meal_type} className="size-16" iconClassName="size-7" />
              <div>
                <p className="text-sm font-semibold text-ink">No photo saved</p>
                <p className="text-xs text-muted">You can still review the full nutrition below.</p>
              </div>
            </div>
          )}

          <div>
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-ink">
                {MEAL_OPTIONS.find((m) => m.value === display.meal_type)?.label ?? display.meal_type}
              </span>
              <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-muted">
                {sourceLabel(display)}
              </span>
              {display.ai_estimated && display.confidence != null && (
                <span className="rounded-full border border-[#dfae45]/40 bg-[#dfae45]/10 px-2.5 py-1 text-[11px] font-medium text-ink">
                  {Math.round(display.confidence * 100)}% confidence
                </span>
              )}
            </div>
            <h3 className="title-lg text-ink">{display.food_name}</h3>
            <p className="mt-1 text-sm text-muted">
              {display.ingredients.length > 0
                ? `${Math.round(display.ingredients.reduce((s, i) => s + i.grams, 0))} g total`
                : `${round(display.quantity, 2)} ${display.serving_unit}`}
              {display.ai_estimated ? ' · Estimated values' : ''}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatTile label="Calories" value={Math.round(nutrition.calories)} unit="kcal" accent />
            <StatTile label="Protein" value={round(nutrition.protein)} unit="g" dot="#3e7e5b" />
            <StatTile label="Carbs" value={round(nutrition.carbohydrates)} unit="g" dot="#dfae45" />
            <StatTile label="Fat" value={round(nutrition.fat)} unit="g" dot="#d9825b" />
          </div>

          {display.ingredients.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-semibold text-ink">What’s inside</h4>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-3.5">
                {display.ingredients.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2">
                      <Plus className="size-3.5 text-leaf" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-ink">{item.name}</p>
                      <p className="text-[11.5px] text-muted">
                        {Math.round(item.grams)} g
                        {item.confidence != null && item.confidence < 0.7 ? ' · check portion' : ''}
                      </p>
                    </div>
                    <span className="tnum text-sm font-semibold text-ink">{Math.round(item.nutrition.calories)} kcal</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {extraRows.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-semibold text-ink">More nutrition</h4>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-2 rounded-2xl bg-surface-2 px-4 py-3.5 text-sm sm:grid-cols-3">
                {extraRows.map((key) => (
                  <div key={key} className="flex items-baseline justify-between gap-2">
                    <dt className="text-xs text-muted">{labelForNutrient(key)}</dt>
                    <dd className="tnum text-[13px] font-semibold text-ink">
                      {formatNutrient(nutrition[key])} {nutrientUnit(key)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {display.ai_estimated && (
            <p className="rounded-2xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
              This meal was estimated from a photo or description. Nutrition values are a helpful starting point, not exact
              measurements. You can edit anything that looks off.
            </p>
          )}
        </div>
      ) : (
        draft && (
          <div className="space-y-5">
            <div>
              <Label htmlFor="edit-food-name">Meal name</Label>
              <Input
                id="edit-food-name"
                value={draft.food_name}
                onChange={(e) => setDraft({ ...draft, food_name: e.target.value })}
                maxLength={120}
              />
            </div>

            <div>
              <Label>Meal</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MEAL_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, meal_type: m.value })}
                    aria-pressed={draft.meal_type === m.value}
                    className={cn(
                      'rounded-xl border px-2 py-2 text-[13px] font-semibold transition',
                      draft.meal_type === m.value
                        ? 'border-primary bg-primary text-primary-fg'
                        : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="edit-consumed">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-leaf" aria-hidden />
                  Logged at
                </span>
              </Label>
              <Input
                id="edit-consumed"
                type="datetime-local"
                value={draft.consumed_at ? datetimeLocalValue(draft.consumed_at) : ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (!value) return;
                  try {
                    setDraft({ ...draft, consumed_at: fromDatetimeLocal(value) });
                  } catch {
                    // ignore invalid intermediate values
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="edit-servings" hint="changes recalculate">
                  Servings
                </Label>
                <Input
                  id="edit-servings"
                  type="number"
                  inputMode="decimal"
                  min={0.25}
                  step={0.25}
                  value={Number.isFinite(draft.quantity) ? draft.quantity : ''}
                  onChange={(e) => handleServingsChange(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-unit">Serving unit</Label>
                <Input
                  id="edit-unit"
                  value={draft.serving_unit}
                  onChange={(e) => setDraft({ ...draft, serving_unit: e.target.value.slice(0, 30) })}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <Label className="mb-0">Nutrition for this entry</Label>
                <span className="text-[11px] text-muted">per logged portion</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MacroInput id="edit-cal" label="Calories (kcal)" value={draft.calories} onChange={(v) => setMacro('calories', v)} />
                <MacroInput id="edit-protein" label="Protein (g)" value={draft.protein} onChange={(v) => setMacro('protein', v)} />
                <MacroInput id="edit-carbs" label="Carbs (g)" value={draft.carbohydrates} onChange={(v) => setMacro('carbohydrates', v)} />
                <MacroInput id="edit-fat" label="Fat (g)" value={draft.fat} onChange={(v) => setMacro('fat', v)} />
                <MacroInput id="edit-fiber" label="Fiber (g)" value={draft.fiber} onChange={(v) => setMacro('fiber', v)} />
              </div>
            </div>

            {draft.ingredients.length > 0 && (
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <Label className="mb-0">Ingredients & portions</Label>
                  <span className="text-[11px] text-muted">grams recalculate totals</span>
                </div>
                <div className="space-y-2">
                  {draft.ingredients.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2">
                      <FoodGlyph name={item.name} className="size-9 rounded-xl" iconClassName="size-4" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{item.name}</p>
                        <p className="tnum text-[11px] text-muted">{Math.round(item.nutrition.calories)} kcal</p>
                      </div>
                      <div className="relative w-[96px] shrink-0">
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step={5}
                          value={Math.round(item.grams)}
                          onChange={(e) => handleIngredientGrams(index, e.target.value)}
                          className="h-9 py-1.5 pl-2.5 pr-7 text-right text-[13px]"
                          aria-label={`${item.name} grams`}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted">g</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </Sheet>
  );
}

function datetimeLocalToDateKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function StatTile({ label, value, unit, dot, accent }: { label: string; value: number; unit: string; dot?: string; accent?: boolean }) {
  return (
    <div className={cn('rounded-2xl px-3 py-3', accent ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-ink')}>
      <p className={cn('text-[11px] font-medium', accent ? 'opacity-70' : 'text-muted')}>{label}</p>
      <p className="tnum font-display mt-1 text-[22px] font-bold leading-none">
        {value}
        <span className={cn('ml-1 text-[11px] font-medium', accent ? 'opacity-70' : 'text-muted')}>{unit}</span>
      </p>
      {dot && <span className="mt-2 block h-1 w-6 rounded-full" style={{ backgroundColor: dot }} aria-hidden />}
    </div>
  );
}

function MacroInput({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (value: string) => void }) {
  return (
    <div>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={label.includes('Calories') ? 5 : 0.5}
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function labelForNutrient(key: string): string {
  const labels: Record<string, string> = {
    fiber: 'Fiber',
    sugar: 'Sugar',
    sodium: 'Sodium',
    saturated_fat: 'Saturated fat',
    unsaturated_fat: 'Unsaturated fat',
    cholesterol: 'Cholesterol',
    potassium: 'Potassium',
    calcium: 'Calcium',
    iron: 'Iron',
    vitamin_a: 'Vitamin A',
    vitamin_c: 'Vitamin C',
    vitamin_d: 'Vitamin D',
    vitamin_b12: 'Vitamin B12',
  };
  return labels[key] ?? key;
}

function formatNutrient(value: number): string {
  if (value >= 100) return String(Math.round(value));
  return String(round1(value));
}
