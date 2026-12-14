// Pantalla NUTRICIÓN: perfil, despensa, objetivos y plan semanal.

import {
  ACTIVITY_LEVELS,
  ALLERGENS,
  DIETS,
  SLOT_LABELS,
  nutritionSummary,
} from './nutrition.js';
import {
  FOOD_CATEGORIES,
  UNIT_DEFS,
  customFoods,
  defaultUnitForFood,
  foodById,
  foodsByCategory,
  formatQty,
  pantryMap,
  toGrams,
  unitsForFood,
} from './foods.js';
import { customRecipes } from './recipes.js';
import { isPlanStale } from './planner.js';
import { dateKey, esc, formatDayShort, formatNumber } from './util.js';

function warningsHTML(warnings) {
  if (!warnings || !warnings.length) return '';
  return `<div class="notice warn"><ul class="notice-list">${warnings
    .map((warning) => `<li>${esc(warning)}</li>`)
    .join('')}</ul></div>`;
}

function targetHTML(summary) {
  if (!summary.ready) {
    return `<div class="settings-body">
      ${warningsHTML(summary.warnings)}
      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="nav" data-screen="body">IR A CUERPO</button>
      </div>
    </div>`;
  }

  const target = summary.target;
  const macros = summary.macros;

  return `<div class="nutrition-head">
      <div>
        <span class="summary-label">CALORÍAS OBJETIVO</span>
        <b class="nutrition-kcal">${formatNumber(target.kcal)} <small>kcal/día</small></b>
      </div>
      <div class="nutrition-side">
        <div><span>BMR</span><b>${formatNumber(target.bmr)}</b></div>
        <div><span>TDEE</span><b>${formatNumber(target.tdee)}</b></div>
        <div><span>IMC</span><b>${formatNumber(summary.bmi)} · ${esc(summary.bmiCategory.name)}</b></div>
      </div>
    </div>

    <div class="macro-grid">
      <div class="macro-cell"><span>PROTEÍNA</span><b>${formatNumber(macros.protein)} g</b></div>
      <div class="macro-cell"><span>CARBOHIDRATOS</span><b>${formatNumber(macros.carbs)} g</b></div>
      <div class="macro-cell"><span>GRASAS</span><b>${formatNumber(macros.fat)} g</b></div>
      <div class="macro-cell"><span>AJUSTE</span><b>${target.adjust > 0 ? '+' : ''}${formatNumber(target.adjust)}</b></div>
    </div>

    ${warningsHTML(summary.warnings)}`;
}

