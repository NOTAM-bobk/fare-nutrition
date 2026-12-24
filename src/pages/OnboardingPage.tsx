import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Armchair,
  Bike,
  CalendarCheck,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Leaf,
  Salad,
  Scale,
  Sparkles,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ActivityLevel, BiologicalSex, PrimaryGoal, Profile, Units } from '@/types';
import { useApp } from '@/context/AppContext';
import { computeTargets } from '@/lib/nutrition';
import {
  IN_TO_CM,
  LB_TO_KG,
  cn,
  firstName,
  formatWater,
  formatWeight,
  formatHeight,
  safeError,
} from '@/lib/utils';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';

const STEPS = ['About you', 'Activity', 'Your goal', 'Food style', 'Allergies', 'Dashboard'];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; description: string; icon: LucideIcon }[] = [
  { value: 'sedentary', label: 'Sedentary', description: 'Mostly sitting — desk work, little planned exercise.', icon: Armchair },
  { value: 'lightly_active', label: 'Lightly active', description: 'Light exercise or walking 1–3 days a week.', icon: Footprints },
  { value: 'moderately_active', label: 'Moderately active', description: 'Moderate exercise 3–5 days a week.', icon: Bike },
  { value: 'very_active', label: 'Very active', description: 'Hard exercise 6–7 days a week.', icon: Dumbbell },
  { value: 'extremely_active', label: 'Extremely active', description: 'Physical job or twice-daily training.', icon: Flame },
];

const GOAL_OPTIONS: { value: PrimaryGoal; label: string; description: string; icon: LucideIcon }[] = [
  { value: 'healthy_eating', label: 'General healthy eating', description: 'Feel good with balanced meals and steady energy.', icon: Salad },
  { value: 'maintain_weight', label: 'Maintain my weight', description: 'Stay where you are and eat with consistency.', icon: Scale },
  { value: 'consistency', label: 'Build consistency', description: 'Create a calm, reliable food logging habit.', icon: CalendarCheck },
  { value: 'athletic_performance', label: 'Support performance', description: 'Fuel training and everyday movement.', icon: Trophy },
  { value: 'build_muscle', label: 'Build muscle', description: 'Pair protein-rich meals with strength work.', icon: Dumbbell },
  { value: 'energy_recovery', label: 'Energy & recovery', description: 'Support recovery with regular, satisfying meals.', icon: Zap },
];

const DIET_OPTIONS: { value: string; label: string; description: string }[] = [
  { value: 'no_restrictions', label: 'No restrictions', description: 'I eat everything' },
  { value: 'vegetarian', label: 'Vegetarian', description: 'No meat or fish' },
  { value: 'vegan', label: 'Vegan', description: 'No animal products' },
  { value: 'pescatarian', label: 'Pescatarian', description: 'Fish and seafood, no meat' },
  { value: 'gluten_free', label: 'Gluten-free', description: 'Avoid gluten' },
  { value: 'dairy_free', label: 'Dairy-free', description: 'Avoid dairy' },
  { value: 'other', label: 'Something else', description: 'Tell us below' },
];

const ALLERGY_OPTIONS: { value: string; label: string }[] = [
  { value: 'peanuts', label: 'Peanuts' },
  { value: 'tree_nuts', label: 'Tree nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'soy', label: 'Soy' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'wheat', label: 'Wheat' },
  { value: 'fish', label: 'Fish' },
  { value: 'sesame', label: 'Sesame' },
  { value: 'other', label: 'Other' },
];

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  lightly_active: 'Lightly active',
  moderately_active: 'Moderately active',
  very_active: 'Very active',
  extremely_active: 'Extremely active',
};

const GOAL_LABELS: Record<PrimaryGoal, string> = {
  healthy_eating: 'General healthy eating',
  maintain_weight: 'Maintaining weight',
  consistency: 'Building consistency',
  athletic_performance: 'Supporting performance',
  build_muscle: 'Building muscle',
  energy_recovery: 'Energy and recovery',
};

