// Pruebas de lógica pura: cuerpo, nutrición y planificador.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GOAL_RATES,
  addWeightEntry,
  bmi,
  bmiCategory,
  defaultBody,
  goalProgress,
  removeWeightEntry,
  sanitizeEntries,
  setGoal,
  setHeight,
  weightChart,
  weightTrend,
} from '../js/body.js';

import {
  ACTIVITY_LEVELS,
  calorieTarget,
  defaultProfile,
  macroTargets,
  mealDistribution,
  bmr,
  nutritionSummary,
  tdee,
} from '../js/nutrition.js';

import {
  FOODS,
  UNIT_DEFS,
  allFoods,
  createCustomFood,
  customFoods,
  defaultUnitForFood,
  foodAllowed,
  foodById,
  formatQty,
  fromGrams,
  macrosFor,
  sanitizeCustomFood,
  sanitizePantry,
  setCustomFoods,
  toGrams,
  unitsForFood,
} from '../js/foods.js';

import {
  RECIPES,
  allRecipes,
  createCustomRecipe,
  sanitizeCustomRecipe,
  setCustomRecipes,
} from '../js/recipes.js';
import { createGame, hydrateGame } from '../js/game.js';
import {
  consumeIngredients,
  generatePlan,
  isPlanStale,
  recipeAllowed,
  recipeBaseMacros,
  swapMeal,
} from '../js/planner.js';

const TODAY = '2026-12-12';

function bodyWith(weights, goal = {}) {
  const body = defaultBody();
  body.heightCm = 180;
  body.goal = { type: 'maintain', targetWeightKg: null, rateKgPerWeek: 0.5, ...goal };
  for (const [date, weightKg] of weights) {
    addWeightEntry(body, { date, weightKg });
  }
  return body;
}

/* ------------------------------------------------------------------ */
/* Cuerpo                                                              */
/* ------------------------------------------------------------------ */

test('IMC y categorías', () => {
  assert.equal(bmi(80, 180), 24.7);
  assert.equal(bmi(0, 180), null);
  assert.equal(bmiCategory(17).id, 'under');
  assert.equal(bmiCategory(22).id, 'normal');
  assert.equal(bmiCategory(27).id, 'over');
  assert.equal(bmiCategory(31).id, 'obese');
});

test('sanitizeEntries ordena, deduplica por fecha y descarta inválidos', () => {
  const entries = sanitizeEntries([
    { date: '2026-12-10', weightKg: 80 },
    { date: '2026-12-08', weightKg: 80.5 },
    { date: '2026-12-10', weightKg: 79.8 },
    { date: '2026-12-09', weightKg: 5 },
    { date: 'nope', weightKg: 80 },
  ]);

  assert.equal(entries.length, 2);
  assert.equal(entries[0].date, '2026-12-08');
  assert.equal(entries[1].weightKg, 79.8);
});

test('addWeightEntry actualiza la entrada del mismo día', () => {
  const body = bodyWith([['2026-12-10', 80]]);
  const first = addWeightEntry(body, { date: '2026-12-10', weightKg: 79.5 });
  assert.equal(first.replaced, true);
  assert.equal(body.entries.length, 1);
  assert.equal(body.entries[0].weightKg, 79.5);

  const second = addWeightEntry(body, { date: '2026-12-11', weightKg: 79.2 });
  assert.equal(second.replaced, false);
  assert.equal(body.entries.length, 2);
  assert.equal(removeWeightEntry(body, '2026-12-10').ok, true);
  assert.equal(body.entries.length, 1);
});

test('altura y objetivo validan rangos', () => {
  const body = defaultBody();
  assert.equal(setHeight(body, 180).ok, true);
  assert.equal(body.heightCm, 180);
  assert.equal(setHeight(body, 40).ok, false);
  assert.equal(setHeight(body, null).ok, true);
  assert.equal(body.heightCm, null);

  assert.equal(setGoal(body, { type: 'lose', targetWeightKg: 75, rateKgPerWeek: 0.5 }).ok, true);
  assert.equal(body.goal.type, 'lose');
  assert.equal(setGoal(body, { type: 'lose', targetWeightKg: 900 }).ok, false);
  assert.equal(GOAL_RATES.includes(body.goal.rateKgPerWeek), true);
});