export function nutritionProfileHTML(profile) {
  const allergies = new Set(profile.allergies || []);

  return `<div class="settings-body">
      <div class="form-grid">
        <label class="field">
          <span class="field-label">SEXO</span>
          <select id="profile-sex" class="select">
            <option value="male"${profile.sex === 'male' ? ' selected' : ''}>Hombre</option>
            <option value="female"${profile.sex === 'female' ? ' selected' : ''}>Mujer</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">EDAD</span>
          <input id="profile-age" class="input" type="number" min="14" max="100" step="1" value="${profile.age ?? 30}">
        </label>
        <label class="field span-2">
          <span class="field-label">ACTIVIDAD</span>
          <select id="profile-activity" class="select">
            ${Object.values(ACTIVITY_LEVELS)
              .map(
                (item) =>
                  `<option value="${item.id}"${profile.activity === item.id ? ' selected' : ''}>${esc(item.name)} — ${esc(item.desc)}</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">DIETA</span>
          <select id="profile-diet" class="select">
            ${Object.values(DIETS)
              .map(
                (item) =>
                  `<option value="${item.id}"${profile.diet === item.id ? ' selected' : ''}>${esc(item.name)}</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">COMIDAS AL DÍA</span>
          <select id="profile-meals" class="select">
            ${[3, 4, 5]
              .map(
                (value) =>
                  `<option value="${value}"${Number(profile.mealsPerDay) === value ? ' selected' : ''}>${value} comidas</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">TIEMPO MÁX. DE COCINA</span>
          <select id="profile-cook" class="select">
            ${[15, 20, 30, 45, 60]
              .map(
                (value) =>
                  `<option value="${value}"${Number(profile.maxCookMinutes) === value ? ' selected' : ''}>${value} min</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field span-2">
          <span class="field-label">ALIMENTOS QUE NO TE GUSTAN · SEPARADOS POR COMA</span>
          <input id="profile-dislikes" class="input" type="text" value="${esc((profile.dislikes || []).join(', '))}" placeholder="cilantro, hígado, mariscos">
        </label>
      </div>

      <div class="field">
        <span class="field-label">ALERGIAS E INTOLERANCIAS</span>
        <div class="chip-grid">
          ${ALLERGENS.map(
            (item) =>
              `<label class="chip${allergies.has(item.id) ? ' selected' : ''}">
                <input type="checkbox" name="allergen" value="${item.id}"${allergies.has(item.id) ? ' checked' : ''}>
                <span>${esc(item.name)}</span>
              </label>`,
          ).join('')}
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="save-profile">GUARDAR PERFIL</button>
        <span class="hint">Si cambias dieta o alergias, el plan actual se invalida.</span>
      </div>
    </div>`;
}

function foodOption(item) {
  const unit =
    item.unit === 'unit'
      ? `1 u ≈ ${item.gramsPerUnit || 100} g`
      : item.unit === 'ml'
        ? 'ml'
        : 'g';
  return `${esc(item.name)} · ${unit}`;
}

function unitOptionLabel(unitId) {
  const unit = UNIT_DEFS[unitId];
  if (!unit) return '';
  return unit.kind === 'count' ? 'unidades (u)' : `${unit.name} (${unit.short})`;
}

export function pantryUnitOptionsHTML(foodId, selected = null) {
  const item = foodById(foodId);
  const current = selected || defaultUnitForFood(item);
  return unitsForFood(item)
    .map(
      (unitId) =>
        `<option value="${unitId}"${unitId === current ? ' selected' : ''}>${esc(unitOptionLabel(unitId))}</option>`,
    )
    .join('');
}

function customFoodFormHTML() {
  const categoryOptions = FOOD_CATEGORIES.map(
    (category) => `<option value="${esc(category)}">${esc(category)}</option>`,
  ).join('');

  return `<details class="custom-block">
    <summary>＋ AÑADIR INGREDIENTE PERSONALIZADO</summary>
    <div class="settings-body">
      <div class="form-grid">
        <label class="field span-2">
          <span class="field-label">NOMBRE</span>
          <input id="new-food-name" class="input" type="text" maxlength="48" placeholder="Ej.: proteína vegetal, queso local, pan casero">
        </label>
        <label class="field">
          <span class="field-label">CATEGORÍA</span>
          <select id="new-food-category" class="select">${categoryOptions}</select>
        </label>
        <label class="field">
          <span class="field-label">UNIDAD BASE</span>
          <select id="new-food-unit" class="select">
            <option value="g">Gramos (g)</option>
            <option value="ml">Mililitros (ml)</option>
            <option value="unit">Unidades (u)</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">GRAMOS POR UNIDAD</span>
          <input id="new-food-grams-unit" class="input" type="number" min="1" max="2000" step="0.1" value="100" disabled>
        </label>
        <label class="field">
          <span class="field-label">DIETA COMPATIBLE</span>
          <select id="new-food-diet" class="select">
            ${Object.values(DIETS)
              .map((item) => `<option value="${item.id}"${item.id === 'omnivore' ? ' selected' : ''}>${esc(item.name)}</option>`)
              .join('')}
          </select>
        </label>
        <label class="field"><span class="field-label">KCAL / 100</span><input id="new-food-kcal" class="input" type="number" min="0" max="900" step="0.1" value="0"></label>
        <label class="field"><span class="field-label">PROTEÍNA / 100</span><input id="new-food-protein" class="input" type="number" min="0" max="100" step="0.1" value="0"></label>
        <label class="field"><span class="field-label">CARBOS / 100</span><input id="new-food-carbs" class="input" type="number" min="0" max="100" step="0.1" value="0"></label>
        <label class="field"><span class="field-label">GRASAS / 100</span><input id="new-food-fat" class="input" type="number" min="0" max="100" step="0.1" value="0"></label>
      </div>

      <div class="field">
        <span class="field-label">ALÉRGENOS</span>
        <div class="chip-grid">
          ${ALLERGENS.map(
            (item) =>
              `<label class="chip"><input type="checkbox" name="new-food-allergen" value="${item.id}"><span>${esc(item.name)}</span></label>`,
          ).join('')}
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="add-custom-food">GUARDAR INGREDIENTE</button>
        <span class="hint">Se guarda en tu navegador y se puede usar en la despensa y en tus recetas.</span>
      </div>
    </div>
  </details>`;
}

function customFoodListHTML() {
  const foods = customFoods();
  if (!foods.length) return '';

  return `<div class="custom-list">
    <h4>MIS INGREDIENTES</h4>
    <ul>
      ${foods
        .map((item) => {
          const per = item.per100;
          return `<li class="custom-row">
            <span class="custom-main"><b>${esc(item.name)}</b><small>${esc(item.category)} · ${formatNumber(per.kcal)} kcal · P ${formatNumber(per.protein)} · C ${formatNumber(per.carbs)} · G ${formatNumber(per.fat)} por 100 ${item.unit === 'ml' ? 'ml' : item.unit === 'unit' ? 'g' : 'g'}</small></span>
            <button type="button" class="icon-btn" data-action="remove-custom-food" data-food="${esc(item.id)}" aria-label="Eliminar ${esc(item.name)}">✕</button>
          </li>`;
        })
        .join('')}
    </ul>
  </div>`;
}

export function recipeIngredientRowHTML(index = 0) {
  const first = foodsByCategory()[0]?.[1]?.[0] || null;
  return `<div class="recipe-row" data-row="${index}">
    <select class="select recipe-food" aria-label="Ingrediente">
      ${foodsByCategory()
        .map(
          ([category, foods]) =>
            `<optgroup label="${esc(category)}">${foods
              .map((item) => `<option value="${item.id}">${esc(item.name)}</option>`)
              .join('')}</optgroup>`,
        )
        .join('')}
    </select>
    <input class="input recipe-qty" type="number" min="0.1" step="0.1" value="100" aria-label="Cantidad">
    <select class="select recipe-unit" aria-label="Unidad">${pantryUnitOptionsHTML(first?.id || '', null)}</select>
    <button type="button" class="icon-btn" data-action="remove-recipe-row" aria-label="Quitar ingrediente">✕</button>
  </div>`;
}

function customRecipeFormHTML() {
  return `<details class="custom-block">
    <summary>＋ CREAR RECETA PROPIA</summary>
    <div class="settings-body">
      <div class="form-grid">
        <label class="field span-2">
          <span class="field-label">NOMBRE DE LA RECETA</span>
          <input id="new-recipe-name" class="input" type="text" maxlength="60" placeholder="Ej.: bowl de pavo con camote">
        </label>
        <label class="field">
          <span class="field-label">COMIDA</span>
          <select id="new-recipe-meal" class="select">
            ${Object.entries(SLOT_LABELS)
              .map(([id, label]) => `<option value="${id}">${esc(label)}</option>`)
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">MINUTOS</span>
          <input id="new-recipe-minutes" class="input" type="number" min="3" max="180" step="1" value="20">
        </label>
      </div>

      <div class="field">
        <span class="field-label">INGREDIENTES</span>
        <div id="recipe-rows" class="recipe-rows">${recipeIngredientRowHTML(0)}${recipeIngredientRowHTML(1)}</div>
        <div class="form-actions"><button type="button" class="btn btn-ghost btn-xs" data-action="add-recipe-row">＋ AÑADIR INGREDIENTE</button></div>
      </div>

      <label class="field">
        <span class="field-label">PREPARACIÓN · UNA LÍNEA POR PASO</span>
        <textarea id="new-recipe-steps" class="input textarea" rows="3" placeholder="Cocina el arroz.&#10;Asa el pavo y monta el bowl."></textarea>
      </label>

      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="add-custom-recipe">GUARDAR RECETA</button>
        <span class="hint">La receta se añade al planificador con tu dieta, alergias y tiempos.</span>
      </div>
    </div>
  </details>`;
}

function customRecipeListHTML() {
  const recipes = customRecipes();
  if (!recipes.length) return '';

  return `<div class="custom-list">
    <h4>MIS RECETAS</h4>
    <ul>
      ${recipes
        .map(
          (recipe) => `<li class="custom-row">
            <span class="custom-main"><b>${esc(recipe.name)}</b><small>${esc(SLOT_LABELS[recipe.meal] || recipe.meal)} · ${recipe.minutes} min · ${recipe.ingredients.length} ingredientes</small></span>
            <button type="button" class="icon-btn" data-action="remove-custom-recipe" data-recipe="${esc(recipe.id)}" aria-label="Eliminar ${esc(recipe.name)}">✕</button>
          </li>`,
        )
        .join('')}
    </ul>
  </div>`;
}

export function nutritionPantryHTML(game) {
  const items = game.pantry || [];
  const firstFood = foodsByCategory()[0]?.[1]?.[0] || null;
  const rows = items
    .map((entry) => {
      const item = foodById(entry.foodId);
      if (!item) return '';

      return `<li class="pantry-item">
        <span class="pantry-name">${esc(item.name)}${item.id.startsWith('custom-') ? ' <small class="tag">propio</small>' : ''}</span>
        <span class="pantry-qty">${esc(formatQty(item, entry.grams, entry.unit || null))}</span>
        <button type="button" class="icon-btn" data-action="remove-pantry" data-food="${esc(entry.foodId)}" aria-label="Quitar ${esc(item.name)}">✕</button>
      </li>`;
    })
    .join('');

  return `<div class="settings-body">
      <div class="pantry-form">
        <label class="field">
          <span class="field-label">ALIMENTO</span>
          <select id="pantry-food" class="select">
            ${foodsByCategory()
              .map(
                ([category, foods]) =>
                  `<optgroup label="${esc(category)}">${foods
                    .map((item) => `<option value="${item.id}">${foodOption(item)}</option>`)
                    .join('')}</optgroup>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">CANTIDAD</span>
          <input id="pantry-qty" class="input" type="number" min="0.1" step="0.1" value="500">
        </label>
        <label class="field">
          <span class="field-label">UNIDAD</span>
          <select id="pantry-unit" class="select">${pantryUnitOptionsHTML(firstFood?.id || '', null)}</select>
        </label>
        <button type="button" class="btn btn-primary" data-action="add-pantry">AÑADIR</button>
      </div>
      <p class="hint">Elige la unidad que uses en casa: g, kg, lb, oz, ml, L o unidades. La despensa guarda el equivalente en gramos para calcular el plan.</p>

      ${items.length ? `<ul class="pantry-list">${rows}</ul>` : '<p class="empty">Tu despensa está vacía. Añade lo que tengas en casa para que el plan lo aproveche.</p>'}
      ${customFoodListHTML()}
      ${customFoodFormHTML()}
      ${items.length ? `<div class="form-actions"><button type="button" class="btn btn-danger" data-action="clear-pantry">VACIAR DESPENSA</button></div>` : ''}
    </div>`;
}

function ingredientHTML(ingredient, pMap) {
  const item = foodById(ingredient.foodId);
  const have = pMap.get(ingredient.foodId) || 0;
  const state = have >= ingredient.grams ? 'pantry-ok' : have > 0 ? 'pantry-partial' : 'pantry-missing';
  const title = have > 0 ? `Tienes ${formatQty(item, have)}` : 'No está en tu despensa';

  return `<span class="ingredient ${state}" title="${esc(title)}">${esc(item ? item.name : ingredient.foodId)} · ${esc(formatQty(item, ingredient.grams))}</span>`;
}

function mealHTML(meal, dayIndex, mealIndex, pMap, mode = 'recommended') {
  const ingredients = meal.ingredients.map((ingredient) => ingredientHTML(ingredient, pMap)).join('');
  const scale = Number(meal.scale) || 1;
  const scaleLabel = Math.abs(scale - 1) > 0.05 ? ` <span class="scale-note">porción ×${String(scale).replace('.', ',')}</span>` : '';
  const match = Number(meal.pantryMatch);
  const badge =
    Number.isFinite(match) && match < 100
      ? `<span class="meal-badge warn">despensa ${match}%</span>`
      : '';

  return `<div class="meal">
    <div class="meal-head">
      <div class="meal-main">
        <span class="meal-slot">${esc(SLOT_LABELS[meal.slot] || meal.slot)}</span>
        <div class="meal-name">${esc(meal.name)}${scaleLabel}${badge}</div>
        <div class="meal-meta">${meal.minutes} min · ${formatNumber(meal.macros.kcal)} kcal · P ${formatNumber(meal.macros.protein)} · C ${formatNumber(meal.macros.carbs)} · G ${formatNumber(meal.macros.fat)}</div>
      </div>
      <button type="button" class="btn btn-ghost btn-xs" data-action="swap-meal" data-day="${dayIndex}" data-meal="${mealIndex}" data-mode="${esc(mode)}">CAMBIAR</button>
    </div>
    <div class="meal-ingredients">${ingredients}</div>
    <details class="meal-steps">
      <summary>Ver preparación</summary>
      <ol>${meal.steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
    </details>
  </div>`;
}

function planTabsHTML(game) {
  const view = game.nutrition?.view === 'pantry' ? 'pantry' : 'recommended';
  const pantryPlan = game.nutrition?.pantryPlan || null;
  const recommended = game.nutrition?.plan || null;
  const pantryInfo = pantryPlan ? `${pantryPlan.mealsCovered}/${pantryPlan.mealsTotal} cubiertas` : 'sin generar';

  return `<div class="plan-tabs" role="tablist" aria-label="Opciones de plan">
    <button type="button" class="plan-tab${view === 'pantry' ? ' active' : ''}" data-action="plan-view" data-view="pantry" role="tab" aria-selected="${view === 'pantry'}">
      <b>CON MI DESPENSA</b><small>${esc(pantryInfo)}</small>
    </button>
    <button type="button" class="plan-tab${view === 'recommended' ? ' active' : ''}" data-action="plan-view" data-view="recommended" role="tab" aria-selected="${view === 'recommended'}">
      <b>RECOMENDADO</b><small>${recommended ? 'incluye compra' : 'sin generar'}</small>
    </button>
  </div>`;
}

export function nutritionPlanHTML(game, summary = nutritionSummary(game.nutrition?.profile || {}, game.body || {})) {
  const profile = game.nutrition?.profile || {};
  const pantry = game.pantry || [];
  const view = game.nutrition?.view === 'pantry' ? 'pantry' : 'recommended';
  const plan = view === 'pantry' ? game.nutrition?.pantryPlan : game.nutrition?.plan;
  const tabs = planTabsHTML(game);

  if (!plan) {
    const label = view === 'pantry' ? 'un plan usando solo tu despensa' : 'un plan recomendado con lista de compra';
    return `${tabs}
      <div class="settings-body plan-empty">
        <p>El nutricionista puede generar <b>dos opciones de 7 días</b>: una apegada a lo que ya tienes y otra con recomendaciones de compra.</p>
        <p class="dim small">Estás viendo: <b>${esc(label)}</b>. Pulsa generar para crear ambas.</p>
        <div class="form-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="generate-plan"${summary.ready ? '' : ' disabled'}>GENERAR 2 PLANES DE 7 DÍAS</button>
          ${summary.ready ? '' : '<span class="hint">Completa peso y altura en CUERPO para calcular tus objetivos.</span>'}
        </div>
      </div>`;
  }

  const stale =
    isPlanStale(plan, profile, pantry) ||
    (summary.ready && Math.abs(summary.target.kcal - plan.targets.kcal) > 50);
  const pMap = pantryMap(pantry);
  const mode = plan.mode || view;
  const days = plan.days
    .map(
      (day, dayIndex) => `<details class="plan-day"${dayIndex === 0 ? ' open' : ''}>
        <summary>
          <span>DÍA ${dayIndex + 1} · ${esc(formatDayShort(day.date))}</span>
          <span class="day-kcal">${formatNumber(day.totals.kcal)} kcal · ${formatNumber(day.totals.protein)} g P</span>
        </summary>
        ${day.meals.map((meal, mealIndex) => mealHTML(meal, dayIndex, mealIndex, pMap, mode)).join('')}
      </details>`,
    )
    .join('');

  const coverageLabel =
    mode === 'pantry'
      ? `${plan.mealsCovered}/${plan.mealsTotal} comidas 100 % cubiertas`
      : `${plan.pantryCoverage}% de la despensa`;

  return `<div class="plan-content">
    ${tabs}

    <div class="plan-toolbar">
      <div class="plan-summary">
        <div class="macro-cell"><span>MEDIA KCAL</span><b>${formatNumber(plan.totals.kcal)}</b><small>meta ${formatNumber(plan.targets.kcal)}</small></div>
        <div class="macro-cell"><span>PROTEÍNA</span><b>${formatNumber(plan.totals.protein)} g</b><small>meta ${formatNumber(plan.targets.protein)} g</small></div>
        <div class="macro-cell"><span>CARBOS</span><b>${formatNumber(plan.totals.carbs)} g</b><small>meta ${formatNumber(plan.targets.carbs)} g</small></div>
        <div class="macro-cell"><span>GRASAS</span><b>${formatNumber(plan.totals.fat)} g</b><small>meta ${formatNumber(plan.targets.fat)} g</small></div>
      </div>
      <button type="button" class="btn btn-primary" data-action="generate-plan">REGENERAR AMBOS</button>
    </div>

    <p class="plan-coverage dim small">${esc(coverageLabel)} · ${mode === 'pantry' ? 'sin compras si todo está cubierto' : 'prioriza tu despensa y completa con la compra'}</p>

    ${stale ? '<div class="notice warn">El perfil o la despensa cambiaron después de generar este plan. Regenera la semana para aplicarlo.</div>' : ''}
    ${warningsHTML(plan.warnings)}

    <div class="plan-days">${days}</div>
    <div class="plan-legend">
      <span><i class="dot complete"></i>En despensa</span>
      <span><i class="dot warn"></i>Parcial</span>
      <span><i class="dot failed"></i>Falta</span>
    </div>
  </div>`;
}

function shoppingHTML(plan) {
  if (!plan) {
    return '<p class="empty">Aún no hay plan. Genera las dos opciones para calcular la compra.</p>';
  }
  if (!plan.shopping.length) {
    return plan.mode === 'pantry'
      ? '<p class="empty">No falta nada: este plan usa solo los ingredientes de tu despensa.</p>'
      : '<p class="empty">No falta nada para este plan.</p>';
  }

  const groups = new Map();
  for (const item of plan.shopping) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }

  const html = [...groups.entries()]
    .map(
      ([category, items]) => `<div class="shopping-group">
        <h4>${esc(category)}</h4>
        <ul class="shopping-list">
          ${items
            .map((item) => {
              const food = foodById(item.foodId);
              const have = item.have > 0 ? `<span class="shopping-have">tienes ${esc(formatQty(food, item.have))}</span>` : '';
              return `<li class="shopping-item"><span>${esc(item.name)}</span><span class="shopping-qty">${esc(formatQty(food, item.missing))}</span><span class="shopping-have-wrap">${have}</span></li>`;
            })
            .join('')}
        </ul>
      </div>`,
    )
    .join('');

  return `<div class="shopping-body">
    <p class="dim small">${plan.mode === 'pantry' ? 'Ingredientes que faltan para completar este plan de despensa.' : `La despensa cubre el <b>${plan.pantryCoverage}%</b> de los ingredientes del plan. Esto es lo que falta para la semana.`}</p>
    ${html}
  </div>`;
}

function activeNutritionPlan(game) {
  const view = game.nutrition?.view === 'pantry' ? 'pantry' : 'recommended';
  return {
    view,
    plan: view === 'pantry' ? game.nutrition?.pantryPlan : game.nutrition?.plan,
  };
}

export function nutritionShoppingHTML(game) {
  const { plan } = activeNutritionPlan(game);
  return `<div class="settings-body">${shoppingHTML(plan)}</div>`;
}

export function nutritionRecipesHTML() {
  return `<div class="settings-body">
    <p class="dim small">Crea recetas con tus propios ingredientes. Se suman al planificador y respetan dieta, alergias y tiempo de cocina.</p>
    ${customRecipeListHTML()}
    ${customRecipeFormHTML()}
  </div>`;
}

function moduleCard(action, title, code, body, meta = '') {
  return `<button type="button" class="window module-card" data-action="${action}">
    <span class="window-bar"><span class="window-title">${esc(title)}</span><span class="window-code">${esc(code)}</span></span>
    <span class="module-body">${body}</span>
    ${meta ? `<span class="module-foot">${esc(meta)}</span>` : ''}
  </button>`;
}

export function renderNutrition(game) {
  const profile = game.nutrition?.profile || {};
  const pantry = game.pantry || [];
  const { view, plan } = activeNutritionPlan(game);
  const summary = nutritionSummary(profile, game.body || {});
  const recipes = customRecipes().length;
  const planLabel = plan
    ? `${plan.mealsCovered}/${plan.mealsTotal} comidas cubiertas`
    : 'sin generar';
  const shopping = plan ? plan.shopping.length : 0;

  return `<div class="page-head"><h1>NUTRICIÓN</h1><p class="dim">El nutricionista del Sistema: objetivos, despensa y dos planes semanales.</p></div>

    <section class="window status-window">
      <div class="window-bar"><span class="window-title">OBJETIVO NUTRICIONAL</span><span class="window-code">${summary.ready ? `${formatNumber(summary.target.kcal)} KCAL` : 'SIN DATOS'}</span></div>
      ${targetHTML(summary)}
    </section>

    <div class="module-grid module-grid-2">
      ${moduleCard(
        'open-nutrition-profile',
        'PERFIL',
        'PROFILE',
        `<span class="module-big">${profile.diet ? esc(DIETS[profile.diet]?.name || profile.diet) : 'Sin definir'}</span>
         <small>${profile.age ? `${profile.age} años · ${profile.mealsPerDay || 4} comidas` : 'Completa tus datos para calcular objetivos'}</small>`,
        'Dieta, alergias y actividad',
      )}
      ${moduleCard(
        'open-nutrition-pantry',
        'DESPENSA',
        `${pantry.length}`,
        `<span class="module-big">${pantry.length}</span><small>alimento${pantry.length === 1 ? '' : 's'} registrado${pantry.length === 1 ? '' : 's'}</small>`,
        'Lo que tienes en casa',
      )}
      ${moduleCard(
        'open-nutrition-recipes',
        'MIS RECETAS',
        `${recipes}`,
        `<span class="module-big">${recipes}</span><small>receta${recipes === 1 ? '' : 's'} propia${recipes === 1 ? '' : 's'}</small>`,
        'Crea y revisa tus recetas',
      )}
      ${moduleCard(
        'open-nutrition-plan',
        'PLAN SEMANAL',
        view === 'pantry' ? 'DESPENSA' : 'RECOMENDADO',
        `<span class="module-big">${plan ? formatNumber(plan.totals.kcal) : '—'}</span><small>${esc(planLabel)}</small>`,
        'Dos opciones de 7 días',
      )}
      ${moduleCard(
        'open-nutrition-shopping',
        'LISTA DE COMPRA',
        `${shopping}`,
        `<span class="module-big">${shopping}</span><small>pendiente${shopping === 1 ? '' : 's'} para la semana</small>`,
        view === 'pantry' ? 'Según tu despensa' : 'Según el plan recomendado',
      )}
    </div>

    <p class="hint nutrition-disclaimer">Los cálculos son estimaciones orientativas basadas en fórmulas estándar y valores medios. No sustituyen el consejo de un profesional de la salud.</p>`;
}

export function readProfileForm(root) {
  const sex = root.querySelector('#profile-sex');
  const age = root.querySelector('#profile-age');
  const activity = root.querySelector('#profile-activity');
  const diet = root.querySelector('#profile-diet');
  const meals = root.querySelector('#profile-meals');
  const cook = root.querySelector('#profile-cook');
  const dislikes = root.querySelector('#profile-dislikes');
  if (!sex || !age || !activity || !diet || !meals || !cook || !dislikes) return null;

  const ageValue = Number(age.value);
  if (!Number.isFinite(ageValue) || ageValue < 14 || ageValue > 100) return null;

  const allergies = [...root.querySelectorAll('input[name="allergen"]:checked')].map((input) => input.value);

  return {
    sex: sex.value === 'female' ? 'female' : 'male',
    age: Math.round(ageValue),
    activity: ACTIVITY_LEVELS[activity.value] ? activity.value : 'light',
    diet: DIETS[diet.value] ? diet.value : 'omnivore',
    mealsPerDay: [3, 4, 5].includes(Number(meals.value)) ? Number(meals.value) : 4,
    maxCookMinutes: Number(cook.value) || 30,
    allergies,
    dislikes: dislikes.value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12),
    updatedAt: Date.now(),
  };
}

export function readPantryForm(root) {
  const select = root.querySelector('#pantry-food');
  const input = root.querySelector('#pantry-qty');
  const unitSelect = root.querySelector('#pantry-unit');
  if (!select || !input) return null;

  const item = foodById(select.value);
  const quantity = Number(input.value);
  const unit = unitSelect?.value || defaultUnitForFood(item);
  if (!item || !Number.isFinite(quantity) || quantity <= 0) return null;

  const grams = toGrams(item, quantity, unit);
  if (!grams) return null;

  return { foodId: item.id, grams: Math.round(grams * 10) / 10, unit };
}

export function readCustomFoodForm(root) {
  const name = root.querySelector('#new-food-name');
  const category = root.querySelector('#new-food-category');
  const unit = root.querySelector('#new-food-unit');
  if (!name || !category || !unit) return null;

  const number = (id) => Number(root.querySelector(id)?.value);
  const allergens = [...root.querySelectorAll('input[name="new-food-allergen"]:checked')].map(
    (input) => input.value,
  );

  return {
    name: name.value,
    category: category.value,
    unit: unit.value,
    gramsPerUnit: number('#new-food-grams-unit'),
    per100: {
      kcal: number('#new-food-kcal'),
      protein: number('#new-food-protein'),
      carbs: number('#new-food-carbs'),
      fat: number('#new-food-fat'),
    },
    diet: root.querySelector('#new-food-diet')?.value || 'omnivore',
    allergens,
  };
}

export function readCustomRecipeForm(root) {
  const name = root.querySelector('#new-recipe-name');
  const meal = root.querySelector('#new-recipe-meal');
  const minutes = root.querySelector('#new-recipe-minutes');
  const steps = root.querySelector('#new-recipe-steps');
  if (!name || !meal || !minutes || !steps) return null;

  const ingredients = [];
  for (const row of root.querySelectorAll('#recipe-rows .recipe-row')) {
    const item = foodById(row.querySelector('.recipe-food')?.value);
    const quantity = Number(row.querySelector('.recipe-qty')?.value);
    const unit = row.querySelector('.recipe-unit')?.value;
    const grams = toGrams(item, quantity, unit);
    if (item && grams) ingredients.push({ foodId: item.id, grams });
  }

  return {
    name: name.value,
    meal: meal.value,
    minutes: Number(minutes.value),
    steps: steps.value
      .split('\n')
      .map((step) => step.trim())
      .filter(Boolean),
    ingredients,
  };
}
