// Base local de alimentos con macros por 100 g/ml y metadatos de dieta/alérgenos.

import { round1 } from './util.js';

export const FOOD_CATEGORIES = [
  'Cereales y tubérculos',
  'Proteínas',
  'Lácteos y alternativas',
  'Verduras',
  'Frutas',
  'Grasas y semillas',
  'Legumbres',
  'Otros',
];

export const DIET_RANK = { vegan: 0, vegetarian: 1, omnivore: 2 };

// Unidades de registro. Los alimentos guardan gramos internamente; estas
// definiciones permiten entrar y mostrar lb, kg, L, unidades, etc.
export const UNIT_DEFS = {
  g: { id: 'g', name: 'gramos', short: 'g', kind: 'mass', factor: 1 },
  kg: { id: 'kg', name: 'kilogramos', short: 'kg', kind: 'mass', factor: 1000 },
  lb: { id: 'lb', name: 'libras', short: 'lb', kind: 'mass', factor: 453.59237 },
  oz: { id: 'oz', name: 'onzas', short: 'oz', kind: 'mass', factor: 28.349523125 },
  ml: { id: 'ml', name: 'mililitros', short: 'ml', kind: 'volume', factor: 1 },
  l: { id: 'l', name: 'litros', short: 'L', kind: 'volume', factor: 1000 },
  unit: { id: 'unit', name: 'unidades', short: 'u', kind: 'count', factor: null },
};

const CUSTOM_FOODS = new Map();

function food(id, name, category, unit, kcal, protein, carbs, fat, diet = 'vegan', allergens = [], gramsPerUnit = null) {
  return {
    id,
    name,
    category,
    unit,
    per100: { kcal, protein, carbs, fat },
    diet,
    allergens,
    ...(gramsPerUnit ? { gramsPerUnit } : {}),
  };
}