test('weightTrend calcula la pendiente semanal', () => {
  const body = bodyWith([
    ['2026-11-21', 80],
    ['2026-11-28', 79.5],
    ['2026-12-05', 79],
    ['2026-12-12', 78.5],
  ]);
  const trend = weightTrend(body.entries, { days: 30, today: TODAY });
  assert.equal(trend.points, 4);
  assert.equal(trend.perWeek, -0.5);
  assert.equal(trend.changeKg, -1.5);
  assert.equal(weightTrend([], { today: TODAY }).perWeek, null);
});

test('goalProgress calcula porcentaje, resto y ETA', () => {
  const body = bodyWith(
    [
      ['2026-12-01', 80],
      ['2026-12-12', 78.5],
    ],
    { type: 'lose', targetWeightKg: 75, rateKgPerWeek: 0.5 },
  );
  const progress = goalProgress(body, { today: TODAY });
  assert.equal(progress.pct, 30);
  assert.equal(progress.remainingKg, 3.5);
  assert.equal(progress.etaWeeks, 7);
  assert.equal(progress.reached, false);
});

test('weightChart devuelve puntos, rejilla y línea de objetivo', () => {
  const body = bodyWith(
    [
      ['2026-11-21', 80],
      ['2026-12-12', 78.5],
    ],
    { type: 'lose', targetWeightKg: 75 },
  );
  const chart = weightChart(body, { days: 90, today: TODAY });
  assert.equal(chart.empty, false);
  assert.equal(chart.points.length, 2);
  assert.equal(chart.grid.length, 3);
  assert.ok(chart.targetY > 0);
  assert.ok(chart.polyline.includes(','));
  assert.equal(weightChart(defaultBody(), { today: TODAY }).empty, true);
});

/* ------------------------------------------------------------------ */
/* Nutrición                                                           */
/* ------------------------------------------------------------------ */

test('BMR Mifflin-St Jeor para hombre y mujer', () => {
  const male = bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 });
  const female = bmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 30 });
  assert.equal(male, 1780);
  assert.equal(female, 1320.3);
  assert.equal(bmr({ sex: 'male', weightKg: 0, heightCm: 180, age: 30 }), null);
});

test('TDEE aplica el factor de actividad', () => {
  const profile = { sex: 'male', age: 30, activity: 'light' };
  assert.equal(tdee({ profile, weightKg: 80, heightCm: 180 }), 2447.5);
  assert.equal(ACTIVITY_LEVELS.sedentary.factor, 1.2);
});

test('calorieTarget mantiene, limita déficit y limita superávit', () => {
  const base = { sex: 'male', age: 30, activity: 'light' };
  const maintain = calorieTarget({ profile: base, weightKg: 80, heightCm: 180, goal: { type: 'maintain' } });
  assert.equal(maintain.kcal, 2450);

  const lose = calorieTarget({ profile: base, weightKg: 80, heightCm: 180, goal: { type: 'lose', rateKgPerWeek: 0.5 } });
  assert.equal(lose.kcal, 1900);
  assert.equal(lose.floorApplied, false);

  const tiny = { sex: 'female', age: 70, activity: 'sedentary' };
  const floored = calorieTarget({ profile: tiny, weightKg: 45, heightCm: 150, goal: { type: 'lose', rateKgPerWeek: 0.75 } });
  assert.equal(floored.kcal, 1200);
  assert.equal(floored.floorApplied, true);

  const gain = calorieTarget({ profile: base, weightKg: 80, heightCm: 180, goal: { type: 'gain', rateKgPerWeek: 0.75 } });
  assert.equal(gain.capApplied, true);
  assert.ok(gain.kcal > maintain.kcal);
});

