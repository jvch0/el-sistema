// Módulo Cuerpo: peso, altura, IMC, tendencia, objetivo y datos del gráfico.

import { addDays, dateKey, parseKey, round1 } from './util.js';

export const GOAL_TYPES = {
  lose: { id: 'lose', name: 'Bajar de peso' },
  maintain: { id: 'maintain', name: 'Mantener' },
  gain: { id: 'gain', name: 'Subir de peso' },
};

export const GOAL_RATES = [0.25, 0.5, 0.75];

export function defaultBody() {
  return {
    heightCm: null,
    goal: { type: 'maintain', targetWeightKg: null, rateKgPerWeek: 0.5 },
    entries: [],
  };
}

export function sanitizeGoal(raw) {
  const base = defaultBody().goal;
  if (!raw || typeof raw !== 'object') return base;

  const target = Number(raw.targetWeightKg);
  const targetWeightKg =
    Number.isFinite(target) && target >= 20 && target <= 400 ? round1(target) : null;
  const numericRate = Number(raw.rateKgPerWeek);

  return {
    type: GOAL_TYPES[raw.type] ? raw.type : 'maintain',
    targetWeightKg,
    rateKgPerWeek: GOAL_RATES.includes(numericRate) ? numericRate : base.rateKgPerWeek,
  };
}

function optional(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return round1(n);
}

export function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : null;
  if (!date) return null;

  const weightKg = Number(raw.weightKg);
  if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) return null;

  return {
    date,
    weightKg: round1(weightKg),
    waistCm: optional(raw.waistCm, 30, 250),
    bodyFat: optional(raw.bodyFat, 2, 70),
    note: String(raw.note || '').trim().slice(0, 140),
  };
}

export function sanitizeEntries(entries) {
  if (!Array.isArray(entries)) return [];
  const map = new Map();

  for (const raw of entries) {
    const entry = sanitizeEntry(raw);
    if (entry) map.set(entry.date, entry);
  }

  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestEntry(entries, { today = dateKey() } = {}) {
  const list = sanitizeEntries(entries).filter((entry) => entry.date <= today);
  return list.length ? list[list.length - 1] : null;
}

export function addWeightEntry(body, raw) {
  if (!body || typeof body !== 'object') return { ok: false, reason: 'no-body' };

  const entry = sanitizeEntry(raw);
  if (!entry) return { ok: false, reason: 'invalid' };

  body.entries = sanitizeEntries(body.entries);
  const index = body.entries.findIndex((item) => item.date === entry.date);
  const replaced = index >= 0;

  if (replaced) body.entries[index] = entry;
  else body.entries.push(entry);

  body.entries.sort((a, b) => a.date.localeCompare(b.date));

  return { ok: true, entry, replaced };
}

export function removeWeightEntry(body, date) {
  if (!body || !Array.isArray(body.entries)) return { ok: false, reason: 'no-body' };
  const before = body.entries.length;
  body.entries = body.entries.filter((entry) => entry.date !== date);
  return { ok: body.entries.length !== before };
}

export function setHeight(body, cm) {
  if (!body) return { ok: false, reason: 'no-body' };

  if (cm === null || cm === undefined || cm === '') {
    body.heightCm = null;
    return { ok: true, value: null };
  }

  const n = Number(cm);
  if (!Number.isFinite(n) || n < 80 || n > 250) return { ok: false, reason: 'height' };

  body.heightCm = round1(n);
  return { ok: true, value: body.heightCm };
}

export function setGoal(body, patch = {}) {
  if (!body) return { ok: false, reason: 'no-body' };

  const type = GOAL_TYPES[patch.type] ? patch.type : 'maintain';
  const rawTarget = patch.targetWeightKg;
  const target =
    rawTarget === null || rawTarget === undefined || rawTarget === '' ? null : Number(rawTarget);

  if (target !== null && (!Number.isFinite(target) || target < 20 || target > 400)) {
    return { ok: false, reason: 'target' };
  }

  const numericRate = Number(patch.rateKgPerWeek);
  const rate = GOAL_RATES.includes(numericRate) ? numericRate : 0.5;

  body.goal = {
    type,
    targetWeightKg: target === null ? null : round1(target),
    rateKgPerWeek: rate,
  };

  return { ok: true, goal: body.goal };
}

export function bmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  if (!(w > 0) || !(h > 0)) return null;
  const meters = h / 100;
  return round1(w / (meters * meters));
}