export const FOODS = [
  // Cereales y tubérculos
  food('arroz-blanco', 'Arroz blanco (crudo)', 'Cereales y tubérculos', 'g', 360, 7, 79, 0.7),
  food('arroz-integral', 'Arroz integral (crudo)', 'Cereales y tubérculos', 'g', 350, 7.5, 73, 2.7),
  food('avena', 'Avena en hojuelas', 'Cereales y tubérculos', 'g', 380, 13, 67, 7),
  food('quinoa', 'Quinoa (cruda)', 'Cereales y tubérculos', 'g', 368, 14, 64, 6),
  food('pasta-integral', 'Pasta integral (cruda)', 'Cereales y tubérculos', 'g', 350, 13, 68, 2.5, 'vegan', ['gluten']),
  food('pan-integral', 'Pan integral', 'Cereales y tubérculos', 'g', 250, 9, 45, 4, 'vegan', ['gluten']),
  food('tortilla-trigo', 'Tortilla de trigo', 'Cereales y tubérculos', 'g', 300, 8, 50, 7, 'vegan', ['gluten']),
  food('tortilla-maiz', 'Tortilla de maíz', 'Cereales y tubérculos', 'g', 218, 6, 45, 2.8),
  food('arepa-maiz', 'Arepa de maíz', 'Cereales y tubérculos', 'g', 220, 5, 45, 2.5),
  food('papa', 'Papa', 'Cereales y tubérculos', 'g', 77, 2, 17, 0.1),
  food('yuca', 'Yuca', 'Cereales y tubérculos', 'g', 160, 1.4, 38, 0.3),
  food('camote', 'Camote', 'Cereales y tubérculos', 'g', 86, 1.6, 20, 0.1),
  food('platano-verde', 'Plátano verde', 'Cereales y tubérculos', 'g', 122, 1.3, 32, 0.4),
  food('maiz-tierno', 'Maíz tierno', 'Cereales y tubérculos', 'g', 86, 3.3, 19, 1.4),
  food('granola', 'Granola', 'Cereales y tubérculos', 'g', 450, 10, 64, 18, 'vegan', ['nuts']),

  // Proteínas
  food('pollo-pechuga', 'Pechuga de pollo', 'Proteínas', 'g', 165, 31, 0, 3.6, 'omnivore'),
  food('pollo-muslo', 'Muslo de pollo', 'Proteínas', 'g', 209, 26, 0, 11, 'omnivore'),
  food('pavo', 'Pechuga de pavo', 'Proteínas', 'g', 135, 29, 0, 1.7, 'omnivore'),
  food('carne-res-magra', 'Carne de res magra', 'Proteínas', 'g', 250, 26, 0, 15, 'omnivore'),
  food('carne-cerdo-magra', 'Carne de cerdo magra', 'Proteínas', 'g', 242, 27, 0, 14, 'omnivore'),
  food('huevo', 'Huevo', 'Proteínas', 'unit', 143, 12.6, 1.1, 9.5, 'vegetarian', ['egg'], 50),
  food('clara-huevo', 'Clara de huevo', 'Proteínas', 'g', 52, 11, 0.7, 0.2, 'vegetarian', ['egg']),
  food('atun', 'Atún en agua', 'Proteínas', 'g', 116, 26, 0, 1, 'omnivore', ['fish']),
  food('sardinas', 'Sardinas en agua', 'Proteínas', 'g', 208, 25, 0, 11, 'omnivore', ['fish']),
  food('pescado-blanco', 'Pescado blanco', 'Proteínas', 'g', 90, 19, 0, 1.2, 'omnivore', ['fish']),
  food('salmon', 'Salmón', 'Proteínas', 'g', 208, 20, 0, 13, 'omnivore', ['fish']),
  food('camaron', 'Camarón', 'Proteínas', 'g', 99, 24, 0.2, 0.3, 'omnivore', ['shellfish']),
  food('tofu', 'Tofu firme', 'Proteínas', 'g', 76, 8, 1.9, 4.8, 'vegan', ['soy']),
  food('tempeh', 'Tempeh', 'Proteínas', 'g', 192, 20, 8, 11, 'vegan', ['soy']),
  food('seitan', 'Seitán', 'Proteínas', 'g', 141, 25, 4, 2, 'vegan', ['gluten']),
  food('proteina-whey', 'Proteína de suero en polvo', 'Proteínas', 'g', 400, 80, 8, 6, 'vegetarian', ['lactose']),

  // Lácteos y alternativas
  food('leche-entera', 'Leche entera', 'Lácteos y alternativas', 'ml', 61, 3.2, 4.8, 3.3, 'vegetarian', ['lactose']),
  food('leche-descremada', 'Leche descremada', 'Lácteos y alternativas', 'ml', 34, 3.4, 5, 0.1, 'vegetarian', ['lactose']),
  food('yogur-natural', 'Yogur natural', 'Lácteos y alternativas', 'g', 59, 10, 3.6, 0.4, 'vegetarian', ['lactose']),
  food('yogur-griego', 'Yogur griego', 'Lácteos y alternativas', 'g', 97, 9, 3.9, 5, 'vegetarian', ['lactose']),
  food('queso-fresco', 'Queso fresco', 'Lácteos y alternativas', 'g', 264, 18, 4, 20, 'vegetarian', ['lactose']),
  food('queso-cottage', 'Queso cottage', 'Lácteos y alternativas', 'g', 98, 11, 3.4, 4.3, 'vegetarian', ['lactose']),
  food('requeson', 'Requesón', 'Lácteos y alternativas', 'g', 98, 11, 3.4, 4.3, 'vegetarian', ['lactose']),
  food('leche-soja', 'Leche de soya', 'Lácteos y alternativas', 'ml', 54, 3.3, 2.5, 1.8, 'vegan', ['soy']),
  food('bebida-almendra', 'Bebida de almendra', 'Lácteos y alternativas', 'ml', 24, 0.6, 1.5, 1.8, 'vegan', ['nuts']),

  // Verduras
  food('tomate', 'Tomate', 'Verduras', 'g', 18, 0.9, 3.9, 0.2),
  food('lechuga', 'Lechuga', 'Verduras', 'g', 15, 1.4, 2.9, 0.2),
  food('espinaca', 'Espinaca', 'Verduras', 'g', 23, 2.9, 3.6, 0.4),
  food('brocoli', 'Brócoli', 'Verduras', 'g', 34, 2.8, 7, 0.4),
  food('zanahoria', 'Zanahoria', 'Verduras', 'g', 41, 0.9, 10, 0.2),
  food('cebolla', 'Cebolla', 'Verduras', 'g', 40, 1.1, 9, 0.1),
  food('pimiento', 'Pimiento', 'Verduras', 'g', 31, 1, 6, 0.3),
  food('calabacin', 'Calabacín', 'Verduras', 'g', 17, 1.2, 3.1, 0.3),
  food('zapallo', 'Zapallo', 'Verduras', 'g', 26, 1, 6.5, 0.1),
  food('pepino', 'Pepino', 'Verduras', 'g', 15, 0.7, 3.6, 0.1),
  food('champinon', 'Champiñón', 'Verduras', 'g', 22, 3.1, 3.3, 0.3),
  food('apio', 'Apio', 'Verduras', 'g', 16, 0.7, 3, 0.2),
  food('coliflor', 'Coliflor', 'Verduras', 'g', 25, 1.9, 5, 0.3),
  food('ejote', 'Ejote', 'Verduras', 'g', 31, 1.8, 7, 0.2),
  food('esparragos', 'Espárragos', 'Verduras', 'g', 20, 2.2, 3.9, 0.1),
  food('cilantro', 'Cilantro', 'Verduras', 'g', 23, 2.1, 3.7, 0.5),

  // Frutas
  food('banano', 'Banano', 'Frutas', 'g', 89, 1.1, 23, 0.3),
  food('manzana', 'Manzana', 'Frutas', 'g', 52, 0.3, 14, 0.2),
  food('naranja', 'Naranja', 'Frutas', 'g', 47, 0.9, 12, 0.1),
  food('fresa', 'Fresa', 'Frutas', 'g', 32, 0.7, 7.7, 0.3),
  food('pina', 'Piña', 'Frutas', 'g', 50, 0.5, 13, 0.1),
  food('papaya', 'Papaya', 'Frutas', 'g', 43, 0.5, 11, 0.3),
  food('mango', 'Mango', 'Frutas', 'g', 60, 0.8, 15, 0.4),
  food('uvas', 'Uvas', 'Frutas', 'g', 69, 0.7, 18, 0.2),
  food('limon', 'Limón', 'Frutas', 'g', 29, 1.1, 9, 0.3),
  food('arandano', 'Arándano', 'Frutas', 'g', 57, 0.7, 14, 0.3),

  // Grasas y semillas
  food('aceite-oliva', 'Aceite de oliva', 'Grasas y semillas', 'ml', 884, 0, 0, 100),
  food('aceite-girasol', 'Aceite de girasol', 'Grasas y semillas', 'ml', 884, 0, 0, 100),
  food('aguacate', 'Aguacate', 'Grasas y semillas', 'g', 160, 2, 9, 15),
  food('mani', 'Maní', 'Grasas y semillas', 'g', 567, 26, 16, 49, 'vegan', ['peanut']),
  food('almendra', 'Almendras', 'Grasas y semillas', 'g', 579, 21, 22, 50, 'vegan', ['nuts']),
  food('nuez', 'Nueces', 'Grasas y semillas', 'g', 654, 15, 14, 65, 'vegan', ['nuts']),
  food('mantequilla-mani', 'Mantequilla de maní', 'Grasas y semillas', 'g', 588, 25, 20, 50, 'vegan', ['peanut']),
  food('chia', 'Semillas de chía', 'Grasas y semillas', 'g', 486, 17, 42, 31),

  // Legumbres
  food('lentejas', 'Lentejas (secas)', 'Legumbres', 'g', 352, 25, 63, 1.1),
  food('frejol', 'Fréjol (seco)', 'Legumbres', 'g', 333, 24, 60, 0.8),
  food('garbanzo', 'Garbanzo (seco)', 'Legumbres', 'g', 364, 19, 61, 6),
  food('edamame', 'Edamame', 'Legumbres', 'g', 121, 12, 9, 5, 'vegan', ['soy']),

  // Otros
  food('miel', 'Miel', 'Otros', 'g', 304, 0.3, 82, 0, 'vegetarian'),
  food('cacao-polvo', 'Cacao en polvo', 'Otros', 'g', 228, 20, 58, 14),
  food('hummus', 'Hummus', 'Otros', 'g', 166, 8, 14, 10, 'vegan', ['sesame']),
  food('salsa-tomate', 'Salsa de tomate', 'Otros', 'g', 29, 1.6, 5.8, 0.3),
];

