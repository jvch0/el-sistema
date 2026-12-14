// Misiones Mentales / Hábitos diarios (INT/PER), sin penalización y con control anti-farmeo.

import { evaluateBodyAlignment } from './body.js';
import { addXp, applyStatGains } from './progression.js';
import { dateKey, round1 } from './util.js';

export const DEFAULT_HABITS = [
  { id: 'sleep', name: 'Sueño reparador (7–8 h)', xp: 15, statMap: { per: 0.25, vit: 0.1 } },
  { id: 'focus', name: 'Enfoque / Estudio (30 min)', xp: 15, statMap: { int: 0.3 } },
  { id: 'hydrate', name: 'Hidratación y lectura', xp: 15, statMap: { int: 0.15, per: 0.2 } },
];

export const MAX_HABITS = 6;

export function sanitizeHabits(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawItems = Array.isArray(src.items) && src.items.length ? src.items : DEFAULT_HABITS;
  const items = [];
  const seen = new Set();

  for (const item of rawItems.slice(0, MAX_HABITS)) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim() || `habit-${items.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const name = String(item.name || '').trim().slice(0, 60);
    if (!name) continue;
    items.push({
      id,
      name,
      xp: Math.min(30, Math.max(5, Math.round(Number(item.xp) || 15))),
      statMap: item.statMap && typeof item.statMap === 'object' ? { ...item.statMap } : { int: 0.2, per: 0.15 },
    });
  }

  return {
    items: items.length ? items : DEFAULT_HABITS.map((h) => ({ ...h, statMap: { ...h.statMap } })),
    log: src.log && typeof src.log === 'object' ? src.log : {},
    credited: src.credited && typeof src.credited === 'object' ? src.credited : {},
  };
}

export function addHabit(game, name, statKey = 'int') {
  game.habits = sanitizeHabits(game.habits);
  if (game.habits.items.length >= MAX_HABITS) return { ok: false, reason: 'max' };
  const clean = String(name || '').trim().slice(0, 60);
  if (!clean) return { ok: false, reason: 'empty' };

  const statMap = statKey === 'per' ? { per: 0.25, int: 0.1 } : { int: 0.25, per: 0.1 };
  const id = `h-${Date.now().toString(36)}`;
  game.habits.items.push({ id, name: clean, xp: 15, statMap });
  return { ok: true, id };
}

export function removeHabit(game, id) {
  game.habits = sanitizeHabits(game.habits);
  if (game.habits.items.length <= 1) return { ok: false, reason: 'min' };
  const before = game.habits.items.length;
  game.habits.items = game.habits.items.filter((h) => h.id !== id);
  return { ok: game.habits.items.length !== before };
}

export function toggleHabitToday(game, id, today = dateKey()) {
  game.habits = sanitizeHabits(game.habits);
  const habit = game.habits.items.find((h) => h.id === id);
  if (!habit) return { ok: false, reason: 'not-found' };

  const dayLog = game.habits.log[today] && typeof game.habits.log[today] === 'object' ? game.habits.log[today] : {};
  const dayCredited =
    game.habits.credited[today] && typeof game.habits.credited[today] === 'object' ? game.habits.credited[today] : {};

  const nextDone = !dayLog[id];
  dayLog[id] = nextDone;
  game.habits.log[today] = dayLog;

  let xpGained = 0;
  let level = null;
  if (nextDone && !dayCredited[id]) {
    dayCredited[id] = true;
    game.habits.credited[today] = dayCredited;
    const align = evaluateBodyAlignment(game);
    xpGained = Math.max(5, Math.round(habit.xp * align.xpMultiplier));
    applyStatGains(game.player, habit.statMap);
    game.meta.totalXpEarned = (game.meta.totalXpEarned || 0) + xpGained;
    level = addXp(game.player, xpGained, { canLevelUp: align.canLevelUp });
  }

  return { ok: true, done: nextDone, xpGained, level };
}

export function habitsTodayState(game, today = dateKey()) {
  const habits = sanitizeHabits(game.habits);
  const dayLog = habits.log[today] || {};
  return habits.items.map((h) => ({ ...h, done: !!dayLog[h.id] }));
}
