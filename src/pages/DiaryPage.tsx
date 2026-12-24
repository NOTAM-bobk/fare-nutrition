import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Coffee,
  Cookie,
  Droplet,
  Moon,
  Plus,
  ScanLine,
  Sparkles,
  Sun,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FoodEntry, MealType } from '@/types';
import { useApp } from '@/context/AppContext';
import { buildDailyInsight, remainingLabel, sumEntries } from '@/lib/nutrition';
import {
  cn,
  combineDateAndTime,
  dateKeyOf,
  dayLabel,
  formatDateLong,
  formatKcal,
  formatTime,
  formatWater,
  ozToMl,
  pct,
  round,
  safeError,
  todayKey,
} from '@/lib/utils';
import { AddFoodDialog } from '@/components/AddFoodDialog';
import { DateNavigator } from '@/components/DateNavigator';
import { MealDetailSheet } from '@/components/MealDetailSheet';
import { MealRow } from '@/components/MealRow';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';

const MEAL_GROUPS: { type: MealType; label: string; icon: typeof Coffee }[] = [
  { type: 'breakfast', label: 'Breakfast', icon: Coffee },
  { type: 'lunch', label: 'Lunch', icon: Sun },
  { type: 'dinner', label: 'Dinner', icon: Moon },
  { type: 'snack', label: 'Snacks', icon: Cookie },
];

