import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  Coffee,
  Cookie,
  Droplets,
  Leaf,
  Moon,
  Plus,
  ScanLine,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Undo2,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { FoodEntry, MealType, Nutrition, NutritionGoals } from '@/types';
import { useApp } from '@/context/AppContext';
import { DateNavigator } from '@/components/DateNavigator';
import { MealRow } from '@/components/MealRow';
import { MealDetailSheet } from '@/components/MealDetailSheet';
import { AddFoodDialog } from '@/components/AddFoodDialog';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { Button } from '@/components/ui/Button';
import { buildDailyInsight, sumEntries } from '@/lib/nutrition';
import {
  OZ_TO_ML,
  cn,
  combineDateAndTime,
  dateKeyOf,
  dayLabel,
  firstName,
  formatDateLong,
  formatKcal,
  formatWater,
  greeting,
  mlToOz,
  round,
  todayKey,
} from '@/lib/utils';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const MEAL_META: Record<MealType, { label: string; icon: LucideIcon }> = {
  breakfast: { label: 'Breakfast', icon: Coffee },
  lunch: { label: 'Lunch', icon: Sun },
  dinner: { label: 'Dinner', icon: Moon },
  snack: { label: 'Snacks', icon: Cookie },
};

const WATER_QUICK_IMPERIAL = [
  { label: '8 oz', ml: 236.6 },
  { label: '12 oz', ml: 354.9 },
  { label: '16 oz', ml: 473.2 },
  { label: '24 oz', ml: 709.8 },
];

const WATER_QUICK_METRIC = [
  { label: '250 ml', ml: 250 },
  { label: '350 ml', ml: 350 },
  { label: '500 ml', ml: 500 },
  { label: '700 ml', ml: 700 },
];

