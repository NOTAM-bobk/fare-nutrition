import type { FoodEntry, Nutrition, NutritionGoals, Profile, Units } from '@/types';
import {
  FOOD_DATABASE,
  isAllergenSafe,
  matchesDiet,
  optionNutrition,
  seedOption,
  findSeedsInText,
} from './foodDatabase';
import { macroPercentages, sumEntries } from './nutrition';
import { formatWater, round, round1 } from './utils';

export interface RecentSummary {
  days: number;
  daysLogged: number;
  mealsLogged: number;
  avgCalories: number;
  avgProtein: number;
  avgFiber: number;
  avgWaterMl: number;
}

export interface AssistantContext {
  profile: Profile | null;
  goals: NutritionGoals | null;
  todayEntries: FoodEntry[];
  yesterdayEntries: FoodEntry[];
  todayWaterMl: number;
  yesterdayWaterMl: number;
  units: Units;
  recent?: RecentSummary;
}

export interface CompactAssistantContext {
  date: string;
  units: Units;
  profile: {
    name: string;
    age: number | null;
    primary_goal: string | null;
    dietary_preferences: string[];
    allergies: string[];
    other_dietary: string;
    other_allergies: string;
  } | null;
  goals: Partial<NutritionGoals> | null;
  today: {
    totals: Nutrition;
    water_ml: number;
    meals: { name: string; meal_type: string; calories: number; protein: number; carbohydrates: number; fat: number; fiber: number }[];
  };
  yesterday: {
    totals: Nutrition;
    water_ml: number;
    meal_count: number;
  };
  week: {
    days: number;
    days_logged: number;
    meals_logged: number;
    avg_calories_on_logged_days: number;
    avg_protein_g_on_logged_days: number;
    avg_fiber_g_on_logged_days: number;
    avg_water_ml_on_logged_days: number;
  } | null;
}

export function toCompactContext(ctx: AssistantContext): CompactAssistantContext {
  const todayTotals = sumEntries(ctx.todayEntries);
  const yesterdayTotals = sumEntries(ctx.yesterdayEntries);
  return {
    date: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
    units: ctx.units,
    profile: ctx.profile
      ? {
          name: ctx.profile.name,
          age: ctx.profile.age,
          primary_goal: ctx.profile.primary_goal,
          dietary_preferences: ctx.profile.dietary_preferences,
          allergies: ctx.profile.allergies,
          other_dietary: ctx.profile.other_dietary,
          other_allergies: ctx.profile.other_allergies,
        }
      : null,
    goals: ctx.goals
      ? {
          calorie_target: ctx.goals.calorie_target,
          protein_target: ctx.goals.protein_target,
          carbs_target: ctx.goals.carbs_target,
          fat_target: ctx.goals.fat_target,
          fiber_target: ctx.goals.fiber_target,
          water_target_ml: ctx.goals.water_target_ml,
          track_calories: ctx.goals.track_calories,
          track_protein: ctx.goals.track_protein,
          track_carbs: ctx.goals.track_carbs,
          track_fat: ctx.goals.track_fat,
          track_fiber: ctx.goals.track_fiber,
          track_water: ctx.goals.track_water,
        }
      : null,
    today: {
      totals: todayTotals,
      water_ml: ctx.todayWaterMl,
      meals: ctx.todayEntries.map((e) => ({
        name: e.food_name,
        meal_type: e.meal_type,
        calories: round1(e.calories),
        protein: round1(e.protein),
        carbohydrates: round1(e.carbohydrates),
        fat: round1(e.fat),
        fiber: round1(e.fiber),
      })),
    },
    yesterday: {
      totals: yesterdayTotals,
      water_ml: ctx.yesterdayWaterMl,
      meal_count: ctx.yesterdayEntries.length,
    },
    week: ctx.recent
      ? {
          days: ctx.recent.days,
          days_logged: ctx.recent.daysLogged,
          meals_logged: ctx.recent.mealsLogged,
          avg_calories_on_logged_days: Math.round(ctx.recent.avgCalories),
          avg_protein_g_on_logged_days: Math.round(ctx.recent.avgProtein),
          avg_fiber_g_on_logged_days: Math.round(ctx.recent.avgFiber),
          avg_water_ml_on_logged_days: Math.round(ctx.recent.avgWaterMl),
        }
      : null,
  };
}