export function DiaryPage() {
  const { entries, water, goals, profile, addWater, deleteWater, showToast } = useApp();
  const maxDate = todayKey();
  const [selectedDate, setSelectedDate] = useState(maxDate);
  const [addOpen, setAddOpen] = useState(false);
  const [addMeal, setAddMeal] = useState<MealType>('breakfast');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [waterError, setWaterError] = useState<string | null>(null);

  const units = profile?.units ?? 'imperial';

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => dateKeyOf(e.consumed_at) === selectedDate)
        .sort((a, b) => new Date(a.consumed_at).getTime() - new Date(b.consumed_at).getTime()),
    [entries, selectedDate],
  );
  const totals = useMemo(() => sumEntries(dayEntries), [dayEntries]);

  const dayWater = useMemo(
    () =>
      water
        .filter((w) => dateKeyOf(w.consumed_at) === selectedDate)
        .sort((a, b) => new Date(b.consumed_at).getTime() - new Date(a.consumed_at).getTime()),
    [water, selectedDate],
  );
  const waterTotal = useMemo(() => dayWater.reduce((sum, w) => sum + Number(w.amount_ml || 0), 0), [dayWater]);

  const selectedEntry: FoodEntry | null = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? null,
    [entries, selectedEntryId],
  );

  const calorieTarget = goals?.track_calories ? goals.calorie_target : null;
  const insight = useMemo(
    () => buildDailyInsight(totals, goals, waterTotal, dayEntries.length, profile),
    [totals, goals, waterTotal, dayEntries.length, profile],
  );

  const waterTarget = goals?.track_water ? goals.water_target_ml : goals?.water_target_ml ?? 2400;
  const waterPct = pct(waterTotal, waterTarget);
  const waterQuickAdds =
    units === 'metric'
      ? [
          { grams: 250, label: '+250 ml' },
          { grams: 500, label: '+500 ml' },
        ]
      : [
          { grams: Math.round(ozToMl(8)), label: '+8 fl oz' },
          { grams: Math.round(ozToMl(16)), label: '+16 fl oz' },
        ];

  const openAdd = (meal: MealType) => {
    setAddMeal(meal);
    setAddOpen(true);
  };

  const handleAddWater = async (amountMl: number) => {
    setWaterError(null);
    try {
      const consumedAt =
        selectedDate === todayKey() ? new Date().toISOString() : combineDateAndTime(selectedDate, '12:00');
      await addWater(amountMl, consumedAt);
      showToast(`${formatWater(amountMl, units, { compact: true })} of water added`, 'success');
    } catch (e) {
      setWaterError(safeError(e, 'We could not log that water. Please try again.'));
    }
  };

  const handleDeleteWater = async (id: string) => {
    setWaterError(null);
    try {
      await deleteWater(id);
    } catch (e) {
      setWaterError(safeError(e, 'We could not remove that water entry. Please try again.'));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-leaf">Diary</p>
          <h1 className="title-xl mt-1.5 text-ink">Your food diary.</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
            Look back at any day, edit meals, and see how the little choices added up.
          </p>
        </div>
        <DateNavigator dateKey={selectedDate} onChange={setSelectedDate} maxDate={maxDate} className="self-start sm:self-auto" />
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_336px]">
        <div className="min-w-0 space-y-5">
          {/* Day summary */}
          <section className="card-surface p-5 sm:p-6" aria-label="Day nutrition summary">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-leaf">{dayLabel(selectedDate)}</p>
                <h2 className="title-lg mt-0.5 text-ink">{formatDateLong(selectedDate)}</h2>
              </div>
              <Button onClick={() => openAdd(dayEntries.length === 0 ? 'breakfast' : 'snack')} className="shrink-0">
                <Plus className="size-4" aria-hidden />
                Add food
              </Button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,230px)_minmax(0,1fr)]">
              <div className="relative overflow-hidden rounded-[24px] bg-primary p-5 text-primary-fg">
                <div className="hero-glow pointer-events-none absolute inset-0 opacity-70" aria-hidden />
                <div className="relative">
                  <p className="text-xs font-medium text-white/70">Calories eaten</p>
                  <p className="tnum font-display mt-1.5 text-[2.65rem] font-extrabold leading-none tracking-[-0.05em]">
                    {formatKcal(totals.calories)}
                  </p>
                  <p className="mt-2 text-xs font-medium text-white/80">
                    {calorieTarget
                      ? `of ${formatKcal(calorieTarget)} kcal · ${remainingLabel(totals.calories, calorieTarget)}`
                      : 'No calorie target for this day'}
                  </p>
                  {calorieTarget && (
                    <ProgressBar
                      value={pct(totals.calories, calorieTarget)}
                      max={100}
                      color="#d6f28b"
                      trackClassName="bg-white/15"
                      className="mt-3.5"
                      label="Calories progress"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                <MacroMini
                  label="Protein"
                  value={totals.protein}
                  target={goals?.track_protein ? goals.protein_target : null}
                  color="#3e7e5b"
                />
                <MacroMini
                  label="Carbs"
                  value={totals.carbohydrates}
                  target={goals?.track_carbs ? goals.carbs_target : null}
                  color="#dfae45"
                />
                <MacroMini
                  label="Fat"
                  value={totals.fat}
                  target={goals?.track_fat ? goals.fat_target : null}
                  color="#d9825b"
                />
                <MacroMini
                  label="Fiber"
                  value={totals.fiber}
                  target={goals?.track_fiber ? goals.fiber_target : null}
                  color="#6f9c67"
                />
              </div>
            </div>
          </section>

          {/* Meals */}
          {dayEntries.length === 0 ? (
            <section className="card-surface flex flex-col items-center px-6 py-12 text-center sm:py-16">
              <div className="relative flex size-16 items-center justify-center rounded-[24px] bg-primary-soft text-primary">
                <UtensilsCrossed className="size-7" strokeWidth={1.7} aria-hidden />
                <span className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-pear text-[#173f2a]">
                  <Plus className="size-3.5" strokeWidth={2.5} aria-hidden />
                </span>
              </div>
              <h2 className="font-display mt-5 text-[1.5rem] font-bold tracking-[-0.035em] text-ink">
                {dayLabel(selectedDate) === 'Today' ? 'Nothing logged today yet' : `Nothing logged ${dayLabel(selectedDate) === 'Yesterday' ? 'yesterday' : 'on this day'}`}
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                Add your first meal by hand, or scan a plate and let Fare estimate it for you. You can always edit it
                afterwards.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="pear" onClick={() => openAdd('breakfast')}>
                  <Plus className="size-4" aria-hidden />
                  Add food
                </Button>
                <Link
                  to="/app/scan"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
                >
                  <ScanLine className="size-4" aria-hidden />
                  Scan a meal
                </Link>
              </div>
            </section>
          ) : (
            <section className="card-surface p-2 sm:p-3" aria-label="Meals for the selected day">
              {MEAL_GROUPS.map((group, index) => {
                const groupEntries = dayEntries.filter((e) => e.meal_type === group.type);
                const groupCalories = groupEntries.reduce((sum, e) => sum + Number(e.calories || 0), 0);
                const Icon = group.icon;
                return (
                  <div key={group.type} className={cn(index > 0 && 'border-t border-line')}>
                    <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-4 sm:px-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-leaf">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <h3 className="font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink">{group.label}</h3>
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
                          {groupEntries.length}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {groupEntries.length > 0 && (
                          <span className="tnum text-xs font-semibold text-muted">{formatKcal(groupCalories)} kcal</span>
                        )}
                        <button
                          type="button"
                          onClick={() => openAdd(group.type)}
                          className="flex size-8 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:border-[#3e7e5b]/40 hover:bg-primary-soft hover:text-ink"
                          aria-label={`Add food to ${group.label}`}
                        >
                          <Plus className="size-4" aria-hidden />
                        </button>
                      </div>
                    </div>

                    {groupEntries.length > 0 ? (
                      <ul className="space-y-0.5 pb-1">
                        {groupEntries.map((entry) => (
                          <li key={entry.id}>
                            <MealRow entry={entry} onClick={() => setSelectedEntryId(entry.id)} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openAdd(group.type)}
                        className="mx-2 mb-2 flex w-[calc(100%-1rem)] items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-3 py-3 text-xs font-medium text-muted transition hover:border-[#3e7e5b]/40 hover:bg-surface-2/60 hover:text-ink sm:mx-3 sm:w-[calc(100%-1.5rem)]"
                      >
                        <Plus className="size-3.5" aria-hidden />
                        Nothing logged for {group.label.toLowerCase()} · add food
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </div>

        {/* Side column */}
        <aside className="space-y-4">
          <section className="card-surface p-5 sm:p-6" aria-label="Hydration">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-[#e4f1f7] text-[#2f6f8f]">
                  <Droplet className="size-4.5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-[1.1rem] font-bold leading-tight tracking-[-0.025em] text-ink">Hydration</h2>
                  <p className="text-[11.5px] text-muted">{dayLabel(selectedDate)}</p>
                </div>
              </div>
              <span className="tnum rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-ink">{waterPct}%</span>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <p className="tnum font-display text-[2rem] font-extrabold leading-none tracking-[-0.045em] text-ink">
                {formatWater(waterTotal, units)}
              </p>
              <p className="pb-0.5 text-xs font-medium text-muted">of {formatWater(waterTarget, units)}</p>
            </div>
            <ProgressBar value={waterPct} max={100} color="#4e93b5" trackClassName="bg-[#e4f1f7]" className="mt-3" label="Hydration progress" />

            <div className="mt-4 grid grid-cols-2 gap-2">
              {waterQuickAdds.map((q) => (
                <Button key={q.label} variant="soft" size="sm" onClick={() => void handleAddWater(q.grams)}>
                  <Droplet className="size-3.5" aria-hidden />
                  {q.label}
                </Button>
              ))}
            </div>

            {waterError && (
              <p className="mt-3 rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]" role="alert">
                {waterError}
              </p>
            )}

            {dayWater.length > 0 ? (
              <ul className="thin-scroll mt-4 max-h-44 space-y-1 overflow-y-auto pr-1">
                {dayWater.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs transition hover:bg-surface-2">
                    <span className="flex items-center gap-2 text-muted">
                      <Droplet className="size-3.5 text-[#4e93b5]" aria-hidden />
                      <span className="tnum font-semibold text-ink">{formatWater(w.amount_ml, units, { compact: true })}</span>
                      <span>{formatTime(w.consumed_at)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWater(w.id)}
                      className="flex size-7 items-center justify-center rounded-full text-faint transition hover:bg-surface-2 hover:text-[var(--danger-ink)]"
                      aria-label={`Remove ${formatWater(w.amount_ml, units, { compact: true })} water entry`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-xl bg-surface-2/60 px-3 py-2.5 text-xs leading-relaxed text-muted">
                No water logged yet. Tap a glass above to add your first one.
              </p>
            )}
          </section>

          <section
            className={cn('rounded-[28px] p-5 sm:p-6', insight.tone === 'warm' ? '' : 'bg-primary-soft')}
            style={insight.tone === 'warm' ? { backgroundColor: 'color-mix(in srgb, #d9825b 12%, var(--surface))' } : undefined}
            aria-label="Insight for the selected day"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full',
                  insight.tone === 'warm' ? 'bg-[#f3d6c5] text-[#8a4a2b]' : 'bg-pear text-[#173f2a]',
                )}
              >
                <Sparkles className="size-4" aria-hidden />
              </span>
              <h2 className="font-display text-[1.1rem] font-bold tracking-[-0.025em] text-ink">{insight.title}</h2>
            </div>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">{insight.body}</p>
            <Link
              to="/app/goals"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-leaf transition hover:gap-2.5"
            >
              Adjust your goals
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </section>
        </aside>
      </div>

      <AddFoodDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        dateKey={selectedDate}
        defaultMeal={addMeal}
      />
      <MealDetailSheet entry={selectedEntry} onClose={() => setSelectedEntryId(null)} />
    </div>
  );
}

function MacroMini({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number | null | undefined;
  color: string;
}) {
  const hasTarget = Boolean(target && target > 0);
  return (
    <div className="rounded-2xl border border-line bg-surface px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        {label}
      </p>
      <p className="tnum font-display mt-1.5 text-[1.2rem] font-bold leading-none text-ink">
        {round(value)}
        <span className="ml-0.5 font-sans text-[11px] font-medium text-muted">g</span>
      </p>
      {hasTarget ? (
        <>
          <ProgressBar value={pct(value, target)} max={100} color={color} className="mt-2.5" label={`${label} progress`} />
          <p className="tnum mt-1.5 text-[10.5px] text-muted">of {round(target ?? 0)} g</p>
        </>
      ) : (
        <p className="mt-2 text-[10.5px] text-muted">Not tracked</p>
      )}
    </div>
  );
}
