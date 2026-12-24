import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CalendarCheck,
  Droplet,
  Flame,
  Leaf,
  Plus,
  ScanLine,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import type { MealType, Units } from '@/types';
import { useApp } from '@/context/AppContext';
import { sumEntries } from '@/lib/nutrition';
import {
  addDaysKey,
  cn,
  dateKeyOf,
  daysBetweenKeys,
  formatDateLong,
  formatKcal,
  formatWater,
  lastNDates,
  mlToOz,
  parseDateKey,
  pct,
  round,
  todayKey,
} from '@/lib/utils';
import { AddFoodDialog } from '@/components/AddFoodDialog';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';
import { Field, Input, Segmented } from '@/components/ui/Field';

type Range = '7' | '14' | '30' | 'custom';
type TrendMetric = 'protein' | 'carbs' | 'fat' | 'fiber' | 'water';

const RANGE_DAYS: Record<Exclude<Range, 'custom'>, number> = { '7': 7, '14': 14, '30': 30 };
const MAX_CUSTOM_DAYS = 90;

const MACRO_COLORS = {
  protein: '#3e7e5b',
  carbs: '#dfae45',
  fat: '#d9825b',
};

interface TrendDay {
  key: string;
  axisLabel: string;
  fullLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  water: number;
  meals: number;
}

interface TooltipEntry {
  payload?: TrendDay;
}