export const FOOD_MAP = new Map(FOODS.map((item) => [item.id, item]));

export function foodById(id) {
  return FOOD_MAP.get(id) || CUSTOM_FOODS.get(id) || null;
}

export function customFoods() {
  return [...CUSTOM_FOODS.values()];
}

export function allFoods() {
  return [...FOODS, ...CUSTOM_FOODS.values()];
}

export function foodsByCategory() {
  const groups = new Map(FOOD_CATEGORIES.map((category) => [category, []]));
  for (const item of allFoods()) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  return [...groups.entries()].filter(([, items]) => items.length);
}

function slug(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'ingrediente';
}

function customFoodId(name, reserved = new Set()) {
  const base = `custom-${slug(name)}`;
  let id = base;
  let index = 2;
  while (FOOD_MAP.has(id) || reserved.has(id)) {
    id = `${base}-${index}`;
    index += 1;
  }
  return id;
}

export function sanitizeCustomFood(raw, reserved = new Set()) {
  if (!raw || typeof raw !== 'object') return null;

  const name = String(raw.name || '').trim().slice(0, 48);
  if (name.length < 2) return null;

  const unit = ['g', 'ml', 'unit'].includes(raw.unit) ? raw.unit : 'g';
  const category = FOOD_CATEGORIES.includes(raw.category) ? raw.category : 'Otros';
  const id =
    typeof raw.id === 'string' &&
    /^custom-[a-z0-9-]{1,60}$/.test(raw.id) &&
    !FOOD_MAP.has(raw.id) &&
    !reserved.has(raw.id)
      ? raw.id
      : customFoodId(name, reserved);

  const per100 = raw.per100 && typeof raw.per100 === 'object' ? raw.per100 : {};
  const number = (value, min, max) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= min && n <= max ? round1(n) : 0;
  };

  const gramsPerUnit = Number(raw.gramsPerUnit);
  const diet = DIET_RANK[raw.diet] !== undefined ? raw.diet : 'omnivore';
  const allergens = Array.isArray(raw.allergens)
    ? [...new Set(raw.allergens.filter((item) => ['gluten', 'lactose', 'egg', 'fish', 'shellfish', 'peanut', 'nuts', 'soy', 'sesame'].includes(item)))]
    : [];

  return {
    id,
    name,
    category,
    unit,
    per100: {
      kcal: number(per100.kcal, 0, 900),
      protein: number(per100.protein, 0, 100),
      carbs: number(per100.carbs, 0, 100),
      fat: number(per100.fat, 0, 100),
    },
    diet,
    allergens,
    ...(unit === 'unit'
      ? { gramsPerUnit: Number.isFinite(gramsPerUnit) && gramsPerUnit >= 1 && gramsPerUnit <= 2000 ? round1(gramsPerUnit) : 100 }
      : {}),
  };
}