export function bmiCategory(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return { id: 'unknown', name: 'Sin datos' };
  }
  const n = Number(value);
  if (n < 18.5) return { id: 'under', name: 'Bajo peso' };
  if (n < 25) return { id: 'normal', name: 'Normopeso' };
  if (n < 30) return { id: 'over', name: 'Sobrepeso' };
  return { id: 'obese', name: 'Obesidad' };
}

// Pendiente de una regresión lineal simple sobre los últimos N días (kg/semana).
export function weightTrend(entries, { days = 30, today = dateKey() } = {}) {
  const startDate = addDays(today, -(Math.max(2, days) - 1));
  const list = sanitizeEntries(entries).filter(
    (entry) => entry.date >= startDate && entry.date <= today,
  );

  if (list.length < 2) {
    return { points: list.length, perWeek: null, changeKg: null };
  }

  const base = parseKey(list[0].date);
  const xs = list.map((entry) => Math.round((parseKey(entry.date) - base) / 86400000));
  const ys = list.map((entry) => entry.weightKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

  let numerator = 0;
  let denominator = 0;

  for (let index = 0; index < xs.length; index += 1) {
    numerator += (xs[index] - meanX) * (ys[index] - meanY);
    denominator += (xs[index] - meanX) ** 2;
  }

  return {
    points: list.length,
    perWeek: round1((denominator ? numerator / denominator : 0) * 7),
    changeKg: round1(ys[ys.length - 1] - ys[0]),
  };
}

export function goalProgress(body, { today = dateKey() } = {}) {
  const entries = sanitizeEntries(body?.entries).filter((entry) => entry.date <= today);
  const latest = entries.length ? entries[entries.length - 1] : null;
  const goal = body?.goal || {};
  const target = Number(goal.targetWeightKg);

  if (!latest || !Number.isFinite(target) || target <= 0) return null;

  const type = GOAL_TYPES[goal.type] ? goal.type : 'maintain';
  const start = entries[0].weightKg;
  const current = latest.weightKg;

  let pct;
  if (type === 'lose') {
    if (start <= target) pct = current <= target ? 100 : 0;
    else pct = ((start - current) / (start - target)) * 100;
  } else if (type === 'gain') {
    if (start >= target) pct = current >= target ? 100 : 0;
    else pct = ((current - start) / (target - start)) * 100;
  } else {
    pct = current === target ? 100 : 100 - Math.abs(current - target) * 20;
  }

  pct = Math.max(0, Math.min(100, Math.round(pct)));

  const remainingKg = round1(Math.abs(current - target));
  const rate = Number(goal.rateKgPerWeek) || 0;
  const etaWeeks =
    type !== 'maintain' && rate > 0 && remainingKg > 0 ? Math.ceil(remainingKg / rate) : 0;

  return {
    type,
    startKg: start,
    currentKg: current,
    targetKg: target,
    pct,
    remainingKg,
    etaWeeks,
    reached: pct >= 100,
  };
}

// Datos listos para pintar el SVG del historial de peso.
export function weightChart(body, { days = 90, width = 640, height = 240, today = dateKey() } = {}) {
  const span = Math.max(2, days);
  const startDate = addDays(today, -(span - 1));
  const entries = sanitizeEntries(body?.entries).filter(
    (entry) => entry.date >= startDate && entry.date <= today,
  );
  const target = Number(body?.goal?.targetWeightKg) || null;
  const values = entries.map((entry) => entry.weightKg);
  if (target) values.push(target);

  const base = {
    width,
    height,
    startDate,
    endDate: today,
    points: [],
    grid: [],
    target,
    targetY: null,
    empty: true,
    min: null,
    max: null,
  };

  if (!values.length) return base;

  let min = Math.min(...values) - 1;
  let max = Math.max(...values) + 1;
  if (max - min < 3) {
    const middle = (max + min) / 2;
    min = middle - 1.5;
    max = middle + 1.5;
  }

  const plot = { left: 42, right: width - 16, top: 16, bottom: height - 30 };
  const startTime = parseKey(startDate).getTime();
  const xFor = (date) => {
    const index = Math.round((parseKey(date).getTime() - startTime) / 86400000);
    return plot.left + (index / (span - 1)) * (plot.right - plot.left);
  };
  const yFor = (value) => plot.bottom - ((value - min) / (max - min)) * (plot.bottom - plot.top);

  const points = entries.map((entry) => ({
    date: entry.date,
    weightKg: entry.weightKg,
    x: Math.round(xFor(entry.date) * 10) / 10,
    y: Math.round(yFor(entry.weightKg) * 10) / 10,
  }));

  const grid = [min, (min + max) / 2, max].map((value) => ({
    value: round1(value),
    y: Math.round(yFor(value) * 10) / 10,
  }));

  return {
    ...base,
    empty: false,
    plot,
    min: round1(min),
    max: round1(max),
    points,
    grid,
    targetY: target ? Math.round(yFor(target) * 10) / 10 : null,
    polyline: points.map((point) => `${point.x},${point.y}`).join(' '),
  };
}

export function evaluateBodyAlignment(game) {
  const entries = sanitizeEntries(game?.body?.entries || []);
  const goal = sanitizeGoal(game?.body?.goal);
  const streak = Number(game?.player?.streak) || 0;

  if (entries.length < 2) {
    return {
      status: 'neutral',
      xpMultiplier: 1,
      canLevelUp: true,
      reason: 'Registra al menos 2 pesajes para vincular tu peso al nivel.',
    };
  }

  const latest = entries[entries.length - 1];
  const prev = entries[entries.length - 2];
  const target = goal.targetWeightKg;
  const delta = round1(latest.weightKg - prev.weightKg);

  if (goal.type === 'lose') {
    const atTarget = target !== null && latest.weightKg <= target + 0.3;
    if (atTarget || delta <= 0.2) {
      return {
        status: 'aligned',
        xpMultiplier: 1.25,
        canLevelUp: true,
        reason: 'Objetivo bajar peso cumplido/en curso (+25 % XP).',
      };
    }
    if (delta > 0.5) {
      return {
        status: 'deviated',
        xpMultiplier: 0.5,
        canLevelUp: false,
        reason: `Subiste +${delta} kg: retoma la bajada para ascender de nivel.`,
      };
    }
    return { status: 'neutral', xpMultiplier: 1, canLevelUp: true, reason: 'Peso estable; mantén el déficit.' };
  }

  if (goal.type === 'gain') {
    const atTarget = target !== null && latest.weightKg >= target - 0.3;
    if (atTarget || delta >= -0.2) {
      return {
        status: 'aligned',
        xpMultiplier: 1.25,
        canLevelUp: true,
        reason: 'Objetivo subir peso cumplido/en curso (+25 % XP).',
      };
    }
    if (delta < -0.5) {
      return {
        status: 'deviated',
        xpMultiplier: 0.5,
        canLevelUp: false,
        reason: `Bajaste ${delta} kg: retoma el superávit para ascender de nivel.`,
      };
    }
    return { status: 'neutral', xpMultiplier: 1, canLevelUp: true, reason: 'Peso estable; mantén el superávit.' };
  }

  // goal.type === 'maintain': exige constancia (racha >= 2) y estabilidad de peso.
  const ref = target !== null ? target : entries[0].weightKg;
  const diff = round1(Math.abs(latest.weightKg - ref));
  if (diff > 1.5) {
    return {
      status: 'deviated',
      xpMultiplier: 0.5,
      canLevelUp: false,
      reason: `Peso desviado ${diff} kg del objetivo (±1.5 kg): estabiliza para ascender.`,
    };
  }
  if (streak < 2) {
    return {
      status: 'deviated',
      xpMultiplier: 0.75,
      canLevelUp: false,
      reason: 'Mantener exige constancia: encadena al menos 2 días seguidos.',
    };
  }
  if (diff <= 1.0) {
    return {
      status: 'aligned',
      xpMultiplier: 1.2,
      canLevelUp: true,
      reason: 'Peso estable y constancia activa (+20 % XP).',
    };
  }
  return { status: 'neutral', xpMultiplier: 1, canLevelUp: true, reason: 'Peso cercano al objetivo; mantén la constancia.' };
}