export function AnalyticsPage() {
  const { entries, water, goals, profile, theme, showToast } = useApp();
  const units: Units = profile?.units ?? 'imperial';
  const [range, setRange] = useState<Range>('7');
  const [customFrom, setCustomFrom] = useState(() => addDaysKey(todayKey(), -13));
  const [customTo, setCustomTo] = useState(() => todayKey());
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('protein');
  const [addOpen, setAddOpen] = useState(false);

  const today = todayKey();

  const customKeys = useMemo(() => {
    const end = !customTo || customTo > today ? today : customTo;
    let start = customFrom && customFrom <= end ? customFrom : addDaysKey(end, -13);
    if (daysBetweenKeys(start, end).length > MAX_CUSTOM_DAYS) start = addDaysKey(end, -(MAX_CUSTOM_DAYS - 1));
    return daysBetweenKeys(start, end);
  }, [customFrom, customTo, today]);

  const dayKeys = useMemo(
    () => (range === 'custom' ? customKeys : lastNDates(RANGE_DAYS[range], today)),
    [range, customKeys, today],
  );
  const periodDays = dayKeys.length;

  const chartData = useMemo<TrendDay[]>(() => {
    return dayKeys.map((key) => {
      const dayEntries = entries.filter((e) => dateKeyOf(e.consumed_at) === key);
      const totals = sumEntries(dayEntries);
      const dayWater = water
        .filter((w) => dateKeyOf(w.consumed_at) === key)
        .reduce((sum, w) => sum + Number(w.amount_ml || 0), 0);
      return {
        key,
        axisLabel: dayKeys.length === 7 ? format(parseDateKey(key), 'EEE') : format(parseDateKey(key), 'MMM d'),
        fullLabel: formatDateLong(key),
        calories: Math.round(totals.calories),
        protein: round(totals.protein),
        carbs: round(totals.carbohydrates),
        fat: round(totals.fat),
        fiber: round(totals.fiber),
        water: dayWater,
        meals: dayEntries.length,
      };
    });
  }, [entries, water, dayKeys]);

  const loggedDays = useMemo(() => chartData.filter((d) => d.meals > 0), [chartData]);
  const loggedCount = loggedDays.length;

  const periodEntries = useMemo(
    () => entries.filter((e) => dayKeys.some((k) => k === dateKeyOf(e.consumed_at))),
    [entries, dayKeys],
  );
  const periodTotals = useMemo(() => sumEntries(periodEntries), [periodEntries]);

  const averages = useMemo(() => {
    const div = Math.max(1, loggedCount);
    return {
      calories: loggedCount ? periodTotals.calories / div : 0,
      protein: loggedCount ? periodTotals.protein / div : 0,
      carbs: loggedCount ? periodTotals.carbohydrates / div : 0,
      fat: loggedCount ? periodTotals.fat / div : 0,
      fiber: loggedCount ? periodTotals.fiber / div : 0,
      sugar: loggedCount ? periodTotals.sugar / div : 0,
      sodium: loggedCount ? periodTotals.sodium / div : 0,
      water: loggedCount ? loggedDays.reduce((sum, d) => sum + d.water, 0) / div : 0,
    };
  }, [periodTotals, loggedDays, loggedCount]);

  const allLoggedKeys = useMemo(() => new Set(entries.map((e) => dateKeyOf(e.consumed_at))), [entries]);

  const currentStreak = useMemo(() => {
    let cursor = today;
    if (!allLoggedKeys.has(cursor)) cursor = addDaysKey(cursor, -1);
    let streak = 0;
    let guard = 0;
    while (allLoggedKeys.has(cursor) && guard < 3650) {
      streak += 1;
      cursor = addDaysKey(cursor, -1);
      guard += 1;
    }
    return streak;
  }, [allLoggedKeys, today]);

  const macroSplit = useMemo(() => {
    const p = periodTotals.protein * 4;
    const c = periodTotals.carbohydrates * 4;
    const f = periodTotals.fat * 9;
    const total = p + c + f;
    const share = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
    const proteinShare = share(p);
    const carbsShare = share(c);
    const fatShare = total > 0 ? Math.max(0, 100 - proteinShare - carbsShare) : 0;
    return {
      total,
      slices: [
        { key: 'protein', name: 'Protein', value: p, share: proteinShare, grams: loggedCount ? periodTotals.protein / Math.max(1, loggedCount) : 0, color: MACRO_COLORS.protein },
        { key: 'carbs', name: 'Carbs', value: c, share: carbsShare, grams: loggedCount ? periodTotals.carbohydrates / Math.max(1, loggedCount) : 0, color: MACRO_COLORS.carbs },
        { key: 'fat', name: 'Fat', value: f, share: fatShare, grams: loggedCount ? periodTotals.fat / Math.max(1, loggedCount) : 0, color: MACRO_COLORS.fat },
      ].filter((s) => s.value > 0),
    };
  }, [periodTotals, loggedCount]);

  const calorieTarget = goals?.track_calories ? goals.calorie_target : null;
  const yMax = useMemo(() => {
    const maxValue = Math.max(...chartData.map((d) => d.calories), calorieTarget ?? 0, 600);
    return Math.ceil((maxValue * 1.15) / 100) * 100;
  }, [chartData, calorieTarget]);

  const consistency = Math.round((loggedCount / Math.max(1, periodDays)) * 100);
  const chartStroke = theme === 'dark' ? '#b9dc7f' : '#2f6b4f';
  const logLabel = `${periodDays} ${periodDays === 1 ? 'day' : 'days'}`;
  const rangeLabel = logLabel;

  const patterns = useMemo(() => {
    if (loggedCount === 0) return [];
    const out: { icon: typeof TrendingUp; title: string; body: string; tint: string }[] = [];

    const proteinPeak = [...loggedDays].sort((a, b) => b.protein - a.protein)[0];
    if (proteinPeak && proteinPeak.protein > 0) {
      out.push({
        icon: TrendingUp,
        title: 'Protein peak',
        body: `${proteinPeak.fullLabel} led the period with ${round(proteinPeak.protein)} g of protein.`,
        tint: 'bg-[#e6f0e9] text-[#2f6b4f]',
      });
    }

    if (goals?.track_fiber && goals.fiber_target > 0) {
      const hit = loggedDays.filter((d) => d.fiber >= goals.fiber_target).length;
      out.push({
        icon: Leaf,
        title: 'Fiber check',
        body:
          hit > 0
            ? `${hit} of ${loggedCount} logged ${loggedCount === 1 ? 'day' : 'days'} reached your ${round(goals.fiber_target)} g fiber target.`
            : `Fiber averaged ${round(averages.fiber)} g per logged day, against a ${round(goals.fiber_target)} g target.`,
        tint: 'bg-primary-soft text-leaf',
      });
    } else if (averages.water > 0) {
      out.push({
        icon: Droplet,
        title: 'Hydration habit',
        body: `You averaged ${formatWater(averages.water, units)} of water per logged day across this period.`,
        tint: 'bg-[#e4f1f7] text-[#2f6f8f]',
      });
    }

    if (calorieTarget && calorieTarget > 0) {
      const near = loggedDays.filter((d) => Math.abs(d.calories - calorieTarget) <= calorieTarget * 0.1).length;
      out.push({
        icon: Flame,
        title: 'Energy balance',
        body:
          near > 0
            ? `${near} of ${loggedCount} logged ${loggedCount === 1 ? 'day' : 'days'} landed within 10% of your energy target.`
            : `Your logged days averaged ${formatKcal(averages.calories)} kcal, against a ${formatKcal(calorieTarget)} kcal target.`,
        tint: 'bg-[#fdf0e6] text-[#b4653c]',
      });
    } else if (averages.water > 0 && goals?.track_fiber && goals.fiber_target > 0) {
      out.push({
        icon: Droplet,
        title: 'Hydration habit',
        body: `You averaged ${formatWater(averages.water, units)} of water per logged day across this period.`,
        tint: 'bg-[#e4f1f7] text-[#2f6f8f]',
      });
    }

    if (out.length < 3) {
      const fullest = [...loggedDays].sort((a, b) => b.meals - a.meals)[0];
      if (fullest) {
        out.push({
          icon: CalendarCheck,
          title: 'Most complete day',
          body: `${fullest.fullLabel} had the most foods logged (${fullest.meals}).`,
          tint: 'bg-surface-2 text-ink',
        });
      }
    }

    return out.slice(0, 3);
  }, [loggedDays, loggedCount, goals, calorieTarget, averages, units]);

  const avgCalorieNote = useMemo(() => {
    if (!loggedCount) return 'No meals logged in this range yet';
    if (!calorieTarget) return 'No calorie target set';
    const diff = Math.round(averages.calories - calorieTarget);
    if (Math.abs(diff) <= 40) return 'Close to your daily energy target';
    return `${formatKcal(Math.abs(diff))} kcal ${diff > 0 ? 'above' : 'below'} target on average`;
  }, [loggedCount, calorieTarget, averages.calories]);

  const proteinTarget = goals?.track_protein ? goals.protein_target : null;

  const trendConfig = useMemo(() => {
    const waterFactor = units === 'imperial' ? 1 / 29.5735 : 1;
    const map: Record<TrendMetric, { label: string; unit: string; color: string; target: number | null }> = {
      protein: { label: 'Protein', unit: 'g', color: MACRO_COLORS.protein, target: goals?.track_protein ? goals.protein_target : null },
      carbs: { label: 'Carbohydrates', unit: 'g', color: MACRO_COLORS.carbs, target: goals?.track_carbs ? goals.carbs_target : null },
      fat: { label: 'Fat', unit: 'g', color: MACRO_COLORS.fat, target: goals?.track_fat ? goals.fat_target : null },
      fiber: { label: 'Fiber', unit: 'g', color: '#6f9c67', target: goals?.track_fiber ? goals.fiber_target : null },
      water: {
        label: 'Water',
        unit: units === 'imperial' ? 'fl oz' : 'ml',
        color: '#3f7f9c',
        target: goals?.track_water && goals.water_target_ml ? goals.water_target_ml * waterFactor : null,
      },
    };
    return map;
  }, [goals, units]);
  const activeTrend = trendConfig[trendMetric];
  const trendValueOf = useMemo(
    () => (day: TrendDay) =>
      trendMetric === 'water'
        ? units === 'imperial'
          ? Math.round(mlToOz(day.water))
          : Math.round(day.water)
        : Math.round(Number(day[trendMetric])),
    [trendMetric, units],
  );
  const trendData = useMemo(
    () => chartData.map((day) => ({ ...day, trendValue: trendValueOf(day) })),
    [chartData, trendValueOf],
  );
  const trendAverage = loggedCount
    ? loggedDays.reduce((sum, day) => {
        const raw = trendMetric === 'water' ? (units === 'imperial' ? mlToOz(day.water) : day.water) : Number(day[trendMetric]);
        return sum + raw;
      }, 0) / loggedCount
    : 0;
  const trendYMax = useMemo(() => {
    const maxValue = Math.max(...trendData.map((d) => d.trendValue), activeTrend.target ?? 0, trendMetric === 'water' ? 100 : 40);
    const step = maxValue > 500 ? 100 : maxValue > 150 ? 50 : 25;
    return Math.ceil((maxValue * 1.15) / step) * step;
  }, [trendData, activeTrend.target, trendMetric]);

  const topFoods = useMemo(() => {
    const map = new Map<string, { name: string; count: number; calories: number }>();
    for (const entry of periodEntries) {
      const name = entry.food_name.trim();
      if (!name) continue;
      const row = map.get(name) ?? { name, count: 0, calories: 0 };
      row.count += 1;
      row.calories += Number(entry.calories) || 0;
      map.set(name, row);
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count || b.calories - a.calories || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [periodEntries]);

  const mealSlots = useMemo(() => {
    const defs: { type: MealType; label: string }[] = [
      { type: 'breakfast', label: 'Breakfast' },
      { type: 'lunch', label: 'Lunch' },
      { type: 'dinner', label: 'Dinner' },
      { type: 'snack', label: 'Snacks' },
    ];
    return defs.map((def) => ({ ...def, count: periodEntries.filter((e) => e.meal_type === def.type).length }));
  }, [periodEntries]);
  const maxSlotCount = Math.max(1, ...mealSlots.map((slot) => slot.count));

  const nutrientRows = useMemo(
    () => [
      {
        key: 'protein',
        label: 'Protein',
        value: averages.protein,
        target: goals?.track_protein ? goals.protein_target : null,
        unit: 'g',
        color: MACRO_COLORS.protein,
      },
      {
        key: 'carbs',
        label: 'Carbohydrates',
        value: averages.carbs,
        target: goals?.track_carbs ? goals.carbs_target : null,
        unit: 'g',
        color: MACRO_COLORS.carbs,
      },
      {
        key: 'fat',
        label: 'Fat',
        value: averages.fat,
        target: goals?.track_fat ? goals.fat_target : null,
        unit: 'g',
        color: MACRO_COLORS.fat,
      },
      {
        key: 'fiber',
        label: 'Fiber',
        value: averages.fiber,
        target: goals?.track_fiber ? goals.fiber_target : null,
        unit: 'g',
        color: '#6f9c67',
      },
      {
        key: 'sugar',
        label: 'Sugar',
        value: averages.sugar,
        target: null,
        unit: 'g',
        color: '#b58c8c',
      },
      {
        key: 'sodium',
        label: 'Sodium',
        value: averages.sodium,
        target: null,
        unit: 'mg',
        color: '#8b98a5',
      },
    ],
    [averages, goals],
  );

  const addFood = () => setAddOpen(true);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-leaf">Insights</p>
          <h1 className="title-xl mt-1.5 text-ink">See the bigger picture.</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
            Trends from your food diary, not judgments. Look for patterns that help you make the next choice with more
            clarity.
          </p>
        </div>
        <div className="flex flex-col gap-3 self-start lg:items-end">
          <Segmented<Range>
            ariaLabel="Choose a date range"
            value={range}
            onChange={setRange}
            options={[
              { value: '7', label: '7 days' },
              { value: '14', label: '14 days' },
              { value: '30', label: '30 days' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          {range === 'custom' && (
            <div className="flex flex-wrap items-end gap-2.5">
              <Field label="From" htmlFor="insights-from" className="min-w-[140px]">
                <Input
                  id="insights-from"
                  type="date"
                  value={customFrom}
                  max={customTo && customTo <= today ? customTo : today}
                  onChange={(e) => setCustomFrom(e.target.value || addDaysKey(customTo || today, -13))}
                />
              </Field>
              <Field label="To" htmlFor="insights-to" className="min-w-[140px]">
                <Input
                  id="insights-to"
                  type="date"
                  value={customTo}
                  min={customFrom}
                  max={today}
                  onChange={(e) => setCustomTo(e.target.value && e.target.value <= today ? e.target.value : today)}
                />
              </Field>
              <p className="pb-2.5 text-[11.5px] text-muted">Up to {MAX_CUSTOM_DAYS} days</p>
            </div>
          )}
        </div>
      </header>

      {loggedCount === 0 ? (
        <section className="card-surface flex flex-col items-center px-6 py-14 text-center sm:py-20">
          <div className="flex size-16 items-center justify-center rounded-[24px] bg-primary-soft text-primary">
            <BarChart3 className="size-7" strokeWidth={1.7} aria-hidden />
          </div>
          <h2 className="font-display mt-5 text-[1.55rem] font-bold tracking-[-0.035em] text-ink">
            Not enough meals to see a trend yet
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            {entries.length === 0
              ? 'Log a meal or two and Fare will start turning your diary into charts, averages, and gentle patterns.'
              : `Nothing was logged in the last ${rangeLabel}. Try a longer range, or add a meal to start the picture.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button onClick={addFood}>
              <Plus className="size-4" aria-hidden />
              Add food
            </Button>
            {periodDays < 30 && entries.length > 0 ? (
              <Button variant="outline" onClick={() => setRange('30')}>
                View last 30 days
              </Button>
            ) : (
              <Link
                to="/app/scan"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
              >
                <ScanLine className="size-4" aria-hidden />
                Scan a meal
              </Link>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* KPI row */}
          <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Key averages">
            <KpiCard
              icon={Flame}
              tint="bg-[#fdf0e6] text-[#b4653c]"
              label="Avg daily calories"
              value={formatKcal(averages.calories)}
              unit="kcal"
              caption={avgCalorieNote}
            />
            <KpiCard
              icon={UtensilsCrossed}
              tint="bg-primary-soft text-leaf"
              label="Avg protein"
              value={`${round(averages.protein)}`}
              unit="g"
              caption={proteinTarget ? `of ${round(proteinTarget)} g daily target` : 'Per logged day'}
            />
            <KpiCard
              icon={CalendarCheck}
              tint="bg-[#e4f1f7] text-[#2f6f8f]"
              label="Logging consistency"
              value={`${consistency}%`}
              caption={`${loggedCount} of ${periodDays} days had meals`}
            />
            <KpiCard
              icon={Sparkles}
              tint="bg-pear text-[#173f2a]"
              label="Current streak"
              value={`${currentStreak}`}
              unit={currentStreak === 1 ? 'day' : 'days'}
              caption={currentStreak > 0 ? 'Consecutive days with a logged meal' : 'Log a meal to start your streak'}
            />
          </section>

          {/* Charts row */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="card-surface min-w-0 p-5 sm:p-6" aria-label="Calorie trend">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="title-md text-ink">Calories over time</h2>
                  <p className="mt-0.5 text-[13px] text-muted">Daily intake across the last {logLabel}.</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-medium text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1 w-4 rounded-full" style={{ backgroundColor: chartStroke }} aria-hidden />
                    Calories eaten
                  </span>
                  {calorieTarget && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0 w-4 border-t-2 border-dashed border-[#d9825b]" aria-hidden />
                      Target {formatKcal(calorieTarget)} kcal
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 h-[280px] w-full" role="img" aria-label={`Area chart of daily calories over the last ${logLabel}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 14, right: 8, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="calorieFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartStroke} stopOpacity={0.32} />
                        <stop offset="100%" stopColor={chartStroke} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6" />
                    <XAxis
                      dataKey="axisLabel"
                      tick={{ fill: 'var(--muted)', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      interval={periodDays <= 7 ? 0 : Math.ceil(periodDays / 7) - 1}
                    />
                    <YAxis
                      domain={[0, yMax]}
                      tick={{ fill: 'var(--muted)', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={58}
                      tickFormatter={(value) => formatKcal(Number(value))}
                    />
                    <Tooltip content={<TrendTooltip />} cursor={{ stroke: 'var(--line)', strokeWidth: 1.5 }} />
                    {calorieTarget && (
                      <ReferenceLine y={calorieTarget} stroke="#d9825b" strokeWidth={1.5} strokeDasharray="6 5" />
                    )}
                    <Area
                      type="monotone"
                      dataKey="calories"
                      name="Calories"
                      stroke={chartStroke}
                      strokeWidth={2.5}
                      fill="url(#calorieFill)"
                      dot={periodDays <= 7 ? { r: 3.2, fill: chartStroke, stroke: 'var(--surface)', strokeWidth: 2 } : false}
                      activeDot={{ r: 5, fill: chartStroke, stroke: 'var(--surface)', strokeWidth: 2.5 }}
                      animationDuration={650}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs text-muted">
                <span>
                  Average of{' '}
                  <span className="tnum font-semibold text-ink">{formatKcal(averages.calories)} kcal</span> on logged days
                </span>
                <span>{loggedCount === 1 ? '1 day' : `${loggedCount} days`} with meals</span>
              </div>
            </section>

            <div className="space-y-4">
              <section className="card-surface p-5 sm:p-6" aria-label="Logging consistency">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="title-md text-ink">Logging rhythm</h2>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {loggedCount} of {periodDays} days logged ({consistency}%)
                    </p>
                  </div>
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                    <CalendarCheck className="size-4" aria-hidden />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-7 gap-1.5" role="group" aria-label={`Days logged over the last ${logLabel}`}>
                  {chartData.map((d) => {
                    const logged = d.meals > 0;
                    const strong = d.meals >= 3;
                    return (
                      <div
                        key={d.key}
                        title={`${d.fullLabel}: ${d.meals === 0 ? 'no meals logged' : `${d.meals} ${d.meals === 1 ? 'meal' : 'meals'} logged`}`}
                        aria-label={`${d.fullLabel}: ${d.meals === 0 ? 'no meals logged' : `${d.meals} logged`}`}
                        className={cn(
                          'flex aspect-square items-center justify-center rounded-xl text-[10.5px] font-semibold transition-colors',
                          !logged && 'bg-surface-2/70 text-faint',
                          logged && !strong && 'text-ink',
                          logged && strong && 'bg-primary text-primary-fg',
                          d.key === today && 'ring-2 ring-[#3e7e5b] ring-offset-2 ring-offset-[var(--surface)]',
                        )}
                        style={logged && !strong ? { backgroundColor: 'color-mix(in srgb, var(--primary) 42%, var(--surface))' } : undefined}
                      >
                        {parseDateKey(d.key).getDate()}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[4px] bg-surface-2 ring-1 ring-line" aria-hidden />
                    No meals
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[4px]" style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 42%, var(--surface))' }} aria-hidden />
                    1–2 meals
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[4px] bg-primary" aria-hidden />
                    3+ meals
                  </span>
                </div>
                <p className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed text-muted">
                  Consistency matters more than perfection. A single logged meal still counts as a logged day.
                </p>
              </section>

              {patterns.length > 0 && (
                <section className="rounded-[28px] bg-primary-soft p-5 sm:p-6" aria-label="Patterns in your diary">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-full bg-pear text-[#173f2a]">
                      <Sparkles className="size-4" aria-hidden />
                    </span>
                    <h2 className="font-display text-[1.1rem] font-bold tracking-[-0.025em] text-ink">What stands out</h2>
                  </div>
                  <ul className="mt-4 space-y-3.5">
                    {patterns.map((p) => (
                      <li key={p.title} className="flex items-start gap-3 rounded-2xl bg-surface/70 p-3">
                        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl', p.tint)}>
                          <p.icon className="size-4" aria-hidden />
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-ink">{p.title}</p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{p.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>

          {/* Nutrient trends + most logged */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <section className="card-surface min-w-0 p-5 sm:p-6" aria-label="Nutrient trends">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div>
                  <h2 className="title-md text-ink">{activeTrend.label} over time</h2>
                  <p className="mt-0.5 text-[13px] text-muted">Daily {activeTrend.label.toLowerCase()} across the selected range.</p>
                </div>
                <Segmented<TrendMetric>
                  ariaLabel="Choose a nutrient to chart"
                  value={trendMetric}
                  onChange={setTrendMetric}
                  size="sm"
                  options={[
                    { value: 'protein', label: 'Protein' },
                    { value: 'carbs', label: 'Carbs' },
                    { value: 'fat', label: 'Fat' },
                    { value: 'fiber', label: 'Fiber' },
                    { value: 'water', label: 'Water' },
                  ]}
                  className="self-start"
                />
              </div>
              <div
                className="mt-4 h-[250px] w-full"
                role="img"
                aria-label={`Area chart of daily ${activeTrend.label.toLowerCase()} over ${periodDays} days`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 14, right: 8, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`trendFill-${trendMetric}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={activeTrend.color} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={activeTrend.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6" />
                    <XAxis
                      dataKey="axisLabel"
                      tick={{ fill: 'var(--muted)', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      interval={periodDays <= 7 ? 0 : Math.ceil(periodDays / 7) - 1}
                    />
                    <YAxis
                      domain={[0, trendYMax]}
                      tick={{ fill: 'var(--muted)', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                      tickFormatter={(value) => String(Math.round(Number(value)))}
                    />
                    <Tooltip
                      content={<NutrientTooltip unit={activeTrend.unit} label={activeTrend.label} />}
                      cursor={{ stroke: 'var(--line)', strokeWidth: 1.5 }}
                    />
                    {activeTrend.target && activeTrend.target > 0 && (
                      <ReferenceLine y={activeTrend.target} stroke={activeTrend.color} strokeWidth={1.5} strokeDasharray="6 5" />
                    )}
                    <Area
                      type="monotone"
                      dataKey="trendValue"
                      name={activeTrend.label}
                      stroke={activeTrend.color}
                      strokeWidth={2.5}
                      fill={`url(#trendFill-${trendMetric})`}
                      dot={periodDays <= 7 ? { r: 3.2, fill: activeTrend.color, stroke: 'var(--surface)', strokeWidth: 2 } : false}
                      activeDot={{ r: 5, fill: activeTrend.color, stroke: 'var(--surface)', strokeWidth: 2.5 }}
                      animationDuration={500}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs text-muted">
                <span>
                  Average of{' '}
                  <span className="tnum font-semibold text-ink">
                    {round(trendAverage)} {activeTrend.unit}
                  </span>{' '}
                  on logged days
                </span>
                {activeTrend.target && activeTrend.target > 0 ? (
                  <span>
                    Goal {round(activeTrend.target)} {activeTrend.unit} / day
                  </span>
                ) : (
                  <span>No goal set for this nutrient</span>
                )}
              </div>
            </section>

            <div className="space-y-5">
              <section className="card-surface p-5 sm:p-6" aria-label="Most logged foods">
                <h2 className="title-md text-ink">Most logged foods</h2>
                <p className="mt-0.5 text-[13px] text-muted">What showed up most often in your diary in this range.</p>
                {topFoods.length > 0 ? (
                  <ol className="mt-4 space-y-2.5">
                    {topFoods.map((food, index) => (
                      <li key={food.name} className="flex items-center gap-3 rounded-2xl bg-surface-2/60 px-3.5 py-2.5">
                        <span className="tnum flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-muted">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{food.name}</span>
                        <span className="tnum shrink-0 text-[11.5px] text-muted">
                          {food.count}× · {formatKcal(food.calories / Math.max(1, food.count))} kcal
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                    No foods logged in this range.
                  </p>
                )}
              </section>

              <section className="card-surface p-5 sm:p-6" aria-label="Meals by time of day">
                <h2 className="title-md text-ink">When you log meals</h2>
                <p className="mt-0.5 text-[13px] text-muted">How your logged meals split across the day.</p>
                <ul className="mt-4 space-y-3">
                  {mealSlots.map((slot) => (
                    <li key={slot.type}>
                      <div className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="font-medium text-ink">{slot.label}</span>
                        <span className="tnum text-muted">
                          <span className="font-semibold text-ink">{slot.count}</span> {slot.count === 1 ? 'meal' : 'meals'}
                        </span>
                      </div>
                      <ProgressBar
                        value={slot.count}
                        max={maxSlotCount}
                        color="#3e7e5b"
                        className="mt-1.5"
                        label={`${slot.label} meals logged`}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          {/* Macro + nutrient averages */}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <section className="card-surface p-5 sm:p-6" aria-label="Macro balance">
              <h2 className="title-md text-ink">Macro balance</h2>
              <p className="mt-0.5 text-[13px] text-muted">Where your energy came from, averaged over logged days.</p>

              {macroSplit.slices.length > 0 ? (
                <>
                  <div className="relative mx-auto mt-4 h-[212px] w-full max-w-[236px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={macroSplit.slices}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={66}
                          outerRadius={92}
                          paddingAngle={3}
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                          animationDuration={650}
                        >
                          {macroSplit.slices.map((slice) => (
                            <Cell key={slice.key} fill={slice.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<MacroTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
                      <span className="text-[10.5px] font-medium text-muted">Avg per day</span>
                      <span className="tnum font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.04em] text-ink">
                        {formatKcal(averages.calories)}
                      </span>
                      <span className="text-[10.5px] font-medium text-muted">kcal</span>
                    </div>
                  </div>

                  <dl className="mt-4 space-y-2.5">
                    {[
                      { key: 'protein', label: 'Protein', grams: averages.protein, color: MACRO_COLORS.protein },
                      { key: 'carbs', label: 'Carbohydrates', grams: averages.carbs, color: MACRO_COLORS.carbs },
                      { key: 'fat', label: 'Fat', grams: averages.fat, color: MACRO_COLORS.fat },
                    ].map((m) => {
                      const slice = macroSplit.slices.find((s) => s.key === m.key);
                      return (
                        <div key={m.key} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2/60 px-3.5 py-2.5">
                          <dt className="flex items-center gap-2 text-[13px] font-medium text-ink">
                            <span className="size-2.5 rounded-full" style={{ backgroundColor: m.color }} aria-hidden />
                            {m.label}
                          </dt>
                          <dd className="tnum flex items-baseline gap-2 text-[13px]">
                            <span className="font-semibold text-ink">{round(m.grams)} g</span>
                            <span className="w-9 text-right text-xs text-muted">{slice ? `${slice.share}%` : '0%'}</span>
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                  <p className="mt-3.5 text-[11.5px] leading-relaxed text-muted">
                    Percentages show each macro’s share of your energy. There is no single “right” split — balance and
                    consistency matter more.
                  </p>
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-line px-4 py-9 text-center text-sm text-muted">
                  Macro totals will appear here once your meals include protein, carbs, and fat.
                </div>
              )}
            </section>

            <section className="card-surface p-5 sm:p-6" aria-label="Daily nutrient averages">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="title-md text-ink">Daily averages</h2>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Averaged across {loggedCount === 1 ? '1 logged day' : `${loggedCount} logged days`}, compared with your
                    goals.
                  </p>
                </div>
              </div>

              <ul className="mt-5 space-y-4">
                {nutrientRows.map((row) => {
                  const hasTarget = Boolean(row.target && row.target > 0);
                  const percent = hasTarget ? pct(row.value, row.target ?? 0) : 0;
                  const displayValue = row.unit === 'mg' ? Math.round(row.value).toLocaleString('en-US') : round(row.value);
                  return (
                    <li key={row.key} className="border-b border-line pb-4 last:border-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
                          {row.label}
                        </span>
                        <span className="tnum text-[13px] text-muted">
                          <span className="font-semibold text-ink">
                            {displayValue} {row.unit}
                          </span>
                          {hasTarget ? ` / ${round(row.target ?? 0)} ${row.unit}` : ' average'}
                        </span>
                      </div>
                      {hasTarget ? (
                        <div className="mt-2 flex items-center gap-3">
                          <ProgressBar value={percent} max={100} color={row.color} className="flex-1" label={`${row.label} average vs target`} />
                          <span className="tnum w-9 text-right text-[11px] font-semibold text-muted">{percent}%</span>
                        </div>
                      ) : (
                        <p className="mt-1 text-[11.5px] text-muted">
                          {row.key === 'sodium'
                            ? 'No target set. Sodium is shown for awareness only.'
                            : 'No target set. Sugar here includes both natural and added sugars.'}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 rounded-2xl bg-surface-2/60 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
                Averages cover days with at least one logged meal. Days without logging are left out so one busy day does
                not distort the picture.
              </p>
            </section>
          </div>
        </>
      )}

      <AddFoodDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={() => {
          setAddOpen(false);
          showToast('Meal added. Your insights are up to date.', 'success');
        }}
      />
    </div>
  );
}

function KpiCard({
  icon: Icon,
  tint,
  label,
  value,
  unit,
  caption,
}: {
  icon: typeof Flame;
  tint: string;
  label: string;
  value: string;
  unit?: string;
  caption: string;
}) {
  return (
    <div className="card-surface flex flex-col p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl', tint)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <p className="text-[11.5px] font-medium leading-tight text-muted">{label}</p>
      </div>
      <p className="tnum font-display mt-3.5 text-[1.9rem] font-extrabold leading-none tracking-[-0.045em] text-ink sm:text-[2.15rem]">
        {value}
        {unit && <span className="ml-1 font-sans text-[12px] font-medium tracking-normal text-muted">{unit}</span>}
      </p>
      <p className="mt-2 text-[11.5px] leading-snug text-muted">{caption}</p>
    </div>
  );
}

function TrendTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<TooltipEntry> }) {
  if (!active || !payload || payload.length === 0) return null;
  const day = payload[0]?.payload;
  if (!day) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-float">
      <p className="text-xs font-semibold text-ink">{day.fullLabel}</p>
      <p className="tnum mt-1.5 font-display text-[1.35rem] font-bold leading-none tracking-[-0.03em] text-ink">
        {formatKcal(day.calories)} <span className="font-sans text-[11px] font-medium tracking-normal text-muted">kcal</span>
      </p>
      <p className="mt-1.5 text-[11.5px] text-muted">
        {day.meals === 0 ? 'No meals logged' : `${day.meals} ${day.meals === 1 ? 'meal' : 'meals'} logged`}
      </p>
      {day.meals > 0 && (
        <p className="tnum mt-0.5 text-[11.5px] text-muted">
          P {round(day.protein)} g · C {round(day.carbs)} g · F {round(day.fat)} g
        </p>
      )}
    </div>
  );
}

function MacroTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: string; value?: number | string; payload?: { share?: number; grams?: number; color?: string } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-float">
      <p className="text-xs font-semibold text-ink">{payload[0]?.name}</p>
      <p className="tnum mt-1 text-[11.5px] text-muted">
        {payload[0]?.payload?.share ?? 0}% of energy · {round(payload[0]?.payload?.grams ?? 0)} g avg/day
      </p>
    </div>
  );
}

function NutrientTooltip({
  active,
  payload,
  unit,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TrendDay & { trendValue: number } }>;
  unit: string;
  label: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const day = payload[0]?.payload;
  if (!day) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-float">
      <p className="text-xs font-semibold text-ink">{day.fullLabel}</p>
      <p className="tnum mt-1.5 font-display text-[1.35rem] font-bold leading-none tracking-[-0.03em] text-ink">
        {round(day.trendValue)} <span className="font-sans text-[11px] font-medium tracking-normal text-muted">{unit}</span>
      </p>
      <p className="mt-1.5 text-[11.5px] text-muted">
        {label} · {day.meals === 0 ? 'No meals logged' : `${day.meals} ${day.meals === 1 ? 'meal' : 'meals'} logged`}
      </p>
    </div>
  );
}