export function sanitizeCustomFoods(raw) {
  if (!Array.isArray(raw)) return [];
  const reserved = new Set();
  const foods = [];

  for (const item of raw.slice(0, 80)) {
    const food = sanitizeCustomFood(item, reserved);
    if (!food) continue;
    reserved.add(food.id);
    foods.push(food);
  }

  return foods;
}

export function setCustomFoods(raw) {
  CUSTOM_FOODS.clear();
  for (const food of sanitizeCustomFoods(raw)) CUSTOM_FOODS.set(food.id, food);
}

export function createCustomFood(raw, extraReserved = []) {
  const reserved = new Set([...CUSTOM_FOODS.keys(), ...FOOD_MAP.keys(), ...extraReserved]);
  return sanitizeCustomFood(raw, reserved);
}

export function unitsForFood(item) {
  if (!item) return ['g'];
  if (item.unit === 'unit') return item.gramsPerUnit ? ['unit', 'g', 'kg', 'lb'] : ['unit'];
  if (item.unit === 'ml') return ['ml', 'l'];
  return ['g', 'kg', 'lb', 'oz'];
}

export function defaultUnitForFood(item) {
  if (!item) return 'g';
  if (item.unit === 'unit') return 'unit';
  if (item.unit === 'ml') return 'ml';
  return 'g';
}

export function toGrams(item, quantity, unitId) {
  const unit = UNIT_DEFS[unitId];
  const qty = Number(quantity);
  if (!item || !unit || !(qty > 0)) return null;
  if (!unitsForFood(item).includes(unitId)) return null;
  if (unit.kind === 'count') {
    return item.gramsPerUnit ? round1(qty * item.gramsPerUnit) : null;
  }
  return round1(qty * unit.factor);
}