function g(value: number) {
  return `${round(value)} g`;
}

function foodIdeas(ctx: AssistantContext, count = 3): string[] {
  const prefs = ctx.profile?.dietary_preferences ?? [];
  const allergies = ctx.profile?.allergies ?? [];
  const candidates = FOOD_DATABASE.filter((seed) => seed.category === 'Meals')
    .filter((seed) => matchesDiet(seed, prefs) && isAllergenSafe(seed, allergies))
    .map((seed) => ({ seed, perServing: optionNutrition(seedOption(seed), seed.serving_grams) }))
    .sort((a, b) => b.perServing.protein - a.perServing.protein);
  const picked = candidates.slice(0, count);
  if (picked.length < count) {
    const extra = FOOD_DATABASE.filter(
      (seed) => ['Drinks', 'Treats', 'Fruit'].includes(seed.category) && matchesDiet(seed, prefs) && isAllergenSafe(seed, allergies),
    ).slice(0, count - picked.length);
    for (const seed of extra) {
      picked.push({ seed, perServing: optionNutrition(seedOption(seed), seed.serving_grams) });
    }
  }
  return picked.map(
    ({ seed, perServing }) =>
      `• ${seed.name} — ${Math.round(perServing.calories)} kcal, ${g(perServing.protein)} protein, ${g(perServing.fiber)} fiber (${seed.serving_label})`,
  );
}

function proteinFoods(ctx: AssistantContext): string {
  const prefs = ctx.profile?.dietary_preferences ?? [];
  const allergies = ctx.profile?.allergies ?? [];
  const candidates = FOOD_DATABASE.filter(
    (seed) => ['Protein', 'Dairy', 'Fats & seeds'].includes(seed.category) && matchesDiet(seed, prefs) && isAllergenSafe(seed, allergies),
  )
    .map((seed) => ({ seed, protein: (seed.per100.protein * seed.serving_grams) / 100 }))
    .sort((a, b) => b.protein - a.protein)
    .slice(0, 3);
  if (candidates.length === 0) return 'Check your saved foods for a protein option that fits your preferences.';
  return candidates.map(({ seed, protein }) => `${seed.name.toLowerCase()} (${Math.round(protein)} g per ${seed.serving_label.toLowerCase()})`).join(', ');
}

function mealList(entries: FoodEntry[]): string {
  const order = ['breakfast', 'lunch', 'dinner', 'snack'];
  return order
    .map((type) => {
      const group = entries.filter((e) => e.meal_type === type);
      if (group.length === 0) return '';
      const label = type.charAt(0).toUpperCase() + type.slice(1);
      const items = group.map((e) => `${e.food_name} (${Math.round(e.calories)} kcal)`).join(', ');
      return `• ${label}: ${items}`;
    })
    .filter(Boolean)
    .join('\n');
}

function preferencesLine(ctx: AssistantContext): string {
  const prefs = ctx.profile?.dietary_preferences?.filter((p) => p !== 'no_restrictions' && p !== 'other') ?? [];
  const allergies = ctx.profile?.allergies?.filter((a) => a !== 'other') ?? [];
  const bits: string[] = [];
  if (prefs.length) bits.push(`preferences: ${prefs.map((p) => p.replace(/_/g, ' ')).join(', ')}`);
  if (allergies.length) bits.push(`allergies: ${allergies.map((a) => a.replace(/_/g, ' ')).join(', ')}`);
  return bits.length ? ` I kept your ${bits.join('; ')} in mind.` : '';
}

