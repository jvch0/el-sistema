// Cálculos del nutricionista: metabolismo, calorías objetivo y macros.

import { bmi, bmiCategory, latestEntry } from './body.js';
import { dateKey, round1 } from './util.js';

export const ACTIVITY_LEVELS = {
  sedentary: { id: 'sedentary', name: 'Sedentario', desc: 'Poco o ningún ejercicio', factor: 1.2 },
  light: { id: 'light', name: 'Ligero', desc: '1–2 días de ejercicio', factor: 1.375 },
  moderate: { id: 'moderate', name: 'Moderado', desc: '3–4 días de ejercicio', factor: 1.55 },
  active: { id: 'active', name: 'Activo', desc: '5–6 días de ejercicio', factor: 1.725 },
  very_active: { id: 'very_active', name: 'Muy activo', desc: 'Ejercicio diario o trabajo físico', factor: 1.9 },
};

export const DIETS = {
  omnivore: { id: 'omnivore', name: 'Omnívoro', rank: 2 },
  vegetarian: { id: 'vegetarian', name: 'Vegetariano', rank: 1 },
  vegan: { id: 'vegan', name: 'Vegano', rank: 0 },
};

export const ALLERGENS = [
  { id: 'gluten', name: 'Gluten' },
  { id: 'lactose', name: 'Lácteos' },
  { id: 'egg', name: 'Huevo' },
  { id: 'fish', name: 'Pescado' },
  { id: 'shellfish', name: 'Mariscos' },
  { id: 'peanut', name: 'Maní' },
  { id: 'nuts', name: 'Frutos secos' },
  { id: 'soy', name: 'Soya' },
  { id: 'sesame', name: 'Sésamo' },
];

export const SLOT_LABELS = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  snack: 'Merienda',
  dinner: 'Cena',
};

export function defaultProfile() {
  return {
    sex: 'male',
    age: 30,
    activity: 'light',
    diet: 'omnivore',
    allergies: [],
    dislikes: [],
    mealsPerDay: 4,
    maxCookMinutes: 30,
    updatedAt: null,
  };
}

export function sanitizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;

  const age = Number(raw.age);
  const meals = Number(raw.mealsPerDay);
  const cook = Number(raw.maxCookMinutes);
  const allergies = Array.isArray(raw.allergies)
    ? [...new Set(raw.allergies.filter((id) => ALLERGENS.some((item) => item.id === id)))]
    : [];
  const dislikes = Array.isArray(raw.dislikes)
    ? [...new Set(raw.dislikes.map((item) => String(item).trim()).filter(Boolean))].slice(0, 12)
    : [];

  return {
    sex: raw.sex === 'female' ? 'female' : 'male',
    age: Number.isFinite(age) && age >= 14 && age <= 100 ? Math.round(age) : base.age,
    activity: ACTIVITY_LEVELS[raw.activity] ? raw.activity : base.activity,
    diet: DIETS[raw.diet] ? raw.diet : base.diet,
    allergies,
    dislikes,
    mealsPerDay: [3, 4, 5].includes(meals) ? meals : base.mealsPerDay,
    maxCookMinutes: Number.isFinite(cook) && cook >= 5 && cook <= 120 ? Math.round(cook) : base.maxCookMinutes,
    updatedAt: Number(raw.updatedAt) || null,
  };
}

export function activityFactor(id) {
  return (ACTIVITY_LEVELS[id] || ACTIVITY_LEVELS.light).factor;
}

// Mifflin-St Jeor.
export function bmr({ sex, weightKg, heightCm, age } = {}) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  const years = Number(age);

  if (!(w > 0) || !(h > 0) || !(years > 0)) return null;

  const base = 10 * w + 6.25 * h - 5 * years;
  return round1(base + (sex === 'female' ? -161 : 5));
}

export function tdee({ profile, weightKg, heightCm } = {}) {
  const basal = bmr({ sex: profile?.sex, weightKg, heightCm, age: profile?.age });
  if (basal === null) return null;
  return round1(basal * activityFactor(profile?.activity));
}

/**
 * Calorías diarias objetivo con topes de seguridad.
 * Déficit: nunca por debajo de 1.500 kcal (hombre) / 1.200 kcal (mujer).
 * Superávit: nunca más de un 15 % del TDEE.
 */