export function fromGrams(item, grams, unitId) {
  const unit = UNIT_DEFS[unitId];
  const amount = Number(grams) || 0;
  if (!unit) return amount;
  if (unit.kind === 'count') {
    return item?.gramsPerUnit ? amount / item.gramsPerUnit : amount;
  }
  return amount / unit.factor;
}

export function foodAllowed(item, profile) {
  if (!item) return false;
  const personRank = DIET_RANK[profile?.diet] ?? DIET_RANK.omnivore;
  if ((DIET_RANK[item.diet] ?? DIET_RANK.vegan) > personRank) return false;
  const allergies = profile?.allergies || [];
  return !(item.allergens || []).some((allergen) => allergies.includes(allergen));
}

export function macrosFor(foodId, grams) {
  const item = foodById(foodId);
  const amount = Number(grams);
  if (!item || !(amount > 0)) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };

  const factor = amount / 100;
  return {
    kcal: item.per100.kcal * factor,
    protein: item.per100.protein * factor,
    carbs: item.per100.carbs * factor,
    fat: item.per100.fat * factor,
  };
}

export function roundMacros(macros) {
  return {
    kcal: Math.round(Number(macros?.kcal) || 0),
    protein: round1(Number(macros?.protein) || 0),
    carbs: round1(Number(macros?.carbs) || 0),
    fat: round1(Number(macros?.fat) || 0),
  };
}

export function sumMacros(items) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

  for (const item of items || []) {
    const macros = item.macros || item;
    total.kcal += Number(macros.kcal) || 0;
    total.protein += Number(macros.protein) || 0;
    total.carbs += Number(macros.carbs) || 0;
    total.fat += Number(macros.fat) || 0;
  }

  return roundMacros(total);
}

export function macrosForIngredients(ingredients) {
  return sumMacros((ingredients || []).map((ingredient) => macrosFor(ingredient.foodId, ingredient.grams)));
}

export function sanitizePantry(raw) {
  if (!Array.isArray(raw)) return [];
  const map = new Map();

  for (const item of raw) {
    if (!item) continue;
    const food = foodById(item.foodId);
    if (!food) continue;
    const grams = Number(item.grams);
    if (!Number.isFinite(grams) || grams <= 0) continue;
    const unit = unitsForFood(food).includes(item.unit) ? item.unit : null;
    const previous = map.get(item.foodId);

    if (previous) {
      previous.grams = round1(previous.grams + grams);
      if (unit) previous.unit = unit;
    } else {
      map.set(item.foodId, {
        foodId: item.foodId,
        grams: round1(grams),
        ...(unit ? { unit } : {}),
      });
    }
  }

  return [...map.values()].sort((a, b) => a.foodId.localeCompare(b.foodId));
}

export function pantryMap(pantry) {
  return new Map(sanitizePantry(pantry).map((item) => [item.foodId, item.grams]));
}

function trimNumber(value) {
  return String(Math.round((Number(value) || 0) * 100) / 100);
}

export function formatQty(item, grams, preferredUnit = null) {
  const amount = Number(grams) || 0;
  if (!item) return `${trimNumber(amount)} g`;

  if (preferredUnit && unitsForFood(item).includes(preferredUnit)) {
    const unit = UNIT_DEFS[preferredUnit];
    const value = fromGrams(item, amount, preferredUnit);
    const short = unit.short;

    if (unit.kind === 'count') {
      return `${trimNumber(value)} u (${trimNumber(amount)} g)`;
    }
    if (unit.kind === 'mass' && preferredUnit !== 'g') {
      return `${trimNumber(value)} ${short} (${trimNumber(amount)} g)`;
    }
    if (unit.kind === 'volume' && preferredUnit === 'l') {
      return `${trimNumber(value)} L (${trimNumber(amount)} ml)`;
    }
    return `${trimNumber(value)} ${short}`;
  }

  if (item.unit === 'unit') {
    const perUnit = item.gramsPerUnit || 100;
    const units = amount / perUnit;
    return `${trimNumber(units)} u (${trimNumber(amount)} g)`;
  }

  if (item.unit === 'ml') {
    return amount >= 1000 ? `${trimNumber(amount / 1000)} L` : `${trimNumber(amount)} ml`;
  }

  return amount >= 1000 ? `${trimNumber(amount / 1000)} kg` : `${trimNumber(amount)} g`;
}