function snackIdeas(ctx: AssistantContext, count = 3): string[] {
  const prefs = ctx.profile?.dietary_preferences ?? [];
  const allergies = ctx.profile?.allergies ?? [];
  const snackFriendly =
    /yogurt|cottage|cheese|edamame|egg|hummus|nuts|almond|peanut|walnut|seed|apple|banana|berr|orange|tuna|milk|smoothie|shake|popcorn|cracker|chickpea/i;
  const picked = FOOD_DATABASE.filter(
    (seed) =>
      seed.category !== 'Meals' &&
      snackFriendly.test(seed.name) &&
      matchesDiet(seed, prefs) &&
      isAllergenSafe(seed, allergies),
  )
    .map((seed) => ({ seed, per: optionNutrition(seedOption(seed), seed.serving_grams) }))
    .filter(({ per }) => per.calories >= 50 && per.calories <= 320)
    .sort(
      (a, b) =>
        b.per.protein / Math.max(80, b.per.calories) - a.per.protein / Math.max(80, a.per.calories),
    )
    .slice(0, count);
  if (picked.length === 0) {
    return ['• A piece of fruit with a small handful of nuts or seeds — simple and balanced'];
  }
  return picked.map(
    ({ seed, per }) => `• ${seed.name} — ${Math.round(per.calories)} kcal, ${g(per.protein)} protein (${seed.serving_label})`,
  );
}

function nextMealAnswer(ctx: AssistantContext, question: string): string {
  const q = question.toLowerCase();
  const totals = sumEntries(ctx.todayEntries);
  const goals = ctx.goals;
  const wantsSnack = /snack|light|quick/.test(q) && !/meal|dinner|lunch|breakfast|plate/.test(q);
  const ideas = wantsSnack ? snackIdeas(ctx, 3) : foodIdeas(ctx, 3);
  const statements: string[] = [];

  const calorieTarget = goals?.track_calories && goals.calorie_target ? goals.calorie_target : null;
  if (calorieTarget) {
    const left = Math.round(calorieTarget - totals.calories);
    if (left > 120) statements.push(`You have about ${left} kcal left in your energy target.`);
    else statements.push('You are at or past your energy target, so let hunger lead and keep the next plate smaller or lighter.');
  }

  const gaps: string[] = [];
  if (goals?.track_protein) {
    const gap = Math.round(goals.protein_target - totals.protein);
    if (gap > 5) gaps.push(`${gap} g of protein`);
  }
  if (goals?.track_fiber) {
    const gap = Math.round(goals.fiber_target - totals.fiber);
    if (gap > 3) gaps.push(`${gap} g of fiber`);
  }
  if (gaps.length) {
    statements.push(`A good pick would also help cover ${gaps.join(' and ')}.`);
  } else if (goals?.track_protein) {
    statements.push('Your protein goal is already met, so choose what sounds good and sits well with you.');
  }

  const lead = wantsSnack
    ? 'For a snack'
    : /breakfast/.test(q)
      ? 'For breakfast'
      : /lunch/.test(q)
        ? 'For lunch'
        : /dinner/.test(q)
          ? 'For dinner'
          : 'For your next meal';
  const contextText = statements.length ? ` ${statements.join(' ')}` : '';

  return `${lead}, here are a few balanced ideas.${contextText}${preferencesLine(ctx)}\n\n${ideas.join('\n')}\n\nAim for a protein, a fiber-rich carbohydrate, and some vegetables or fruit. These are ideas from Fare's food library, not a prescribed plan. If you choose a packaged option, check the label for your allergens.`;
}