export function calorieTarget({ profile, weightKg, heightCm, goal } = {}) {
  const maintenance = tdee({ profile, weightKg, heightCm });
  if (maintenance === null) return null;

  const basal = bmr({ sex: profile?.sex, weightKg, heightCm, age: profile?.age });
  const type = goal?.type === 'lose' || goal?.type === 'gain' ? goal.type : 'maintain';
  const rate = Number(goal?.rateKgPerWeek) || 0.5;
  const dailyAdjust = Math.round((rate * 7700) / 7);

  let kcal = maintenance;
  let adjust = 0;
  let floorApplied = false;
  let capApplied = false;

  if (type === 'lose') {
    const floor = profile?.sex === 'female' ? 1200 : 1500;
    const safeFloor = Math.max(floor, Math.round((basal || 0) * 0.8));
    kcal = maintenance - dailyAdjust;
    if (kcal < safeFloor) {
      kcal = safeFloor;
      floorApplied = true;
    }
    adjust = kcal - maintenance;
  } else if (type === 'gain') {
    const cap = Math.max(250, Math.round(maintenance * 0.15));
    const surplus = Math.min(dailyAdjust, cap);
    capApplied = surplus < dailyAdjust;
    kcal = maintenance + surplus;
    adjust = surplus;
  }

  kcal = Math.round(kcal / 10) * 10;

  return {
    kcal,
    bmr: basal,
    tdee: maintenance,
    adjust: Math.round(kcal - maintenance),
    type,
    rate,
    floorApplied,
    capApplied,
  };
}

export function macroTargets({ kcal, weightKg, goalType = 'maintain' } = {}) {
  const calories = Number(kcal);
  const weight = Number(weightKg);
  if (!(calories > 0) || !(weight > 0)) {
    return { protein: 0, fat: 0, carbs: 0, kcal: 0 };
  }

  const proteinPerKg = goalType === 'lose' ? 2.0 : 1.8;
  let protein = round1(weight * proteinPerKg);
  let fat = round1((calories * (goalType === 'lose' ? 0.28 : 0.27)) / 9);

  const proteinKcal = protein * 4;
  const fatKcal = fat * 9;
  const leftover = calories - proteinKcal - fatKcal;

  // Si las grasas dejan sin carbohidratos, se recortan hasta un 20 % de las kcal.
  if (leftover < calories * 0.1) {
    fat = round1((calories * 0.2) / 9);
  }

  const carbs = round1(Math.max(0, calories - protein * 4 - fat * 9) / 4);

  return {
    protein,
    fat,
    carbs,
    kcal: Math.round(protein * 4 + fat * 9 + carbs * 4),
  };
}

export function mealDistribution(mealsPerDay) {
  const count = Number(mealsPerDay);

  if (count >= 5) {
    return [
      { slot: 'breakfast', pct: 0.2 },
      { slot: 'snack', pct: 0.1 },
      { slot: 'lunch', pct: 0.3 },
      { slot: 'snack', pct: 0.1 },
      { slot: 'dinner', pct: 0.3 },
    ];
  }

  if (count === 4) {
    return [
      { slot: 'breakfast', pct: 0.25 },
      { slot: 'lunch', pct: 0.35 },
      { slot: 'snack', pct: 0.1 },
      { slot: 'dinner', pct: 0.3 },
    ];
  }

  return [
    { slot: 'breakfast', pct: 0.3 },
    { slot: 'lunch', pct: 0.4 },
    { slot: 'dinner', pct: 0.3 },
  ];
}

export function nutritionSummary(profile, body, { today = dateKey() } = {}) {
  const latest = latestEntry(body?.entries, { today });
  const weightKg = latest ? latest.weightKg : null;
  const heightCm = Number(body?.heightCm) || null;
  const bmiValue = bmi(weightKg, heightCm);
  const category = bmiCategory(bmiValue);
  const warnings = [];

  if (!weightKg) warnings.push('Registra tu peso actual en la pestaña CUERPO.');
  if (!heightCm) warnings.push('Registra tu altura en la pestaña CUERPO.');
  if (!profile || !Number(profile.age)) warnings.push('Completa edad y sexo en tu perfil.');
  if (!profile || !DIETS[profile.diet]) warnings.push('Elige una dieta en tu perfil.');

  if (!weightKg || !heightCm) {
    return {
      ready: false,
      weightKg,
      heightCm,
      bmi: bmiValue,
      bmiCategory: category,
      warnings,
    };
  }

  const target = calorieTarget({ profile, weightKg, heightCm, goal: body?.goal });
  const macros = macroTargets({
    kcal: target.kcal,
    weightKg,
    goalType: target.type,
  });

  if (category.id === 'under' && body?.goal?.type === 'lose') {
    warnings.push('Tu IMC indica bajo peso: no se recomienda bajar más.');
  }
  if (category.id === 'obese' && body?.goal?.type === 'gain') {
    warnings.push('Tu IMC indica obesidad: subir de peso no es recomendable sin supervisión.');
  }
  if (target.type !== 'maintain' && !Number(body?.goal?.targetWeightKg)) {
    warnings.push('Define un peso objetivo en CUERPO para estimar la fecha de llegada.');
  }
  if (target.floorApplied) {
    warnings.push('El déficit se ha limitado por seguridad: el ritmo será más lento.');
  }
  if (target.capApplied) {
    warnings.push('El superávit se ha limitado al 15 % del TDEE por seguridad.');
  }

  return {
    ready: true,
    weightKg,
    heightCm,
    bmi: bmiValue,
    bmiCategory: category,
    target,
    macros,
    warnings,
    profile,
  };
}