test('macroTargets cuadra con las calorías', () => {
  const macros = macroTargets({ kcal: 2000, weightKg: 80, goalType: 'maintain' });
  assert.equal(macros.protein, 144);
  assert.equal(macros.fat, 60);
  const sum = macros.protein * 4 + macros.fat * 9 + macros.carbs * 4;
  assert.ok(Math.abs(sum - 2000) <= 8);
});

test('mealDistribution reparte 3, 4 y 5 comidas', () => {
  assert.equal(mealDistribution(3).length, 3);
  assert.equal(mealDistribution(4).length, 4);
  assert.equal(mealDistribution(5).length, 5);
  const total = mealDistribution(5).reduce((sum, slot) => sum + slot.pct, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('nutritionSummary exige peso y altura', () => {
  const profile = defaultProfile();
  const empty = nutritionSummary(profile, defaultBody(), { today: TODAY });
  assert.equal(empty.ready, false);
  assert.ok(empty.warnings.length >= 2);

  const body = bodyWith([['2026-12-12', 80]], { type: 'lose', targetWeightKg: 75 });
  const ready = nutritionSummary(profile, body, { today: TODAY });
  assert.equal(ready.ready, true);
  assert.equal(ready.bmi, 24.7);
  assert.equal(ready.target.kcal, 1900);
  assert.ok(ready.macros.protein > 0);
});

/* ------------------------------------------------------------------ */
/* Alimentos y recetas                                                 */
/* ------------------------------------------------------------------ */

test('base de alimentos: macros y cantidades', () => {
  assert.ok(FOODS.length >= 70);
  const rice = macrosFor('arroz-blanco', 100);
  assert.equal(rice.kcal, 360);
  assert.equal(rice.protein, 7);
  assert.equal(formatQty(foodById('huevo'), 100), '2 u (100 g)');
  assert.equal(formatQty(foodById('leche-entera'), 200), '200 ml');
  assert.equal(formatQty(null, 150), '150 g');
});

test('foodAllowed filtra dieta y alérgenos', () => {
  const chicken = foodById('pollo-pechuga');
  const tofu = foodById('tofu');
  assert.equal(foodAllowed(chicken, { diet: 'vegan', allergies: [] }), false);
  assert.equal(foodAllowed(chicken, { diet: 'omnivore', allergies: [] }), true);
  assert.equal(foodAllowed(tofu, { diet: 'vegan', allergies: [] }), true);
  assert.equal(foodAllowed(tofu, { diet: 'vegan', allergies: ['soy'] }), false);
});

test('sanitizePantry agrupa, valida y ordena', () => {
  const pantry = sanitizePantry([
    { foodId: 'arroz-blanco', grams: 100 },
    { foodId: 'arroz-blanco', grams: 50 },
    { foodId: 'inventado', grams: 100 },
    { foodId: 'huevo', grams: -3 },
  ]);
  assert.deepEqual(pantry, [{ foodId: 'arroz-blanco', grams: 150 }]);
});

test('recipeAllowed respeta dieta, alérgenos y disgustos', () => {
  const omelette = RECIPES.find((recipe) => recipe.id === 'tortilla-espinaca');
  const vegan = { diet: 'vegan', allergies: [], dislikes: [] };
  const vegetarian = { diet: 'vegetarian', allergies: ['egg'], dislikes: [] };
  const withDislike = { diet: 'vegetarian', allergies: [], dislikes: ['espinaca'] };

  assert.equal(recipeAllowed(omelette, vegan), false);
  assert.equal(recipeAllowed(omelette, vegetarian), false);
  assert.equal(recipeAllowed(omelette, withDislike), false);
  assert.equal(recipeAllowed(omelette, { diet: 'vegetarian', allergies: [], dislikes: [] }), true);
});

/* ------------------------------------------------------------------ */
/* Planificador                                                        */
/* ------------------------------------------------------------------ */

function planContext(overrides = {}) {
  const profile = { ...defaultProfile(), ...(overrides.profile || {}) };
  const body = bodyWith(overrides.weights || [['2026-12-12', 80]], overrides.goal || {});
  const summary = nutritionSummary(profile, body, { today: TODAY });
  return { profile, pantry: overrides.pantry || [], targets: summary.target, summary };
}

test('generatePlan crea 7 días con las comidas configuradas', () => {
  const { profile, pantry, targets } = planContext();
  const result = generatePlan({ profile, targets, pantry, seed: 42, startDate: TODAY });

  assert.equal(result.ok, true);
  assert.equal(result.plan.days.length, 7);
  assert.equal(result.plan.days[0].meals.length, 4);
  assert.equal(result.plan.days[0].date, TODAY);
  assert.equal(result.plan.days[6].date, '2026-12-18');
  assert.ok(result.plan.totals.kcal > 0);
  assert.ok(result.plan.shopping.length > 0);
  assert.ok(Math.abs(result.plan.totals.kcal - targets.kcal) / targets.kcal < 0.15);
});

test('generatePlan es determinista con la misma semilla', () => {
  const { profile, pantry, targets } = planContext();
  const a = generatePlan({ profile, targets, pantry, seed: 7, startDate: TODAY });
  const b = generatePlan({ profile, targets, pantry, seed: 7, startDate: TODAY });
  assert.deepEqual(a.plan.days, b.plan.days);

  const c = generatePlan({ profile, targets, pantry, seed: 8, startDate: TODAY });
  assert.notDeepEqual(a.plan.days[0].meals, c.plan.days[0].meals);
});

test('generatePlan respeta vegano y todas las alergias', () => {
  const { profile, targets } = planContext({
    profile: {
      diet: 'vegan',
      allergies: ['gluten', 'lactose', 'egg', 'fish', 'shellfish', 'peanut', 'nuts', 'soy', 'sesame'],
    },
  });
  const result = generatePlan({ profile, targets, pantry: [], seed: 3, startDate: TODAY });
  assert.equal(result.ok, true);

  for (const day of result.plan.days) {
    for (const meal of day.meals) {
      const recipe = RECIPES.find((item) => item.id === meal.recipeId);
      assert.equal(recipeAllowed(recipe, profile), true, `${meal.recipeId} no es compatible`);
    }
  }
});

test('la compra resta lo que ya hay en la despensa', () => {
  const pantry = [
    { foodId: 'arroz-blanco', grams: 10000 },
    { foodId: 'pollo-pechuga', grams: 10000 },
  ];
  const { profile, targets } = planContext({ pantry });
  const result = generatePlan({ profile, targets, pantry, seed: 11, startDate: TODAY });
  const rice = result.plan.shopping.find((item) => item.foodId === 'arroz-blanco');
  const chicken = result.plan.shopping.find((item) => item.foodId === 'pollo-pechuga');
  assert.equal(rice, undefined);
  assert.equal(chicken, undefined);
  assert.ok(result.plan.pantryCoverage > 0);
});

test('swapMeal cambia la receta y recalcula totales', () => {
  const { profile, pantry, targets } = planContext();
  const generated = generatePlan({ profile, targets, pantry, seed: 21, startDate: TODAY });
  const before = generated.plan.days[0].meals[0];

  const swapped = swapMeal(generated.plan, 0, 0, { profile, pantry, seed: 22 });
  assert.equal(swapped.ok, true);
  assert.notEqual(swapped.plan.days[0].meals[0].recipeId, before.recipeId);
  assert.ok(swapped.plan.totals.kcal > 0);
  assert.ok(swapped.plan.shopping.length > 0);
});

test('isPlanStale detecta cambios de perfil o despensa', () => {
  const { profile, pantry, targets } = planContext();
  const result = generatePlan({ profile, targets, pantry, seed: 31, startDate: TODAY });
  assert.equal(isPlanStale(result.plan, profile, pantry), false);
  assert.equal(isPlanStale(result.plan, { ...profile, diet: 'vegan' }, pantry), true);
  assert.equal(isPlanStale(result.plan, profile, [{ foodId: 'huevo', grams: 100 }]), true);
});

/* ------------------------------------------------------------------ */
/* Unidades, ingredientes y recetas propias                            */
/* ------------------------------------------------------------------ */

test('unidades: convierte masa, volumen y unidades', () => {
  const egg = foodById('huevo');
  assert.deepEqual(unitsForFood(egg), ['unit', 'g', 'kg', 'lb']);
  assert.equal(defaultUnitForFood(egg), 'unit');
  assert.equal(toGrams(egg, 2, 'unit'), 100);
  assert.equal(fromGrams(egg, 100, 'unit'), 2);
  assert.equal(toGrams(egg, 1, 'lb'), 453.6);

  const rice = foodById('arroz-blanco');
  assert.deepEqual(unitsForFood(rice), ['g', 'kg', 'lb', 'oz']);
  assert.equal(defaultUnitForFood(rice), 'g');
  assert.equal(toGrams(rice, 1, 'kg'), 1000);
  assert.equal(toGrams(rice, 1, 'oz'), 28.3);
  assert.equal(toGrams(rice, 1.5, 'lb'), 680.4);
  assert.equal(toGrams(rice, 1, 'l'), null);
  assert.equal(toGrams(rice, 0, 'g'), null);

  const milk = foodById('leche-entera');
  assert.deepEqual(unitsForFood(milk), ['ml', 'l']);
  assert.equal(defaultUnitForFood(milk), 'ml');
  assert.equal(toGrams(milk, 1, 'l'), 1000);
  assert.equal(toGrams(milk, 250, 'ml'), 250);
  assert.equal(toGrams(milk, 1, 'g'), null);

  assert.equal(UNIT_DEFS.lb.factor, 453.59237);
  assert.equal(UNIT_DEFS.l.factor, 1000);
  assert.ok(allFoods().length >= FOODS.length);
});

test('formatQty respeta la unidad preferida', () => {
  const rice = foodById('arroz-blanco');
  assert.equal(formatQty(rice, 1500), '1.5 kg');
  assert.equal(formatQty(rice, 1500, 'kg'), '1.5 kg (1500 g)');
  assert.equal(formatQty(rice, 500, 'lb'), '1.1 lb (500 g)');
  assert.equal(formatQty(rice, 60, 'oz'), '2.12 oz (60 g)');

  const milk = foodById('leche-entera');
  assert.equal(formatQty(milk, 2000), '2 L');
  assert.equal(formatQty(milk, 750, 'l'), '0.75 L (750 ml)');
  assert.equal(formatQty(milk, 200, 'ml'), '200 ml');

  const egg = foodById('huevo');
  assert.equal(formatQty(egg, 100, 'unit'), '2 u (100 g)');
  assert.equal(formatQty(egg, 100, 'kg'), '0.1 kg (100 g)');
});

test('sanitizePantry conserva la unidad elegida y convierte a gramos', () => {
  const pantry = sanitizePantry([
    { foodId: 'arroz-blanco', grams: 500, unit: 'g' },
    { foodId: 'arroz-blanco', grams: 1000, unit: 'kg' },
    { foodId: 'huevo', grams: 100, unit: 'unit' },
    { foodId: 'huevo', grams: 50, unit: 'l' },
    { foodId: 'leche-entera', grams: 750, unit: 'l' },
  ]);

  assert.deepEqual(pantry, [
    { foodId: 'arroz-blanco', grams: 1500, unit: 'kg' },
    { foodId: 'huevo', grams: 150, unit: 'unit' },
    { foodId: 'leche-entera', grams: 750, unit: 'l' },
  ]);
});

test('ingredientes personalizados se sanean y entran en la despensa', () => {
  const custom = createCustomFood({
    name: 'Pan de yuca casero',
    category: 'Cereales y tubérculos',
    unit: 'unit',
    gramsPerUnit: 80,
    per100: { kcal: 300, protein: 5, carbs: 50, fat: 8 },
    diet: 'vegetarian',
    allergens: ['lactose', 'inventado'],
  });

  assert.equal(custom.id, 'custom-pan-de-yuca-casero');
  assert.equal(custom.gramsPerUnit, 80);
  assert.deepEqual(custom.allergens, ['lactose']);
  assert.equal(toGrams(custom, 2, 'unit'), 160);

  const duplicate = createCustomFood(
    { name: 'Pan de yuca casero', unit: 'g', per100: { kcal: 250, protein: 6, carbs: 40, fat: 6 } },
    [custom.id],
  );
  assert.notEqual(duplicate.id, custom.id);

  setCustomFoods([custom, duplicate]);
  assert.equal(customFoods().length, 2);
  assert.equal(foodById(custom.id).name, 'Pan de yuca casero');

  const pantry = sanitizePantry([{ foodId: custom.id, grams: 160, unit: 'unit' }]);
  assert.deepEqual(pantry, [{ foodId: custom.id, grams: 160, unit: 'unit' }]);

  assert.equal(sanitizeCustomFood({ name: 'X' }), null);
  assert.equal(sanitizeCustomFood({ name: 'Válido', per100: { kcal: 100, protein: 500 } }).per100.protein, 0);
  assert.equal(sanitizeCustomFood({ name: 'Sin categoría', category: 'Invención' }).category, 'Otros');

  setCustomFoods([]);
  assert.equal(foodById(custom.id), null);
});

test('recetas propias se sanean y alimentan al planificador', () => {
  const recipe = createCustomRecipe({
    name: 'Bowl de prueba',
    meal: 'lunch',
    minutes: 20,
    ingredients: [
      { foodId: 'pollo-pechuga', grams: 150 },
      { foodId: 'arroz-blanco', grams: 60 },
      { foodId: 'arroz-blanco', grams: 30 },
      { foodId: 'inventado', grams: 50 },
    ],
    steps: 'Cocina el arroz\nAsa el pollo',
  });

  assert.equal(recipe.id, 'custom-receta-bowl-de-prueba');
  assert.equal(recipe.custom, true);
  assert.deepEqual(recipe.ingredients, [
    { foodId: 'pollo-pechuga', grams: 150 },
    { foodId: 'arroz-blanco', grams: 90 },
  ]);
  assert.ok(recipeBaseMacros(recipe).kcal > 0);
  assert.equal(recipeAllowed(recipe, { diet: 'omnivore', allergies: [], dislikes: [] }), true);

  setCustomRecipes([recipe]);
  assert.equal(allRecipes().some((item) => item.id === recipe.id), true);

  assert.equal(
    createCustomRecipe({
      name: 'Sin pasos',
      meal: 'lunch',
      minutes: 10,
      ingredients: [{ foodId: 'arroz-blanco', grams: 50 }],
    }),
    null,
  );
  assert.equal(
    createCustomRecipe({
      name: 'Comida inválida',
      meal: 'brunch',
      minutes: 10,
      ingredients: [{ foodId: 'arroz-blanco', grams: 50 }],
      steps: 'Paso',
    }),
    null,
  );
  assert.equal(sanitizeCustomRecipe({ name: 'Proteína', meal: 'snack', minutes: 5, ingredients: [], steps: ['x'] }), null);

  setCustomRecipes([]);
});

test('generatePlan crea un plan de despensa cubierto y otro que compra', () => {
  const { profile, targets } = planContext();
  const fullPantry = FOODS.map((item) => ({ foodId: item.id, grams: 20000 }));

  const pantryPlan = generatePlan({
    profile,
    targets,
    pantry: fullPantry,
    seed: 9,
    startDate: TODAY,
    mode: 'pantry',
  });
  assert.equal(pantryPlan.ok, true);
  assert.equal(pantryPlan.plan.mode, 'pantry');
  assert.equal(pantryPlan.plan.mealsCovered, pantryPlan.plan.mealsTotal);
  assert.equal(pantryPlan.plan.fullyCovered, true);
  assert.deepEqual(pantryPlan.plan.shopping, []);

  const recommended = generatePlan({ profile, targets, pantry: fullPantry, seed: 9, startDate: TODAY });
  assert.equal(recommended.ok, true);
  assert.equal(recommended.plan.mode, 'recommended');
  assert.equal(recommended.plan.targets.kcal, pantryPlan.plan.targets.kcal);

  const empty = generatePlan({ profile, targets, pantry: [], seed: 9, startDate: TODAY, mode: 'pantry' });
  assert.equal(empty.plan.mealsCovered, 0);
  assert.equal(empty.plan.fullyCovered, false);
  assert.ok(empty.plan.shopping.length > 0);
  assert.ok(empty.plan.warnings.some((warning) => warning.includes('comidas')));

  const recommendedEmpty = generatePlan({ profile, targets, pantry: [], seed: 9, startDate: TODAY });
  assert.ok(recommendedEmpty.plan.warnings.some((warning) => warning.includes('despensa')));
});

test('el plan de despensa descuenta el stock disponible', () => {
  const stock = new Map([
    ['arroz-blanco', 100],
    ['pollo-pechuga', 150],
  ]);

  consumeIngredients(stock, [
    { foodId: 'arroz-blanco', grams: 60 },
    { foodId: 'pollo-pechuga', grams: 150 },
  ]);
  assert.equal(stock.get('arroz-blanco'), 40);
  assert.equal(stock.get('pollo-pechuga'), 0);

  consumeIngredients(stock, [
    { foodId: 'arroz-blanco', grams: 100 },
    { foodId: 'pollo-pechuga', grams: 50 },
  ]);
  assert.equal(stock.get('arroz-blanco'), 0);
  assert.equal(stock.get('pollo-pechuga'), 0);
  assert.equal(stock.get('huevo'), undefined);
});

test('el plan de despensa avisa de las comidas incompletas', () => {
  const { profile, targets } = planContext();
  const plan = generatePlan({
    profile,
    targets,
    pantry: [{ foodId: 'pollo-pechuga', grams: 300 }],
    seed: 15,
    startDate: TODAY,
    mode: 'pantry',
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.plan.mode, 'pantry');
  assert.ok(plan.plan.mealsCovered < plan.plan.mealsTotal);
  assert.ok(plan.plan.warnings.some((warning) => warning.includes('comidas')));
  assert.ok(plan.plan.shopping.some((item) => item.foodId === 'arroz-blanco'));
});

test('todas las recetas usan alimentos existentes y tienen macros', () => {
  for (const recipe of RECIPES) {
    const macros = recipeBaseMacros(recipe);
    assert.ok(macros.kcal > 0, `${recipe.id} sin calorías`);
    assert.equal(recipe.steps.length > 0, true);
    for (const ingredient of recipe.ingredients) {
      assert.ok(foodById(ingredient.foodId), `${recipe.id}: ${ingredient.foodId} no existe`);
    }
  }

  assert.ok(RECIPES.some((recipe) => recipe.id === 'pancakes-proteina'));
  assert.ok(RECIPES.some((recipe) => recipe.id === 'salmon-quinoa-esparragos'));
});

/* ------------------------------------------------------------------ */
/* Compatibilidad del guardado                                         */
/* ------------------------------------------------------------------ */

test('createGame incluye cuerpo, despensa y nutrición por defecto', () => {
  const game = createGame('Tester', 'fighter');
  assert.equal(game.body.heightCm, null);
  assert.deepEqual(game.body.entries, []);
  assert.equal(game.body.goal.type, 'maintain');
  assert.deepEqual(game.pantry, []);
  assert.equal(game.nutrition.profile.mealsPerDay, 4);
  assert.equal(game.nutrition.plan, null);
  assert.equal(game.meta.bodyRange, 90);
});

test('hydrateGame completa partidas antiguas sin migración', () => {
  const legacy = {
    player: { name: 'Viejo', class: 'fighter', stats: { str: 12 } },
    quests: [],
    settings: {},
    meta: {},
  };
  const game = hydrateGame(legacy);
  assert.equal(game.player.name, 'Viejo');
  assert.equal(game.body.heightCm, null);
  assert.deepEqual(game.body.entries, []);
  assert.deepEqual(game.pantry, []);
  assert.equal(game.nutrition.profile.diet, 'omnivore');
  assert.equal(game.nutrition.plan, null);
});

test('hydrateGame sanea cuerpo, despensa, perfil y plan', () => {
  const raw = {
    player: { name: 'Tester' },
    body: {
      heightCm: 999,
      goal: { type: 'lose', targetWeightKg: 75, rateKgPerWeek: 0.5 },
      entries: [
        { date: '2026-12-12', weightKg: 80 },
        { date: '2026-12-12', weightKg: 79.5 },
        { date: 'mal', weightKg: 70 },
      ],
    },
    pantry: [
      { foodId: 'arroz-blanco', grams: 500 },
      { foodId: 'inexistente', grams: 100 },
    ],
    nutrition: {
      profile: { diet: 'vegano', age: 200, allergies: ['gluten', 'inventada'] },
      plan: { days: [] },
    },
  };
  const game = hydrateGame(raw);
  assert.equal(game.body.heightCm, 250);
  assert.equal(game.body.entries.length, 1);
  assert.equal(game.body.entries[0].weightKg, 79.5);
  assert.deepEqual(game.pantry, [{ foodId: 'arroz-blanco', grams: 500 }]);
  assert.equal(game.nutrition.profile.diet, 'omnivore');
  assert.equal(game.nutrition.profile.age, 30);
  assert.deepEqual(game.nutrition.profile.allergies, ['gluten']);
  assert.deepEqual(game.nutrition.plan, { days: [] });
});

test('hydrateGame conserva los dos planes, la vista y los ingredientes propios', () => {
  const custom = sanitizeCustomFood({
    name: 'Yogur casero',
    category: 'Lácteos y alternativas',
    unit: 'g',
    per100: { kcal: 60, protein: 5, carbs: 4, fat: 2 },
  });
  const recipe = sanitizeCustomRecipe({
    name: 'Yogur con avena',
    meal: 'breakfast',
    minutes: 5,
    ingredients: [
      { foodId: 'yogur-griego', grams: 170 },
      { foodId: 'avena', grams: 40 },
    ],
    steps: ['Mezcla todo'],
  });
  const plan = { days: [], mode: 'pantry', totals: { kcal: 0 } };

  const game = hydrateGame({
    player: { name: 'Tester' },
    nutrition: {
      plan,
      pantryPlan: plan,
      view: 'pantry',
      customFoods: [custom],
      customRecipes: [recipe],
    },
  });

  assert.equal(game.nutrition.view, 'pantry');
  assert.deepEqual(game.nutrition.plan, plan);
  assert.deepEqual(game.nutrition.pantryPlan, plan);
  assert.equal(game.nutrition.customFoods.length, 1);
  assert.equal(foodById(custom.id).name, 'Yogur casero');
  assert.equal(allRecipes().some((item) => item.id === recipe.id), true);

  const fallback = hydrateGame({ player: {}, nutrition: { view: 'otra' } });
  assert.equal(fallback.nutrition.view, 'recommended');
  assert.deepEqual(fallback.nutrition.customFoods, []);
  assert.deepEqual(fallback.nutrition.customRecipes, []);

  setCustomFoods([]);
  setCustomRecipes([]);
});

test('hydrateGame sanea un objetivo inválido sin romper la partida', () => {
  const raw = {
    player: { name: 'Tester' },
    body: {
      goal: { type: 'explode', targetWeightKg: 999, rateKgPerWeek: 5 },
      entries: [],
    },
  };
  const game = hydrateGame(raw);
  assert.deepEqual(game.body.goal, {
    type: 'maintain',
    targetWeightKg: null,
    rateKgPerWeek: 0.5,
  });

  const valid = hydrateGame({
    player: { name: 'Tester' },
    body: { goal: { type: 'gain', targetWeightKg: 82.44, rateKgPerWeek: 0.25 } },
  });
  assert.deepEqual(valid.body.goal, {
    type: 'gain',
    targetWeightKg: 82.4,
    rateKgPerWeek: 0.25,
  });
});