/** Friendly, rule-based coach that answers from the user's actual food log. */
export function localAssistantAnswer(questionRaw: string, ctx: AssistantContext): string {
  const q = questionRaw.toLowerCase().trim();
  const totals = sumEntries(ctx.todayEntries);
  const yTotals = sumEntries(ctx.yesterdayEntries);
  const goals = ctx.goals;
  const name = ctx.profile?.name?.split(' ')[0] || 'there';
  const trackedCalories = goals?.track_calories && goals.calorie_target ? goals.calorie_target : null;

  if (/^(hi|hello|hey|what can you do)\b/i.test(q) || /^help[!.\s]*$/i.test(q)) {
    return `Hi ${name}. I can help you read today's log, spot nutrients you may be missing, compare today with yesterday, or suggest balanced meal ideas that fit your preferences. What would you like to look at?`;
  }

  // Route specific questions before the broader "what have I eaten" intent.
  if (/(water|hydrat)/i.test(q)) {
    const target = goals?.track_water ? goals.water_target_ml : null;
    if (!target) return `You have logged ${formatWater(ctx.todayWaterMl, ctx.units)} of water today.`;
    const gap = Math.max(0, target - ctx.todayWaterMl);
    return `You have logged ${formatWater(ctx.todayWaterMl, ctx.units)} of water today${gap > 0 ? `, with ${formatWater(gap, ctx.units)} to go toward your ${formatWater(target, ctx.units)} goal` : ' and reached your hydration goal'}. A glass with meals is an easy way to stay steady.`;
  }

  if (/(snack|quick bite|something small)/i.test(q) && !/(meal|dinner|lunch|breakfast|plate)/i.test(q)) {
    const ideas = snackIdeas(ctx, 3);
    return `Here are a few snack ideas from Fare's food library, ranked for protein:${preferencesLine(ctx)}\n\n${ideas.join('\n')}\n\nPair one with a piece of fruit or some vegetables for extra fiber. These are ideas, not a prescribed plan — check labels if you have allergies.`;
  }

  if (/(what should i (eat|have|make)|what can i eat|next meal|balanced|meal idea|meal ideas|suggest.*(meal|eat|dinner|lunch|breakfast)|plan.*(meal|dinner|lunch|breakfast|plate)|dinner idea|lunch idea|breakfast idea|recipe|hungry|help me plan)/i.test(q)) {
    return nextMealAnswer(ctx, questionRaw);
  }

  if (/(\bweek\b|7 days|seven days|trend|pattern)/i.test(q) && !/(compare|yesterday|vs\.?|versus)/i.test(q)) {
    const r = ctx.recent;
    if (!r || r.daysLogged === 0) {
      return 'There are no logged meals in the last 7 days yet. Once you log a few meals, I can show your average intake, protein, fiber, and hydration, plus how many days you logged.';
    }
    const calPart = trackedCalories ? ` against a ${Math.round(trackedCalories)} kcal target` : '';
    const steady = r.daysLogged >= Math.ceil(r.days * 0.6);
    return `Here is a quick look at the last ${r.days} days:\n\n• Meals logged on ${r.daysLogged} of ${r.days} days (${Math.round((r.daysLogged / r.days) * 100)}%)\n• Average on logged days: ${Math.round(r.avgCalories)} kcal${calPart}, ${g(r.avgProtein)} protein, and ${g(r.avgFiber)} fiber\n• Water averaged ${formatWater(r.avgWaterMl, ctx.units)} on logged days\n\n${steady ? 'That is a steady rhythm. Consistency matters more than a perfect day.' : 'A few logged days is still useful information. Pick one meal to log tomorrow and build from there.'} Ask about today or a meal idea whenever you want.`;
  }

  if (/(what.*(eat|eaten|had|log)|today.*(meal|food|log)|my (meals|food|log))/i.test(q)) {
    if (ctx.todayEntries.length === 0) {
      return "There are no meals logged for today yet. Once you add one, I can break down what you have eaten and how it fits your goals.";
    }
    const macros = macroPercentages(totals);
    return `Here is today's plate so far:\n\n${mealList(ctx.todayEntries)}\n\nThat adds up to about ${Math.round(totals.calories)} kcal with ${g(totals.protein)} protein, ${g(totals.carbohydrates)} carbs, and ${g(totals.fat)} fat. Your energy split is roughly ${macros.protein}% protein, ${macros.carbs}% carbs, and ${macros.fat}% fat.`;
  }

  if (/(main source|most protein|protein)/i.test(q) && !/(missing|short|low|enough)/i.test(q)) {
    if (ctx.todayEntries.length === 0) {
      return `No meals are logged today, so there are no protein sources to rank yet. Protein-rich options that fit your profile include ${proteinFoods(ctx)}.`;
    }
    const ranked = [...ctx.todayEntries].sort((a, b) => b.protein - a.protein).slice(0, 3);
    const lines = ranked.map((e, i) => `${i + 1}. ${e.food_name} — ${g(e.protein)}`);
    const target = goals?.track_protein ? goals.protein_target : null;
    const status = target
      ? totals.protein >= target
        ? `You have reached your ${g(target)} protein goal for today.`
        : `That puts you at ${Math.round((totals.protein / target) * 100)}% of your ${g(target)} goal, with ${g(Math.max(0, target - totals.protein))} to go.`
      : '';
    return `Your top protein sources today:\n${lines.join('\n')}\n\nTotal protein is ${g(totals.protein)}. ${status} Other protein-rich foods that fit your preferences include ${proteinFoods(ctx)}.`.trim();
  }

  if (/(missing|short|low|enough|nutrient|deficien|gap)/i.test(q)) {
    const notes: string[] = [];
    if (goals?.track_protein) {
      const gap = goals.protein_target - totals.protein;
      notes.push(gap > 0 ? `Protein: ${g(totals.protein)} of ${g(goals.protein_target)} (${g(gap)} below goal)` : `Protein: goal met (${g(totals.protein)})`);
    }
    if (goals?.track_fiber) {
      const gap = goals.fiber_target - totals.fiber;
      notes.push(gap > 0 ? `Fiber: ${g(totals.fiber)} of ${g(goals.fiber_target)} (${g(gap)} below goal)` : `Fiber: goal met (${g(totals.fiber)})`);
    }
    if (goals?.track_water) {
      const gap = goals.water_target_ml - ctx.todayWaterMl;
      notes.push(gap > 0 ? `Water: ${formatWater(ctx.todayWaterMl, ctx.units)} of ${formatWater(goals.water_target_ml, ctx.units)}` : `Water: goal met (${formatWater(ctx.todayWaterMl, ctx.units)})`);
    }
    const base = ctx.todayEntries.length === 0
      ? 'Nothing is logged yet today, so I cannot tell what you have had. '
      : `Based only on what is logged so far today:\n${notes.map((n) => `• ${n}`).join('\n')}\n\n`;
    const idea = ctx.todayEntries.length > 0 ? `If you want to close a gap, these balanced options fit your profile:${preferencesLine(ctx)}\n${foodIdeas(ctx, 2).join('\n')}` : `Once you log a meal, I can point out which goals still have room.`;
    return `${base}${idea}\n\nThis is an educational look at your log, not a medical assessment.`;
  }

  if (/(compare|yesterday|vs\.?|versus)/i.test(q)) {
    if (ctx.yesterdayEntries.length === 0) {
      return "There are no meals logged for yesterday, so a comparison would not be meaningful yet. Days without logs are treated as unknown, not as zero intake.";
    }
    if (ctx.todayEntries.length === 0) {
      return `Yesterday you logged about ${Math.round(yTotals.calories)} kcal and ${g(yTotals.protein)} protein across ${ctx.yesterdayEntries.length} meal${ctx.yesterdayEntries.length === 1 ? '' : 's'}. Nothing is logged today yet, so there is no comparison to make so far.`;
    }
    const kcalDiff = Math.round(totals.calories - yTotals.calories);
    const proteinDiff = Math.round(totals.protein - yTotals.protein);
    const cmp = (diff: number, unit: string) => (Math.abs(diff) < 1 ? `about the same` : diff > 0 ? `${Math.abs(diff)} ${unit} higher` : `${Math.abs(diff)} ${unit} lower`);
    return `Today so far compared with yesterday's full day:\n\n• Energy: ${Math.round(totals.calories)} kcal today vs ${Math.round(yTotals.calories)} kcal yesterday — ${cmp(kcalDiff, 'kcal')}.\n• Protein: ${g(totals.protein)} today vs ${g(yTotals.protein)} yesterday — ${cmp(proteinDiff, 'g')}.\n• Water: ${formatWater(ctx.todayWaterMl, ctx.units)} today vs ${formatWater(ctx.yesterdayWaterMl, ctx.units)} yesterday.\n\nToday may still be in progress, so compare the pattern rather than the final numbers.`;
  }

  if (/(explain|nutritional value|macros|value of|break down)/i.test(q)) {
    const matches = findSeedsInText(questionRaw);
    if (matches.length > 0 && /(this|the|that|explain|value)/i.test(q)) {
      const seed = matches[0].seed;
      const per = optionNutrition(seedOption(seed), seed.serving_grams);
      return `A serving of ${seed.name.toLowerCase()} (${seed.serving_label}) has about ${Math.round(per.calories)} kcal, ${g(per.protein)} protein, ${g(per.carbohydrates)} carbs, ${g(per.fat)} fat, and ${g(per.fiber)} fiber. Its calories come mostly from ${dominantMacro(per)}. Values are estimates from Fare's food library and can vary by recipe or brand.`;
    }
    if (ctx.todayEntries.length === 0) {
      return "Nothing is logged today yet, so there is no meal to explain. Tell me a food by name and I can share its approximate nutrition.";
    }
    const macros = macroPercentages(totals);
    return `Looking at today as a whole: ${Math.round(totals.calories)} kcal so far. Protein contributes about ${macros.protein}% of calories, carbs ${macros.carbs}%, and fat ${macros.fat}%. Protein is doing ${describeShare(macros.protein, 'protein')}, and fiber is at ${g(totals.fiber)}. If you want, ask about a specific food and I will break it down.`;
  }

  if (/(fiber)/i.test(q)) {
    const target = goals?.track_fiber ? goals.fiber_target : null;
    const gap = target ? Math.max(0, target - totals.fiber) : 0;
    return `Fiber today is ${g(totals.fiber)}${target ? ` of your ${g(target)} goal${gap > 0 ? `, leaving ${g(gap)}` : ' — goal met'}` : ''}. Fiber comes from plants: berries, beans, lentils, whole grains, vegetables, nuts, and seeds.${preferencesLine(ctx)}\n\nFare's food library can help you add these to your diary.`;
  }

  if (/(calorie|energy|how am i doing|progress|on track|goal)/i.test(q)) {
    if (ctx.todayEntries.length === 0) {
      return "No meals are logged yet today. Add your first meal and I can show how it fits your goals. No calorie target is a grade — it is just a guide.";
    }
    const parts: string[] = [];
    if (trackedCalories) {
      const left = trackedCalories - totals.calories;
      parts.push(left >= 0 ? `You are ${Math.round(left)} kcal under your ${Math.round(trackedCalories)} target so far` : `You are ${Math.round(Math.abs(left))} kcal past your ${Math.round(trackedCalories)} target today, which is okay`);
    } else {
      parts.push(`You have logged about ${Math.round(totals.calories)} kcal today, and your calorie target is turned off`);
    }
    if (goals?.track_protein) {
      parts.push(`protein is at ${Math.round((totals.protein / goals.protein_target) * 100)}% of your goal`);
    }
    if (goals?.track_water) {
      parts.push(`water is at ${Math.round((ctx.todayWaterMl / goals.water_target_ml) * 100)}% of your goal`);
    }
    return `${parts.join('; ')}. Progress is built from steady choices, not a perfect day. What would you like to look at next?`;
  }

  if (/(allerg|diet|vegan|vegetarian|gluten|dairy|restriction)/i.test(q)) {
    const prefs = ctx.profile?.dietary_preferences ?? [];
    const allergies = ctx.profile?.allergies ?? [];
    const p = prefs.length ? prefs.map((x) => x.replace(/_/g, ' ')).join(', ') : 'no specific preferences';
    const a = allergies.length ? allergies.map((x) => x.replace(/_/g, ' ')).join(', ') : 'no listed allergies';
    return `Your profile lists ${p} and allergies: ${a}. I use these to filter meal ideas. For packaged foods, always check the current label because recipes and facilities can change. You can update your preferences any time in Settings.`;
  }

  return `I can help with a few things, ${name}:\n\n• What you have eaten today\n• Your main protein sources or nutrients with room left\n• How today compares with yesterday\n• Balanced meal ideas that respect your preferences and allergies\n\nTry asking "What have I eaten today?" or "What are my main sources of protein?" I give educational estimates from your log, not medical advice.`;
}

function dominantMacro(n: Nutrition): string {
  const p = n.protein * 4;
  const c = n.carbohydrates * 4;
  const f = n.fat * 9;
  if (f >= p && f >= c) return 'fat';
  if (c >= p) return 'carbohydrate';
  return 'protein';
}

function describeShare(share: number, label: string): string {
  if (label === 'protein') {
    if (share < 15) return 'a smaller share of the plate';
    if (share < 25) return 'a steady role';
    return 'a strong role';
  }
  return `${share}%`;
}
