// Planificador de comidas: elige recetas compatibles, escala porciones y arma la compra.

import { mealDistribution } from './nutrition.js';
import { DIET_RANK, foodById, macrosForIngredients, pantryMap, roundMacros, sanitizePantry, sumMacros } from './foods.js';
import { allRecipes } from './recipes.js';
import { addDays, dateKey, round1 } from './util.js';

const MIN_SCALE = 0.6;
const MAX_SCALE = 2;
const PLAN_DAYS = 7;

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function recipeDietRank(recipe) {
  let rank = DIET_RANK.vegan;
  for (const ingredient of recipe.ingredients) {
    const item = foodById(ingredient.foodId);
    if (!item) return DIET_RANK.omnivore + 1;
    rank = Math.max(rank, DIET_RANK[item.diet] ?? DIET_RANK.vegan);
  }
  return rank;
}

export function recipeAllergens(recipe) {
  const allergens = new Set();
  for (const ingredient of recipe.ingredients) {
    const item = foodById(ingredient.foodId);
    for (const allergen of item?.allergens || []) allergens.add(allergen);
  }
  return allergens;
}

export function recipeBaseMacros(recipe) {
  return macrosForIngredients(recipe.ingredients);
}

export function recipeAllowed(recipe, profile) {
  if (!recipe) return false;
  if (recipe.ingredients.some((ingredient) => !foodById(ingredient.foodId))) return false;

  const personRank = DIET_RANK[profile?.diet] ?? DIET_RANK.omnivore;
  if (recipeDietRank(recipe) > personRank) return false;

  const allergies = profile?.allergies || [];
  if ([...recipeAllergens(recipe)].some((allergen) => allergies.includes(allergen))) return false;

  const dislikes = (profile?.dislikes || []).map(normalize).filter(Boolean);
  if (dislikes.length) {
    const texts = [normalize(recipe.name), ...recipe.ingredients.map((ingredient) => normalize(foodById(ingredient.foodId)?.name))];
    if (texts.some((text) => dislikes.some((dislike) => text.includes(dislike)))) return false;
  }

  return true;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function scaleIngredients(recipe, scale) {
  return recipe.ingredients.map((ingredient) => {
    const raw = ingredient.grams * scale;
    const grams = raw < 20 ? Math.max(1, Math.round(raw)) : Math.max(5, Math.round(raw / 5) * 5);
    return { foodId: ingredient.foodId, grams };
  });
}

function pantryCoverage(recipe, pantry) {
  const map = pantryMap(pantry);
  let total = 0;
  let have = 0;

  for (const ingredient of recipe.ingredients) {
    total += ingredient.grams;
    have += Math.min(map.get(ingredient.foodId) || 0, ingredient.grams);
  }

  return total > 0 ? have / total : 0;
}

function ingredientsCoverage(ingredients, stock) {
  let total = 0;
  let have = 0;

  for (const ingredient of ingredients) {
    total += ingredient.grams;
    have += Math.min(stock.get(ingredient.foodId) || 0, ingredient.grams);
  }

  return total > 0 ? have / total : 0;
}

export function consumeIngredients(stock, ingredients) {
  for (const ingredient of ingredients) {
    const available = stock.get(ingredient.foodId) || 0;
    stock.set(ingredient.foodId, round1(Math.max(0, available - ingredient.grams)));
  }
}

function hashString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pickCandidates(pool, usedIds, dayIds, maxMinutes) {
  const tiers = [
    (recipe) => !usedIds.has(recipe.id) && !dayIds.has(recipe.id) && recipe.minutes <= maxMinutes,
    (recipe) => !usedIds.has(recipe.id) && !dayIds.has(recipe.id),
    (recipe) => !dayIds.has(recipe.id),
    () => true,
  ];

  for (const test of tiers) {
    const candidates = pool.filter(test);
    if (candidates.length) return candidates;
  }

  return [];
}

function chooseRecipe({
  meal,
  targetKcal,
  profile,
  pantry,
  usedIds,
  dayIds,
  rng,
  excludeId = null,
  mode = 'recommended',
  stock = null,
}) {
  let pool = allRecipes().filter((recipe) => recipe.meal === meal && recipeAllowed(recipe, profile));
  if (excludeId) pool = pool.filter((recipe) => recipe.id !== excludeId);

  const candidates = pickCandidates(pool, usedIds, dayIds, profile.maxCookMinutes || 999);
  if (!candidates.length) return null;

  const pantryStock = stock || pantryMap(pantry);
  let best = null;

  for (const recipe of candidates) {
    const base = recipeBaseMacros(recipe);
    if (!base.kcal || !targetKcal) continue;

    const scale = clamp(targetKcal / base.kcal, MIN_SCALE, MAX_SCALE);
    const ingredients = scaleIngredients(recipe, scale);
    const macros = macrosForIngredients(ingredients);
    const fit = 1 - Math.min(1, Math.abs(macros.kcal - targetKcal) / targetKcal);
    const coverage =
      mode === 'pantry'
        ? ingredientsCoverage(ingredients, pantryStock)
        : pantryCoverage(recipe, pantry);
    const portionPenalty = Math.abs(scale - 1) * 0.12;
    const score =
      mode === 'pantry'
        ? coverage * 4.2 + fit * 1.1 - portionPenalty + rng() * 0.05
        : fit * 2.4 + coverage * 0.9 - portionPenalty + rng() * 0.05;

    if (!best || score > best.score) {
      best = { recipe, scale, ingredients, macros, score, coverage };
    }
  }

  if (!best) return null;

  return {
    slot: meal,
    recipeId: best.recipe.id,
    name: best.recipe.name,
    minutes: best.recipe.minutes,
    scale: round1(best.scale),
    ingredients: best.ingredients,
    macros: roundMacros(best.macros),
    steps: best.recipe.steps,
    pantryMatch: Math.round(best.coverage * 100),
  };
}

function hashProfile(profile, targets) {
  return hashString(
    JSON.stringify({
      diet: profile?.diet,
      allergies: [...(profile?.allergies || [])].sort(),
      dislikes: [...(profile?.dislikes || [])].sort(),
      mealsPerDay: profile?.mealsPerDay,
      maxCookMinutes: profile?.maxCookMinutes,
      kcal: targets?.kcal,
    }),
  );
}

function hashPantry(pantry) {
  return hashString(JSON.stringify(sanitizePantry(pantry)));
}

export function buildShoppingList(days, pantry) {
  const needed = new Map();

  for (const day of days) {
    for (const meal of day.meals) {
      for (const ingredient of meal.ingredients) {
        needed.set(ingredient.foodId, (needed.get(ingredient.foodId) || 0) + ingredient.grams);
      }
    }
  }

  const available = pantryMap(pantry);
  let totalNeeded = 0;
  let totalHave = 0;
  const items = [];

  for (const [foodId, rawGrams] of needed.entries()) {
    const grams = round1(rawGrams);
    const have = Math.min(available.get(foodId) || 0, grams);
    const missing = round1(grams - have);
    totalNeeded += grams;
    totalHave += have;
    if (missing <= 0) continue;

    const item = foodById(foodId);
    items.push({
      foodId,
      name: item ? item.name : foodId,
      category: item ? item.category : 'Otros',
      grams,
      have: round1(have),
      missing,
    });
  }

  items.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  return {
    items,
    coveragePct: totalNeeded > 0 ? Math.round((totalHave / totalNeeded) * 100) : 100,
  };
}

function refreshPlan(plan) {
  const dayTotals = plan.days.map((day) => sumMacros(day.meals));
  plan.days.forEach((day, index) => {
    day.totals = dayTotals[index];
  });

  const weekTotals = sumMacros(dayTotals);
  plan.weekTotals = weekTotals;
  plan.totals = roundMacros({
    kcal: weekTotals.kcal / plan.days.length,
    protein: weekTotals.protein / plan.days.length,
    carbs: weekTotals.carbs / plan.days.length,
    fat: weekTotals.fat / plan.days.length,
  });

  const shopping = buildShoppingList(plan.days, plan.pantrySnapshot || []);
  plan.shopping = shopping.items;
  plan.pantryCoverage = shopping.coveragePct;

  const meals = plan.days.flatMap((day) => day.meals);
  plan.mealsTotal = meals.length;
  plan.mealsCovered = meals.filter((meal) => (meal.pantryMatch ?? 100) >= 100).length;
  plan.fullyCovered = plan.mealsCovered === plan.mealsTotal;

  const deviation = plan.targets?.kcal
    ? Math.abs(plan.totals.kcal - plan.targets.kcal) / plan.targets.kcal
    : 0;
  plan.warnings = [];
  if (deviation > 0.12) {
    plan.warnings.push(
      `La media del plan (${plan.totals.kcal} kcal) se aleja un ${Math.round(deviation * 100)} % del objetivo.`,
    );
  }
  if (!sanitizePantry(plan.pantrySnapshot).length) {
    plan.warnings.push('Tu despensa está vacía: el plan prioriza recetas, pero la lista de compra será larga.');
  }
  if (plan.mode === 'pantry' && plan.mealsCovered < plan.mealsTotal) {
    plan.warnings.push(
      `${plan.mealsTotal - plan.mealsCovered} de ${plan.mealsTotal} comidas no tienen todos sus ingredientes en la despensa. Revisa los marcados en rojo o añade lo que falta.`,
    );
  } else if (plan.mode === 'recommended' && shopping.coveragePct < 40) {
    plan.warnings.push('Tu despensa cubre menos del 40 % del plan. Revisa la lista de compra.');
  }

  return plan;
}

export function generatePlan({
  profile,
  targets,
  pantry = [],
  seed = Date.now(),
  startDate = dateKey(),
  mode = 'recommended',
} = {}) {
  if (!targets || !(Number(targets.kcal) > 0)) return { ok: false, reason: 'no-targets' };
  if (!profile) return { ok: false, reason: 'no-profile' };

  const planMode = mode === 'pantry' ? 'pantry' : 'recommended';
  const slots = mealDistribution(profile.mealsPerDay);
  const rng = mulberry32(hashString(`${seed}|${startDate}|${targets.kcal}|${planMode}`));
  const usedIds = new Set();
  const stock = planMode === 'pantry' ? new Map(pantryMap(pantry)) : null;
  const days = [];

  for (let dayIndex = 0; dayIndex < PLAN_DAYS; dayIndex += 1) {
    const dayIds = new Set();
    const meals = [];

    for (const { slot, pct } of slots) {
      const selected = chooseRecipe({
        meal: slot,
        targetKcal: targets.kcal * pct,
        profile,
        pantry,
        usedIds,
        dayIds,
        rng,
        mode: planMode,
        stock,
      });

      if (!selected) {
        return { ok: false, reason: 'no-recipes', day: dayIndex + 1, slot };
      }

      if (stock) consumeIngredients(stock, selected.ingredients);
      meals.push(selected);
      usedIds.add(selected.recipeId);
      dayIds.add(selected.recipeId);
    }

    days.push({ date: addDays(startDate, dayIndex), meals });
  }

  const plan = {
    createdAt: Date.now(),
    startDate,
    weekStart: startDate,
    seed,
    mode: planMode,
    mealsPerDay: profile.mealsPerDay,
    slots,
    targets: {
      kcal: Math.round(targets.kcal),
      protein: round1(targets.protein || 0),
      carbs: round1(targets.carbs || 0),
      fat: round1(targets.fat || 0),
    },
    days,
    pantrySnapshot: sanitizePantry(pantry),
    profileHash: hashProfile(profile, targets),
    pantryHash: hashPantry(pantry),
  };

  refreshPlan(plan);
  return { ok: true, plan };
}

export function swapMeal(plan, dayIndex, mealIndex, { profile, pantry = [], seed = Date.now() } = {}) {
  if (!plan || !Array.isArray(plan.days)) return { ok: false, reason: 'no-plan' };
  const day = plan.days[dayIndex];
  if (!day || !day.meals[mealIndex]) return { ok: false, reason: 'no-meal' };
  if (!profile) return { ok: false, reason: 'no-profile' };

  const next = JSON.parse(JSON.stringify(plan));
  const current = next.days[dayIndex].meals[mealIndex];
  const usedIds = new Set(
    next.days.flatMap((item) => item.meals.map((meal) => meal.recipeId)),
  );
  const dayIds = new Set(
    next.days[dayIndex].meals
      .filter((_, index) => index !== mealIndex)
      .map((meal) => meal.recipeId),
  );

  const slotIndex = next.slots.findIndex((slot, index) => index === mealIndex && slot.slot === current.slot);
  const pct = slotIndex >= 0 ? next.slots[slotIndex].pct : 0.3;
  const rng = mulberry32(hashString(`${seed}|swap|${dayIndex}|${mealIndex}`));
  const selected = chooseRecipe({
    meal: current.slot,
    targetKcal: next.targets.kcal * pct,
    profile,
    pantry,
    usedIds,
    dayIds,
    rng,
    excludeId: current.recipeId,
    mode: next.mode === 'pantry' ? 'pantry' : 'recommended',
    stock: next.mode === 'pantry' ? new Map(pantryMap(pantry)) : null,
  });

  if (!selected) return { ok: false, reason: 'no-alternative' };

  next.days[dayIndex].meals[mealIndex] = selected;
  next.pantrySnapshot = sanitizePantry(pantry);
  next.pantryHash = hashPantry(pantry);
  refreshPlan(next);

  return { ok: true, plan: next };
}

export function isPlanStale(plan, profile, pantry) {
  if (!plan) return false;
  return (
    plan.profileHash !== hashProfile(profile, plan.targets) ||
    plan.pantryHash !== hashPantry(pantry)
  );
}