export function DashboardPage() {
  const { profile, goals, entries, water, addWater, deleteWater, showToast } = useApp();
  const [dateKey, setDateKey] = useState(todayKey());
  const [selectedEntry, setSelectedEntry] = useState<FoodEntry | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [waterBusy, setWaterBusy] = useState(false);
  const [customWaterOpen, setCustomWaterOpen] = useState(false);
  const [customWater, setCustomWater] = useState('');

  const units = profile?.units ?? 'imperial';
  const isToday = dateKey === todayKey();
  const today = todayKey();

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => dateKeyOf(e.consumed_at) === dateKey)
        .sort((a, b) => (a.consumed_at < b.consumed_at ? -1 : 1)),
    [entries, dateKey],
  );

  const dayWater = useMemo(
    () =>
      water
        .filter((w) => dateKeyOf(w.consumed_at) === dateKey)
        .sort((a, b) => (a.consumed_at < b.consumed_at ? 1 : -1)),
    [water, dateKey],
  );

  const totals = useMemo(() => sumEntries(dayEntries), [dayEntries]);
  const waterTotal = useMemo(() => dayWater.reduce((sum, w) => sum + Number(w.amount_ml || 0), 0), [dayWater]);
  const insight = useMemo(
    () => buildDailyInsight(totals, goals, waterTotal, dayEntries.length, profile),
    [totals, goals, waterTotal, dayEntries.length, profile],
  );

  const grouped = useMemo(
    () =>
      MEAL_ORDER.map((type) => ({
        type,
        ...MEAL_META[type],
        items: dayEntries.filter((e) => e.meal_type === type),
      })).filter((g) => g.items.length > 0),
    [dayEntries],
  );

  const handleAddWater = async (amountMl: number) => {
    if (!Number.isFinite(amountMl) || amountMl <= 0) return;
    setWaterBusy(true);
    try {
      const at = isToday ? undefined : combineDateAndTime(dateKey, '12:00');
      await addWater(amountMl, at);
      if (!isToday) showToast(`Water added to ${dayLabel(dateKey)}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'We could not log that water. Try again.', 'error');
    } finally {
      setWaterBusy(false);
    }
  };

  const handleCustomWater = async (e: FormEvent) => {
    e.preventDefault();
    const raw = Number(customWater);
    if (!Number.isFinite(raw) || raw <= 0) {
      showToast('Enter an amount greater than zero.', 'error');
      return;
    }
    const ml = units === 'metric' ? raw : raw * OZ_TO_ML;
    if (ml > 5000) {
      showToast('Keep each water entry at 5000 ml or less.', 'error');
      return;
    }
    await handleAddWater(ml);
    setCustomWater('');
    setCustomWaterOpen(false);
  };

  const handleUndoWater = async () => {
    const last = dayWater[0];
    if (!last) return;
    setWaterBusy(true);
    try {
      await deleteWater(last.id);
      showToast('Last water entry removed', 'info');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'We could not remove that entry.', 'error');
    } finally {
      setWaterBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-leaf">
            {isToday ? formatDateLong(dateKey) : `From your diary · ${dayLabel(dateKey)}`}
          </p>
          <h1 className="title-xl mt-1.5 text-ink">
            {isToday ? `${greeting()}, ${firstName(profile?.name)}.` : formatDateLong(dateKey)}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {isToday ? 'Here’s your plate so far — no judgment, just clarity.' : 'A look at what was logged on this day.'}
          </p>
        </div>
        <DateNavigator dateKey={dateKey} onChange={setDateKey} maxDate={today} />
      </header>

      {/* Quick actions */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link
          to="/app/scan"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-pear px-4 text-[13px] font-bold text-[#173f2a] shadow-sm transition hover:bg-[#c8e77c] active:scale-[0.98]"
        >
          <ScanLine className="size-4" aria-hidden />
          Scan food
        </Link>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink transition hover:bg-surface-2"
        >
          <Plus className="size-4 text-leaf" aria-hidden />
          Add food manually
        </button>
        <button
          type="button"
          onClick={() => handleAddWater(units === 'metric' ? 250 : 236.6)}
          disabled={waterBusy}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink transition hover:bg-surface-2 disabled:opacity-50"
        >
          <Droplets className="size-4 text-[#3f85b8]" aria-hidden />
          Add water
        </button>
        <Link
          to="/app/goals"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink transition hover:bg-surface-2"
        >
          <Target className="size-4 text-leaf" aria-hidden />
          View nutrition
        </Link>
        <Link
          to="/app/diary"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink transition hover:bg-surface-2"
        >
          <TrendingUp className="size-4 text-leaf" aria-hidden />
          View history
        </Link>
      </div>

      {/* Hero + hydration */}
      <section className="grid gap-5 xl:grid-cols-12">
        <CalorieHero totals={totals} goals={goals} mealCount={dayEntries.length} className="xl:col-span-8" />
        <HydrationCard
          waterTotal={waterTotal}
          targetMl={goals?.track_water ? goals.water_target_ml : null}
          units={units}
          isToday={isToday}
          busy={waterBusy}
          hasEntries={dayWater.length > 0}
          onAdd={(ml) => void handleAddWater(ml)}
          onUndo={() => void handleUndoWater()}
          customOpen={customWaterOpen}
          setCustomOpen={setCustomWaterOpen}
          customValue={customWater}
          setCustomValue={setCustomWater}
          onSubmitCustom={handleCustomWater}
          className="xl:col-span-4"
        />
      </section>

      {/* Meals + goals / insight */}
      <section className="grid gap-5 xl:grid-cols-12">
        <div className="card-surface p-5 sm:p-6 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="title-md text-ink">{isToday ? 'Today’s meals' : 'Meals on this day'}</h2>
              <p className="mt-0.5 text-xs text-muted">
                {dayEntries.length === 0
                  ? 'Nothing logged yet'
                  : `${dayEntries.length} ${dayEntries.length === 1 ? 'meal' : 'meals'} · ${formatKcal(totals.calories)} kcal`}
              </p>
            </div>
            <Link
              to={`/app/diary?date=${dateKey}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-1.5 text-[13px] font-semibold text-leaf transition hover:text-ink"
            >
              Open diary
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>

          {dayEntries.length === 0 ? (
            <div className="flex flex-col items-center rounded-3xl bg-surface-2/60 px-5 py-10 text-center">
              <div className="relative mb-4">
                <div className="flex size-20 items-center justify-center rounded-full border-2 border-dashed border-line bg-surface">
                  <UtensilsCrossed className="size-8 text-leaf" strokeWidth={1.6} aria-hidden />
                </div>
                <span className="absolute -right-1.5 -top-0.5 flex size-7 items-center justify-center rounded-full bg-pear text-[#173f2a] shadow-sm">
                  <Sparkles className="size-3.5" aria-hidden />
                </span>
              </div>
              <p className="title-md text-ink">Nothing on the plate yet</p>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                Scan a meal, describe it in words, or add food by hand. One log is enough to get a clearer picture.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Link
                  to="/app/scan"
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:bg-primary-hover"
                >
                  <ScanLine className="size-4" aria-hidden />
                  Scan a meal
                </Link>
                <Button variant="outline" onClick={() => setAddOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  Add food
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => {
                const subtotal = group.items.reduce((sum, e) => sum + Number(e.calories || 0), 0);
                return (
                  <div key={group.type}>
                    <div className="mb-1 flex items-center justify-between gap-2 px-2">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                        <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 text-leaf">
                          <group.icon className="size-3.5" aria-hidden />
                        </span>
                        {group.label}
                      </div>
                      <span className="tnum text-xs font-medium text-muted">{Math.round(subtotal)} kcal</span>
                    </div>
                    <div className="-mx-1">
                      {group.items.map((entry) => (
                        <MealRow key={entry.id} entry={entry} onClick={() => setSelectedEntry(entry)} />
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-2 pt-4 text-[13px]">
                <span className="text-muted">
                  Total for {isToday ? 'today' : dayLabel(dateKey).toLowerCase()}
                </span>
                <span className="tnum font-semibold text-ink">
                  {formatKcal(totals.calories)} kcal · {round(totals.protein)} g protein · {round(totals.carbohydrates)} g carbs ·{' '}
                  {round(totals.fat)} g fat
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-5 xl:col-span-4">
          <DailyGoalsCard totals={totals} goals={goals} waterTotal={waterTotal} units={units} />
          <div className={cn('rounded-[28px] border border-line p-5 shadow-card sm:p-6', insight.tone === 'warm' ? 'bg-[color-mix(in_srgb,#d9825b_10%,var(--surface))]' : 'bg-primary-soft')}>
            <div className="flex items-start gap-3.5">
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-2xl',
                  insight.tone === 'warm' ? 'bg-[#d9825b]/15 text-[#a6542f]' : 'bg-pear text-[#173f2a]',
                )}
              >
                <Sparkles className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-muted">A note from Fare</p>
                <h3 className="font-display mt-0.5 text-[1.08rem] font-bold leading-snug text-ink">{insight.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{insight.body}</p>
                <Link
                  to="/app/assistant"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-semibold text-leaf transition hover:text-ink"
                >
                  Ask Fare about your day
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MealDetailSheet entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
      <AddFoodDialog open={addOpen} onOpenChange={setAddOpen} dateKey={dateKey} />
    </div>
  );
}

function CalorieHero({
  totals,
  goals,
  mealCount,
  className,
}: {
  totals: Nutrition;
  goals: NutritionGoals | null;
  mealCount: number;
  className?: string;
}) {
  const calTarget = goals?.track_calories && goals.calorie_target && goals.calorie_target > 0 ? goals.calorie_target : null;
  const proteinTarget = goals?.track_protein && goals.protein_target > 0 ? goals.protein_target : null;
  const ringTarget = calTarget ?? proteinTarget;
  const ringValue = calTarget ? totals.calories : totals.protein;
  const ringPercent = ringTarget ? Math.round((ringValue / ringTarget) * 100) : 0;
  const ringLabel = calTarget ? 'of daily target' : proteinTarget ? 'of protein goal' : 'meals logged';
  const left = calTarget ? Math.round(calTarget - totals.calories) : null;

  return (
    <div className={cn('hero-glow relative overflow-hidden rounded-[32px] p-6 text-white shadow-float sm:p-8', className)}>
      <div className="pointer-events-none absolute inset-0 paper-grain opacity-20" aria-hidden />
      <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full border border-white/10" aria-hidden />
      <div className="pointer-events-none absolute -right-8 -top-12 size-52 rounded-full border border-white/[0.07]" aria-hidden />

      <div className="relative grid gap-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11.5px] font-medium text-white/80">
              <Leaf className="size-3.5 text-pear" aria-hidden />
              Daily overview
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11.5px] font-medium text-white/80">
              <UtensilsCrossed className="size-3.5 text-pear" aria-hidden />
              {mealCount} {mealCount === 1 ? 'meal' : 'meals'} logged
            </span>
          </div>

          <p className="mt-6 text-[13px] font-medium text-white/60">Calories enjoyed</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="tnum font-display text-[clamp(3.3rem,6.8vw,5.1rem)] font-extrabold leading-[0.86] tracking-[-0.065em] text-white">
              {formatKcal(totals.calories)}
            </span>
            <span className="tnum font-display text-lg font-semibold text-white/45">
              {calTarget ? `/ ${formatKcal(calTarget)} kcal` : 'kcal'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            {calTarget ? (
              left != null && left >= 0 ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-pear px-3 py-1.5 text-xs font-bold text-[#173f2a]">
                    <Sparkles className="size-3.5" aria-hidden />
                    {formatKcal(left)} kcal left
                  </span>
                  <span className="text-xs text-white/55">A guide, not a grade.</span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2b79f] px-3 py-1.5 text-xs font-bold text-[#4c1a0b]">
                    {formatKcal(Math.abs(left ?? 0))} kcal past target
                  </span>
                  <span className="text-xs text-white/55">That’s okay — balance the rest of the day.</span>
                </>
              )
            ) : (
              <span className="text-xs leading-relaxed text-white/60">
                No calorie target set — that’s okay. Fare is focusing on balance, fiber, and hydration with you.
              </span>
            )}
          </div>

          <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <HeroMacro
              label="Protein"
              value={totals.protein}
              target={proteinTarget}
              color="#9ed4b2"
              dot="#72c38f"
            />
            <HeroMacro
              label="Carbs"
              value={totals.carbohydrates}
              target={goals?.track_carbs ? goals.carbs_target : null}
              color="#f0cc7f"
              dot="#dfae45"
            />
            <HeroMacro
              label="Fat"
              value={totals.fat}
              target={goals?.track_fat ? goals.fat_target : null}
              color="#eba987"
              dot="#d9825b"
            />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 md:pr-2">
          <div className="relative">
            <div className="absolute inset-[-14px] rounded-full border border-white/[0.07]" aria-hidden />
            <ProgressRing
              value={ringValue}
              max={ringTarget ?? 1}
              size={216}
              strokeWidth={14}
              color="#d6f28b"
              trackColor="rgba(255,255,255,0.12)"
              ariaLabel={
                ringTarget
                  ? `${Math.round((ringValue / ringTarget) * 100)} percent of ${calTarget ? 'daily calorie' : 'protein'} goal`
                  : `${mealCount} meals logged`
              }
            >
              {ringTarget ? (
                <>
                  <span className="tnum font-display text-[3.1rem] font-extrabold leading-none tracking-[-0.055em] text-white">
                    {ringPercent}
                    <span className="ml-0.5 text-2xl font-semibold text-pear">%</span>
                  </span>
                  <span className="mt-1 max-w-[110px] text-center text-[11.5px] leading-snug text-white/55">{ringLabel}</span>
                </>
              ) : (
                <>
                  <span className="tnum font-display text-[3rem] font-extrabold leading-none text-white">{mealCount}</span>
                  <span className="mt-1 text-[11.5px] text-white/55">meals logged</span>
                </>
              )}
            </ProgressRing>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroMacro({ label, value, target, color, dot }: { label: string; value: number; target: number | null; color: string; dot: string }) {
  const percent = target ? Math.round((value / target) * 100) : null;
  const left = target ? Math.round(target - value) : null;
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.065] px-3.5 py-3 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-white/65">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: dot }} aria-hidden />
          {label}
        </span>
        <span className="tnum text-[11px] font-semibold text-white/55">{percent != null ? `${percent}%` : 'No goal'}</span>
      </div>
      <p className="tnum mt-1.5 whitespace-nowrap text-[14.5px] font-semibold text-white">
        {round(value)}
        <span className="font-normal text-white/50">{target ? ` / ${round(target)} g` : ' g'}</span>
      </p>
      <ProgressBar
        value={value}
        max={target ?? Math.max(value, 1)}
        color={color}
        trackClassName="bg-white/10"
        className="mt-2 h-1.5"
        label={`${label} progress`}
      />
      <p className="mt-1.5 text-[10.5px] text-white/45">
        {target == null ? 'Tracking off' : left != null && left >= 0 ? `${round(left)} g left` : `${round(Math.abs(left ?? 0))} g over`}
      </p>
    </div>
  );
}

function HydrationCard({
  waterTotal,
  targetMl,
  units,
  isToday,
  busy,
  hasEntries,
  onAdd,
  onUndo,
  customOpen,
  setCustomOpen,
  customValue,
  setCustomValue,
  onSubmitCustom,
  className,
}: {
  waterTotal: number;
  targetMl: number | null;
  units: 'imperial' | 'metric';
  isToday: boolean;
  busy: boolean;
  hasEntries: boolean;
  onAdd: (ml: number) => void;
  onUndo: () => void;
  customOpen: boolean;
  setCustomOpen: (open: boolean) => void;
  customValue: string;
  setCustomValue: (value: string) => void;
  onSubmitCustom: (e: FormEvent) => void;
  className?: string;
}) {
  const quick = units === 'metric' ? WATER_QUICK_METRIC : WATER_QUICK_IMPERIAL;
  const percent = targetMl ? Math.round((waterTotal / targetMl) * 100) : null;
  const filled = targetMl ? Math.min(8, Math.round((waterTotal / targetMl) * 8)) : 0;
  const unitLabel = units === 'metric' ? 'ml' : 'oz';
  const current = units === 'metric' ? formatWater(waterTotal, units, { compact: true }) : `${Math.round(mlToOz(waterTotal))} oz`;
  const targetLabel = targetMl ? (units === 'metric' ? `${Math.round(targetMl)} ml` : `${Math.round(mlToOz(targetMl))} oz`) : null;

  return (
    <div
      className={cn('relative flex flex-col overflow-hidden rounded-[28px] border border-[#5d9bc9]/20 p-5 shadow-card sm:p-6', className)}
      style={{ backgroundColor: 'color-mix(in srgb, #5d9bc9 9%, var(--surface))' }}
    >
      <div className="pointer-events-none absolute -right-12 -top-14 size-40 rounded-full bg-[#5d9bc9]/10" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-[#5d9bc9]/15 text-[#3f85b8]">
            <Droplets className="size-[19px]" aria-hidden />
          </span>
          <div>
            <h2 className="title-md text-ink">Hydration</h2>
            <p className="text-xs text-muted">{isToday ? 'Sip steady through the day' : 'Water logged that day'}</p>
          </div>
        </div>
        {percent != null && (
          <span className="rounded-full bg-surface/75 px-2.5 py-1 text-[11.5px] font-bold text-[#356f9e]">{percent}%</span>
        )}
      </div>

      <div className="relative mt-5 flex items-baseline gap-2">
        <span className="tnum font-display text-[2.35rem] font-bold leading-none tracking-[-0.045em] text-ink">{current}</span>
        <span className="tnum text-sm font-medium text-muted">{targetLabel ? `/ ${targetLabel}` : 'logged'}</span>
      </div>

      {targetMl ? (
        <div className="relative mt-4">
          <div className="flex items-center gap-1.5" aria-hidden>
            {Array.from({ length: 8 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-2.5 flex-1 rounded-full transition-colors duration-500',
                  i < filled ? 'bg-[#5d9bc9]' : 'bg-[#5d9bc9]/15',
                )}
              />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            {waterTotal >= targetMl
              ? 'Hydration goal reached — nicely done.'
              : `${formatWater(Math.max(0, targetMl - waterTotal), units, { compact: true })} to go toward your goal.`}
          </p>
        </div>
      ) : (
        <p className="relative mt-2 text-[11.5px] text-muted">No hydration goal is turned on. You can still log water here.</p>
      )}

      <div className="relative mt-5 grid grid-cols-4 gap-1.5">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            onClick={() => onAdd(q.ml)}
            className="group flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#5d9bc9]/20 bg-surface/80 px-1.5 py-2.5 text-[12px] font-semibold text-ink transition hover:border-[#5d9bc9]/50 hover:bg-surface active:scale-[0.97] disabled:opacity-50"
            aria-label={`Add ${q.label} of water`}
          >
            <Plus className="size-3.5 text-[#3f85b8] transition group-hover:scale-110" aria-hidden />
            {q.label}
          </button>
        ))}
      </div>

      <div className="relative mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
        <button
          type="button"
          onClick={() => setCustomOpen(!customOpen)}
          className="rounded-lg font-semibold text-[#356f9e] transition hover:text-ink"
          aria-expanded={customOpen}
        >
          {customOpen ? 'Close custom amount' : 'Custom amount'}
        </button>
        {hasEntries && (
          <button
            type="button"
            onClick={onUndo}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg font-medium text-muted transition hover:text-ink disabled:opacity-50"
          >
            <Undo2 className="size-3.5" aria-hidden />
            Undo last
          </button>
        )}
      </div>

      {customOpen && (
        <form onSubmit={onSubmitCustom} className="relative mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step={1}
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              placeholder={units === 'metric' ? 'e.g. 300' : 'e.g. 10'}
              aria-label={`Custom water amount in ${units === 'metric' ? 'milliliters' : 'ounces'}`}
              className="field-base h-10 bg-surface/85 pr-10 text-[13px]"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unitLabel}</span>
          </div>
          <Button type="submit" size="sm" variant="outline" loading={busy} className="bg-surface/85">
            Add
          </Button>
        </form>
      )}
    </div>
  );
}

function DailyGoalsCard({
  totals,
  goals,
  waterTotal,
  units,
}: {
  totals: Nutrition;
  goals: NutritionGoals | null;
  waterTotal: number;
  units: 'imperial' | 'metric';
}) {
  const rows: {
    key: string;
    label: string;
    value: number;
    target: number;
    unit: 'kcal' | 'g' | 'water';
    color: string;
  }[] = [];
  if (goals) {
    if (goals.track_calories && goals.calorie_target) {
      rows.push({ key: 'calories', label: 'Calories', value: totals.calories, target: goals.calorie_target, unit: 'kcal', color: '#1c4a33' });
    }
    if (goals.track_protein) rows.push({ key: 'protein', label: 'Protein', value: totals.protein, target: goals.protein_target, unit: 'g', color: '#3e7e5b' });
    if (goals.track_carbs) rows.push({ key: 'carbs', label: 'Carbohydrates', value: totals.carbohydrates, target: goals.carbs_target, unit: 'g', color: '#dfae45' });
    if (goals.track_fat) rows.push({ key: 'fat', label: 'Fat', value: totals.fat, target: goals.fat_target, unit: 'g', color: '#d9825b' });
    if (goals.track_fiber) rows.push({ key: 'fiber', label: 'Fiber', value: totals.fiber, target: goals.fiber_target, unit: 'g', color: '#6f9c67' });
    if (goals.track_water) rows.push({ key: 'water', label: 'Water', value: waterTotal, target: goals.water_target_ml, unit: 'water', color: '#5d9bc9' });
  }

  return (
    <div className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="title-md text-ink">Daily goals</h2>
          <p className="mt-0.5 text-xs text-muted">Progress updates as you log</p>
        </div>
        <Link
          to="/app/goals"
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-1.5 text-[13px] font-semibold text-leaf transition hover:text-ink"
        >
          Edit
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-surface-2 px-4 py-5 text-center">
          <p className="text-sm font-semibold text-ink">All goals are switched off</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">Turn some on in Goals to see your daily progress here.</p>
          <Link to="/app/goals" className="mt-3 inline-flex text-[13px] font-semibold text-leaf hover:text-ink">
            Set up goals
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((row) => {
            const rawPercent = row.target > 0 ? Math.round((row.value / row.target) * 100) : 0;
            const left = row.target - row.value;
            return (
              <div key={row.key}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    <span className="size-2 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
                    {row.label}
                  </span>
                  <span className="tnum text-xs font-semibold text-ink">{rawPercent}%</span>
                </div>
                <ProgressBar value={row.value} max={row.target} color={row.color} label={`${row.label} progress`} />
                <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[11.5px] text-muted">
                  <span className="tnum">
                    {row.unit === 'water'
                      ? `${formatWater(row.value, units, { compact: true })} of ${formatWater(row.target, units, { compact: true })}`
                      : `${row.unit === 'kcal' ? formatKcal(row.value) : round(row.value)} of ${row.unit === 'kcal' ? formatKcal(row.target) : round(row.target)} ${row.unit}`}
                  </span>
                  <span className={cn('tnum', left < 0 && 'text-[#a6542f]')}>
                    {left >= 0
                      ? row.unit === 'water'
                        ? `${formatWater(left, units, { compact: true })} left`
                        : `${row.unit === 'kcal' ? formatKcal(left) : round(left)} ${row.unit} left`
                      : row.unit === 'water'
                        ? `${formatWater(Math.abs(left), units, { compact: true })} over`
                        : `${row.unit === 'kcal' ? formatKcal(Math.abs(left)) : round(Math.abs(left))} ${row.unit} over`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-5 border-t border-line pt-3.5 text-[11.5px] leading-relaxed text-muted">
        Targets are gentle guides, not grades. Missing a goal is information, not failure.
      </p>
    </div>
  );
}