const SEX_OPTIONS: { value: BiologicalSex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Another' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export function OnboardingPage() {
  const { profile, completeOnboarding, showToast } = useApp();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const initialUnits: Units = profile?.units ?? 'imperial';
  const initialHeightCm = profile?.height_cm ?? null;
  const initialWeightKg = profile?.weight_kg ?? null;
  let initFt = '';
  let initIn = '';
  if (initialHeightCm) {
    const totalIn = initialHeightCm / IN_TO_CM;
    const ft = Math.floor(totalIn / 12);
    let inches = Math.round(totalIn - ft * 12);
    initFt = String(inches >= 12 ? ft + 1 : ft);
    initIn = String(inches >= 12 ? 0 : inches);
  }

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? '');
  const [age, setAge] = useState(profile?.age ? String(profile.age) : '');
  const [units, setUnits] = useState<Units>(initialUnits);
  const [heightFt, setHeightFt] = useState(initFt);
  const [heightIn, setHeightIn] = useState(initIn);
  const [heightCm, setHeightCm] = useState(initialHeightCm ? String(Math.round(initialHeightCm)) : '');
  const [weightLb, setWeightLb] = useState(initialWeightKg ? String(Math.round(initialWeightKg / LB_TO_KG)) : '');
  const [weightKg, setWeightKg] = useState(initialWeightKg ? String(Math.round(initialWeightKg * 10) / 10) : '');
  const [sex, setSex] = useState<BiologicalSex | ''>(profile?.biological_sex ?? '');
  const [activity, setActivity] = useState<ActivityLevel>(profile?.activity_level ?? 'lightly_active');
  const [goal, setGoal] = useState<PrimaryGoal>(profile?.primary_goal ?? 'healthy_eating');
  const [diet, setDiet] = useState<string[]>(
    profile?.dietary_preferences?.length ? profile.dietary_preferences : ['no_restrictions'],
  );
  const [allergies, setAllergies] = useState<string[]>(profile?.allergies ?? []);
  const [otherDietary, setOtherDietary] = useState(profile?.other_dietary ?? '');
  const [otherAllergies, setOtherAllergies] = useState(profile?.other_allergies ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ageNum = Number(age);
  const isMinor = Number.isFinite(ageNum) && ageNum >= 13 && ageNum < 18;

  const heightCmValue = (() => {
    if (units === 'metric') {
      const cm = Number(heightCm);
      return Number.isFinite(cm) && cm > 0 ? cm : null;
    }
    const ft = Number(heightFt);
    const inches = Number(heightIn || 0);
    if (!Number.isFinite(ft) || !Number.isFinite(inches) || (heightFt === '' && heightIn === '')) return null;
    if (ft <= 0 && inches <= 0) return null;
    return Math.round((ft * 12 + inches) * IN_TO_CM * 10) / 10;
  })();

  const weightKgValue = (() => {
    const raw = units === 'metric' ? weightKg : weightLb;
    if (raw.trim() === '') return null;
    const num = Number(raw);
    if (!Number.isFinite(num)) return null;
    return units === 'metric' ? num : Math.round(num * LB_TO_KG * 100) / 100;
  })();

  const draftProfile: Partial<Profile> = {
    name: name.trim(),
    age: Number.isFinite(ageNum) ? ageNum : null,
    height_cm: heightCmValue,
    weight_kg: weightKgValue,
    biological_sex: sex || null,
    activity_level: activity,
    primary_goal: goal,
    units,
  };
  const targets = computeTargets(draftProfile);

  const changeUnits = (next: Units) => {
    if (next === units) return;
    if (next === 'metric') {
      if (heightCmValue) setHeightCm(String(Math.round(heightCmValue)));
      if (weightKgValue) setWeightKg(String(Math.round(weightKgValue * 10) / 10));
    } else {
      if (heightCmValue) {
        const totalIn = heightCmValue / IN_TO_CM;
        let ft = Math.floor(totalIn / 12);
        let inches = Math.round(totalIn - ft * 12);
        if (inches >= 12) {
          ft += 1;
          inches = 0;
        }
        setHeightFt(String(ft));
        setHeightIn(String(inches));
      }
      if (weightKgValue) setWeightLb(String(Math.round(weightKgValue / LB_TO_KG)));
    }
    setUnits(next);
  };

  const toggleDiet = (value: string) => {
    setError(null);
    if (value === 'no_restrictions') {
      setDiet(['no_restrictions']);
      setOtherDietary('');
      return;
    }
    setDiet((prev) => {
      const withoutNone = prev.filter((p) => p !== 'no_restrictions');
      const next = withoutNone.includes(value) ? withoutNone.filter((p) => p !== value) : [...withoutNone, value];
      if (value === 'other' && withoutNone.includes('other')) setOtherDietary('');
      return next.length > 0 ? next : ['no_restrictions'];
    });
  };

  const toggleAllergy = (value: string) => {
    setAllergies((prev) => (prev.includes(value) ? prev.filter((p) => p !== value) : [...prev, value]));
  };

  const validateStep = (): string | null => {
    if (step === 0) {
      if (!name.trim()) return 'Tell us what to call you.';
      if (!age || !Number.isFinite(ageNum) || !Number.isInteger(ageNum) || ageNum < 13 || ageNum > 100) {
        return 'Enter an age between 13 and 100.';
      }
      if (!heightCmValue) return 'Add your height so we can shape your targets.';
      if (heightCmValue < 100 || heightCmValue > 250) return 'Enter a height between 100 cm and 250 cm (about 3′3″ to 8′2″).';
      if (weightKgValue != null && (weightKgValue < 25 || weightKgValue > 400)) {
        return units === 'metric' ? 'Enter a weight between 25 and 400 kg, or leave it blank.' : 'Enter a weight between 55 and 880 lb, or leave it blank.';
      }
      return null;
    }
    if (step === 1 && !activity) return 'Choose the activity level that fits a typical week.';
    if (step === 2 && !goal) return 'Choose the goal that matters most right now.';
    if (step === 3 && diet.length === 0) return 'Pick at least one option.';
    return null;
  };

  const next = () => {
    const problem = validateStep();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const back = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const finish = async () => {
    const problem = validateStep();
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const profilePatch: Partial<Profile> = {
        name: name.trim().slice(0, 80),
        age: ageNum,
        height_cm: heightCmValue,
        weight_kg: weightKgValue,
        biological_sex: sex || null,
        activity_level: activity,
        primary_goal: goal,
        dietary_preferences: diet,
        allergies,
        other_dietary: diet.includes('other') ? otherDietary.trim().slice(0, 200) : '',
        other_allergies: allergies.includes('other') ? otherAllergies.trim().slice(0, 200) : '',
        units,
        timezone: profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
        onboarding_completed: true,
      };
      await completeOnboarding({ profile: profilePatch, goals: targets });
      showToast(`Welcome to Fare, ${firstName(name)}!`);
      navigate('/app', { replace: true });
    } catch (e) {
      setError(safeError(e, 'We could not save your profile. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const displayName = firstName(name) === 'there' ? 'friend' : firstName(name);
  const waterTarget = formatWater(targets.water_target_ml, units);
  const dietSummary = diet.includes('no_restrictions')
    ? 'No restrictions'
    : diet
        .filter((d) => d !== 'other')
        .map((d) => DIET_OPTIONS.find((o) => o.value === d)?.label ?? d)
        .concat(diet.includes('other') && otherDietary.trim() ? [otherDietary.trim()] : diet.includes('other') ? ['Other'] : [])
        .join(', ');
  const allergySummary = allergies.length
    ? allergies
        .filter((a) => a !== 'other')
        .map((a) => ALLERGY_OPTIONS.find((o) => o.value === a)?.label ?? a)
        .concat(allergies.includes('other') && otherAllergies.trim() ? [otherAllergies.trim()] : allergies.includes('other') ? ['Other'] : [])
        .join(', ')
    : 'None listed';

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[360px_1fr]">
      {/* Progress rail */}
      <aside className="auth-panel relative sticky top-0 hidden h-dvh flex-col overflow-hidden p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 paper-grain opacity-30" aria-hidden />
        <div className="relative">
          <Brand tone="on-dark" showTagline markClassName="size-9" />
        </div>

        <div className="relative my-auto py-8">
          <p className="max-w-[20ch] font-display text-[2rem] font-bold leading-[1.05] tracking-[-0.04em]">
            Let’s make Fare feel like yours.
          </p>
          <ol className="mt-9 space-y-1.5">
            {STEPS.map((label, index) => {
              const active = index === step;
              const complete = index < step;
              return (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => {
                      if (index < step) {
                        setError(null);
                        setStep(index);
                      }
                    }}
                    disabled={index > step}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition',
                      active ? 'bg-white/[0.1] font-semibold text-white' : complete ? 'text-white/70 hover:bg-white/[0.05]' : 'text-white/35',
                    )}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold',
                        active
                          ? 'border-pear bg-pear text-[#173f2a]'
                          : complete
                            ? 'border-pear/40 bg-pear/10 text-pear'
                            : 'border-white/15 text-white/40',
                      )}
                    >
                      {complete ? <Check className="size-3.5" aria-hidden /> : index + 1}
                    </span>
                    {label}
                    {active && <span className="ml-auto size-1.5 rounded-full bg-pear" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/10">
          <img src="/images/chicken-bowl.jpg" alt="" className="h-36 w-full object-cover opacity-80" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c2116] via-[#0c2116]/30 to-transparent" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="text-[13px] font-semibold text-white">Built around your real life.</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-white/60">No pressure, no perfect days. Just clearer choices.</p>
          </div>
        </div>
      </aside>

      {/* Form column */}
      <section className="flex min-h-dvh flex-col px-5 py-5 sm:px-8 lg:px-12 lg:py-8 xl:px-20">
        <div className="flex items-center justify-between lg:hidden">
          <Brand markClassName="size-8" />
          <span className="text-xs font-semibold text-muted">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-2 lg:hidden" aria-hidden>
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <div className="mx-auto flex w-full max-w-[660px] flex-1 flex-col">
          <div className="flex-1 py-6 lg:py-10">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reduceMotion ? false : { opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -14 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {step === 0 && (
                  <StepShell
                    eyebrow="Step 1 of 6"
                    title="First, the basics."
                    subtitle="This helps Fare shape gentle starting targets. Only your name, age, and height are required."
                  >
                    <div className="space-y-5">
                      <Field label="What should we call you?" htmlFor="ob-name" required>
                        <Input
                          id="ob-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          autoComplete="given-name"
                          placeholder="Your first name or nickname"
                          maxLength={80}
                          invalid={Boolean(error && !name.trim())}
                        />
                      </Field>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Age" htmlFor="ob-age" hint="years" required>
                          <Input
                            id="ob-age"
                            type="number"
                            inputMode="numeric"
                            min={13}
                            max={100}
                            value={age}
                            onChange={(e) => setAge(e.target.value)}
                            placeholder="e.g. 29"
                          />
                        </Field>
                        <div>
                          <p className="mb-1.5 text-[13px] font-semibold text-ink">Units</p>
                          <Segmented<Units>
                            ariaLabel="Measurement units"
                            className="flex w-full"
                            value={units}
                            onChange={changeUnits}
                            options={[
                              { value: 'imperial', label: 'lb · ft' },
                              { value: 'metric', label: 'kg · cm' },
                            ]}
                          />
                        </div>
                      </div>

                      {isMinor && (
                        <div className="flex items-start gap-3 rounded-2xl border border-line bg-primary-soft px-4 py-3.5">
                          <Leaf className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                          <p className="text-[13px] leading-relaxed text-ink">
                            Because you’re under 18, Fare focuses on balanced meals, fiber, and hydration — and leaves
                            calorie targets off by default. You can adjust that later in Goals.
                          </p>
                        </div>
                      )}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="mb-1.5 text-[13px] font-semibold text-ink">
                            Height <span className="text-[var(--danger)]">*</span>
                          </p>
                          {units === 'imperial' ? (
                            <div className="grid grid-cols-2 gap-2.5">
                              <div className="relative">
                                <Input
                                  id="ob-height-ft"
                                  type="number"
                                  inputMode="numeric"
                                  min={3}
                                  max={8}
                                  value={heightFt}
                                  onChange={(e) => setHeightFt(e.target.value)}
                                  placeholder="5"
                                  className="pr-8"
                                  aria-label="Height in feet"
                                />
                                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">ft</span>
                              </div>
                              <div className="relative">
                                <Input
                                  id="ob-height-in"
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={11}
                                  value={heightIn}
                                  onChange={(e) => setHeightIn(e.target.value)}
                                  placeholder="6"
                                  className="pr-8"
                                  aria-label="Height in inches"
                                />
                                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">in</span>
                              </div>
                            </div>
                          ) : (
                            <div className="relative">
                              <Input
                                id="ob-height-cm"
                                type="number"
                                inputMode="decimal"
                                value={heightCm}
                                onChange={(e) => setHeightCm(e.target.value)}
                                placeholder="166"
                                className="pr-10"
                                aria-label="Height in centimeters"
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">cm</span>
                            </div>
                          )}
                        </div>
                        <Field label="Current weight" htmlFor="ob-weight" hint="optional">
                          <div className="relative">
                            <Input
                              id="ob-weight"
                              type="number"
                              inputMode="decimal"
                              value={units === 'metric' ? weightKg : weightLb}
                              onChange={(e) => (units === 'metric' ? setWeightKg(e.target.value) : setWeightLb(e.target.value))}
                              placeholder={units === 'metric' ? '64' : '141'}
                              className="pr-10"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
                              {units === 'metric' ? 'kg' : 'lb'}
                            </span>
                          </div>
                        </Field>
                      </div>

                      <div>
                        <p className="mb-1.5 flex items-baseline gap-2 text-[13px] font-semibold text-ink">
                          Biological sex <span className="text-xs font-normal text-muted">optional · used only for energy estimates</span>
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {SEX_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setSex((prev) => (prev === opt.value ? '' : opt.value))}
                              aria-pressed={sex === opt.value}
                              className={cn(
                                'rounded-full border px-3.5 py-2 text-[13px] font-semibold transition',
                                sex === opt.value
                                  ? 'border-primary bg-primary text-primary-fg'
                                  : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
                              )}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </StepShell>
                )}

                {step === 1 && (
                  <StepShell
                    eyebrow="Step 2 of 6"
                    title="How active is a typical week?"
                    subtitle="Movement at work and in daily life counts too. Pick the closest match — you can change it any time."
                  >
                    <div className="space-y-2.5" role="radiogroup" aria-label="Activity level">
                      {ACTIVITY_OPTIONS.map((opt) => {
                        const active = activity === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setActivity(opt.value)}
                            className={cn(
                              'flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-200',
                              active
                                ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--primary)]'
                                : 'border-line bg-surface hover:border-[#3e7e5b]/40 hover:bg-surface-2/60',
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-11 shrink-0 items-center justify-center rounded-2xl transition',
                                active ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-leaf',
                              )}
                            >
                              <opt.icon className="size-5" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-semibold text-ink">{opt.label}</span>
                              <span className="mt-0.5 block text-[13px] text-muted">{opt.description}</span>
                            </span>
                            <span
                              className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition',
                                active ? 'border-primary bg-primary text-primary-fg' : 'border-line',
                              )}
                              aria-hidden
                            >
                              {active && <Check className="size-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </StepShell>
                )}

                {step === 2 && (
                  <StepShell
                    eyebrow="Step 3 of 6"
                    title="What matters most right now?"
                    subtitle="Your goal shapes your starting targets and the meal ideas Fare suggests. There is no wrong answer."
                  >
                    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Primary nutrition goal">
                      {GOAL_OPTIONS.map((opt) => {
                        const active = goal === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setGoal(opt.value)}
                            className={cn(
                              'relative flex h-full flex-col items-start rounded-2xl border p-4 text-left transition-all duration-200',
                              active
                                ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--primary)]'
                                : 'border-line bg-surface hover:border-[#3e7e5b]/40 hover:bg-surface-2/60',
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-10 items-center justify-center rounded-2xl transition',
                                active ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-leaf',
                              )}
                            >
                              <opt.icon className="size-[18px]" aria-hidden />
                            </span>
                            <span className="mt-3 text-[14.5px] font-semibold text-ink">{opt.label}</span>
                            <span className="mt-1 text-[12.5px] leading-snug text-muted">{opt.description}</span>
                            {active && (
                              <span className="absolute right-3.5 top-3.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-fg" aria-hidden>
                                <Check className="size-3" strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
                      <Leaf className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                      <p className="text-[13px] leading-relaxed text-muted">
                        Fare never sets weight-loss calorie deficits. Targets are gentle starting points — you can adjust
                        or turn off any nutrient goal later.
                      </p>
                    </div>
                  </StepShell>
                )}

                {step === 3 && (
                  <StepShell
                    eyebrow="Step 4 of 6"
                    title="How do you like to eat?"
                    subtitle="Pick anything that applies. Fare filters meal ideas and keeps these preferences in mind in the coach."
                  >
                    <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Dietary preferences">
                      {DIET_OPTIONS.map((opt) => {
                        const active = diet.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleDiet(opt.value)}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-200',
                              active
                                ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--primary)]'
                                : 'border-line bg-surface hover:border-[#3e7e5b]/40 hover:bg-surface-2/60',
                            )}
                          >
                            <span>
                              <span className="block text-[14px] font-semibold text-ink">{opt.label}</span>
                              <span className="mt-0.5 block text-xs text-muted">{opt.description}</span>
                            </span>
                            <span
                              className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition',
                                active ? 'border-primary bg-primary text-primary-fg' : 'border-line',
                              )}
                              aria-hidden
                            >
                              {active && <Check className="size-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {diet.includes('other') && (
                      <Field label="Tell us about your preference" htmlFor="ob-other-diet" hint="optional" className="mt-4">
                        <Input
                          id="ob-other-diet"
                          value={otherDietary}
                          onChange={(e) => setOtherDietary(e.target.value)}
                          placeholder="e.g. low FODMAP, halal, kosher"
                          maxLength={200}
                        />
                      </Field>
                    )}
                  </StepShell>
                )}

                {step === 4 && (
                  <StepShell
                    eyebrow="Step 5 of 6"
                    title="Anything to avoid?"
                    subtitle="Select every food you’re allergic to — or skip if none apply. Fare flags these foods and filters meal ideas."
                  >
                    <div className="flex flex-wrap gap-2.5" role="group" aria-label="Allergies">
                      {ALLERGY_OPTIONS.map((opt) => {
                        const active = allergies.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleAllergy(opt.value)}
                            className={cn(
                              'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-all duration-200',
                              active
                                ? 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                                : 'border-line bg-surface text-muted hover:border-[var(--danger)]/30 hover:text-ink',
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-4 items-center justify-center rounded-full border transition',
                                active ? 'border-[var(--danger)] bg-[var(--danger)] text-white' : 'border-line',
                              )}
                              aria-hidden
                            >
                              {active && <Check className="size-2.5" strokeWidth={3.5} />}
                            </span>
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    {allergies.includes('other') && (
                      <Field label="Other allergies" htmlFor="ob-other-allergy" hint="optional" className="mt-4">
                        <Input
                          id="ob-other-allergy"
                          value={otherAllergies}
                          onChange={(e) => setOtherAllergies(e.target.value)}
                          placeholder="e.g. sesame, mustard, sulfites"
                          maxLength={200}
                        />
                      </Field>
                    )}
                    <div className="mt-6 rounded-2xl border border-line bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-muted">
                      {allergies.length === 0
                        ? 'No allergies selected. You can add them any time in Settings.'
                        : 'Fare uses this list to flag foods and suggest safer meal ideas. Always double-check labels and ask restaurants about cross-contact.'}
                    </div>
                  </StepShell>
                )}

                {step === 5 && (
                  <StepShell
                    eyebrow="Step 6 of 6"
                    title={`Your dashboard is ready, ${displayName}.`}
                    subtitle="Here’s the starting point we suggest based on your details. Fine-tune or switch off any goal whenever you like."
                  >
                    <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                      <div className="hero-glow relative overflow-hidden px-5 py-6 text-white sm:px-7">
                        <div className="pointer-events-none absolute inset-0 paper-grain opacity-25" aria-hidden />
                        <div className="relative flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-medium text-white/85">
                              <Sparkles className="size-3.5 text-pear" aria-hidden />
                              Made for {displayName}
                            </p>
                            <p className="font-display mt-4 text-2xl font-bold leading-tight sm:text-3xl">
                              {GOAL_LABELS[goal]}
                            </p>
                            <p className="mt-1.5 text-sm text-white/65">
                              {ACTIVITY_LABELS[activity]} · {formatHeight(heightCmValue, units)}
                              {weightKgValue ? ` · ${formatWeight(weightKgValue, units)}` : ''}
                            </p>
                          </div>
                          <div className="flex size-16 items-center justify-center rounded-2xl bg-pear text-[#173f2a]">
                            <Leaf className="size-7" aria-hidden />
                          </div>
                        </div>
                        <div className="relative mt-5 flex flex-wrap gap-2 text-[11.5px]">
                          <span className="rounded-full bg-white/[0.09] px-2.5 py-1 text-white/80">{dietSummary}</span>
                          <span className="rounded-full bg-white/[0.09] px-2.5 py-1 text-white/80">
                            Allergies: {allergySummary}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
                        <TargetTile
                          label="Calories"
                          value={targets.track_calories && targets.calorie_target ? `${Math.round(targets.calorie_target)}` : 'No target'}
                          unit={targets.track_calories && targets.calorie_target ? 'kcal / day' : 'balance first'}
                          dot="#3e7e5b"
                        />
                        <TargetTile label="Protein" value={`${Math.round(targets.protein_target)} g`} unit="per day" dot="#3e7e5b" />
                        <TargetTile label="Carbs" value={`${Math.round(targets.carbs_target)} g`} unit="per day" dot="#dfae45" />
                        <TargetTile label="Fat" value={`${Math.round(targets.fat_target)} g`} unit="per day" dot="#d9825b" />
                        <TargetTile label="Fiber" value={`${Math.round(targets.fiber_target)} g`} unit="per day" dot="#6f9c67" />
                        <TargetTile label="Water" value={waterTarget.replace('fl oz', 'oz')} unit="per day" dot="#5d9bc9" />
                      </div>
                    </div>

                    {isMinor && (
                      <p className="mt-4 rounded-2xl border border-line bg-primary-soft px-4 py-3 text-[13px] leading-relaxed text-ink">
                        Your calorie target stays off by default because you’re under 18. Fare will focus on balanced
                        macros, fiber, and hydration instead.
                      </p>
                    )}
                    <p className="mt-4 text-xs leading-relaxed text-muted">
                      These targets are general starting points from the details you shared — not a prescription. Fare does
                      not set weight-loss deficits, and you can change every goal at any time.
                    </p>
                  </StepShell>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="sticky bottom-0 -mx-5 mt-auto border-t border-line bg-canvas/95 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-2 lg:backdrop-blur-none">
            {error && (
              <div className="mb-3 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-2.5 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                {error}
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              {step > 0 ? (
                <Button variant="ghost" onClick={back} disabled={saving}>
                  <ArrowLeft className="size-4" aria-hidden />
                  Back
                </Button>
              ) : (
                <span className="text-xs font-medium text-muted">Takes about 2 minutes</span>
              )}
              {step < STEPS.length - 1 ? (
                <Button onClick={next} size="lg">
                  Continue
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : (
                <Button onClick={finish} size="lg" loading={saving}>
                  {!saving && <Sparkles className="size-4" aria-hidden />}
                  Open my dashboard
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StepShell({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle: string; children: ReactNode }) {
  return (
    <div>
      <p className="hidden text-[12px] font-semibold text-leaf lg:block">{eyebrow}</p>
      <h1 className="title-xl mt-1 text-ink lg:mt-2">{title}</h1>
      <p className="mt-2.5 max-w-[56ch] text-sm leading-relaxed text-muted sm:text-[15px]">{subtitle}</p>
      <div className="mt-7">{children}</div>
    </div>
  );
}

function TargetTile({ label, value, unit, dot }: { label: string; value: string; unit: string; dot: string }) {
  return (
    <div className="bg-surface px-4 py-4 sm:px-5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <span className="size-2 rounded-full" style={{ backgroundColor: dot }} aria-hidden />
        {label}
      </p>
      <p className="tnum font-display mt-1.5 text-[1.55rem] font-bold leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11.5px] text-muted">{unit}</p>
    </div>
  );
}
