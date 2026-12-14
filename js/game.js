// Estado del juego: creación, evaluación diaria, quests, rachas y penalización.

import { CLASSES, STAT_KEYS } from './data.js';
import { exercisesForClass, generateQuest, scaledTarget } from './quests.js';
import { sanitizeHabits } from './habits.js';
import { addXp, applyStatGains } from './progression.js';
import { defaultBody, evaluateBodyAlignment, sanitizeEntries, sanitizeGoal } from './body.js';
import { sanitizePantry, sanitizeCustomFoods, setCustomFoods } from './foods.js';
import { sanitizeCustomRecipes, setCustomRecipes } from './recipes.js';
import { defaultProfile, sanitizeProfile } from './nutrition.js';
import { AURAS, FRAMES, DEFAULT_TITLE } from './milestones.js';
import { dateKey, gapDays, mondayKey, round1 } from './util.js';

const PENALTY_MS = 24 * 60 * 60 * 1000;
const PENALTY_RATE = 0.1;
const PENALTY_BONUS_XP = 10;

const BASE_STATS = () => ({ str: 10, agi: 10, vit: 10, int: 10, per: 10 });
const DEFAULT_APPEARANCE = () => ({ preset: 'default', mode: 'preset' });

function hydrateBody(raw) {
  const body = { ...defaultBody(), ...(raw && typeof raw === 'object' ? raw : {}) };
  body.heightCm = Number(body.heightCm) > 0 ? Math.min(250, Math.max(80, round1(Number(body.heightCm)))) : null;
  body.goal = sanitizeGoal(body.goal);
  body.entries = sanitizeEntries(body.entries);
  return body;
}

function hydrateNutrition(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const customFoods = sanitizeCustomFoods(source.customFoods);
  setCustomFoods(customFoods);
  const customRecipes = sanitizeCustomRecipes(source.customRecipes);
  setCustomRecipes(customRecipes);

  const validPlan = (plan) =>
    plan && typeof plan === 'object' && Array.isArray(plan.days) ? plan : null;
  const plan = validPlan(source.plan);
  const pantryPlan = validPlan(source.pantryPlan);

  return {
    profile: sanitizeProfile(source.profile || defaultProfile()),
    plan,
    pantryPlan,
    view: source.view === 'pantry' ? 'pantry' : 'recommended',
    customFoods,
    customRecipes,
  };
}


export function hydrateGame(raw) {
  if (!raw || typeof raw !== 'object' || !raw.player) return null;

  const game = raw;
  game.version = 2;
  game.player = {
    name: 'Jugador',
    class: 'fighter',
    createdAt: Date.now(),
    level: 1,
    xp: 0,
    stats: BASE_STATS(),
    statPoints: 0,
    streak: 0,
    bestStreak: 0,
    lastQuestDate: null,
    titles: [DEFAULT_TITLE],
    title: DEFAULT_TITLE,
    aura: 'base',
    frame: 'base',
    milestones: {},
    unlocks: { auras: ['base'], frames: ['base'] },
    ...game.player,
  };
  game.player.appearance = { ...DEFAULT_APPEARANCE(), ...(game.player.appearance || {}) };
  game.player.dumbLockPasses = Math.max(0, Math.min(2, Number(game.player.dumbLockPasses) || 0));
  game.player.dumbLockPassWeek = game.player.dumbLockPassWeek || null;
  game.player.stats = { ...BASE_STATS(), ...(game.player.stats || {}) };
  for (const key of STAT_KEYS) {
    game.player.stats[key] = round1(Number(game.player.stats[key]) || 0);
  }

  game.player.titles = Array.isArray(game.player.titles)
    ? game.player.titles.filter((title) => typeof title === 'string' && title.trim())
    : [];
  if (!game.player.titles.includes(DEFAULT_TITLE)) game.player.titles.unshift(DEFAULT_TITLE);
  game.player.milestones =
    game.player.milestones && typeof game.player.milestones === 'object' ? game.player.milestones : {};

  const unlocks = game.player.unlocks && typeof game.player.unlocks === 'object' ? game.player.unlocks : {};
  game.player.unlocks = {
    auras: Array.isArray(unlocks.auras) ? unlocks.auras.filter((aura) => AURAS[aura]) : [],
    frames: Array.isArray(unlocks.frames) ? unlocks.frames.filter((frame) => FRAMES[frame]) : [],
  };
  if (!game.player.unlocks.auras.includes('base')) game.player.unlocks.auras.unshift('base');
  if (!game.player.unlocks.frames.includes('base')) game.player.unlocks.frames.unshift('base');
  game.player.title = game.player.titles.includes(game.player.title) ? game.player.title : DEFAULT_TITLE;
  game.player.aura = game.player.unlocks.auras.includes(game.player.aura) ? game.player.aura : 'base';
  game.player.frame = game.player.unlocks.frames.includes(game.player.frame) ? game.player.frame : 'base';

  game.quests = Array.isArray(game.quests) ? game.quests : [];
  game.restDates = Array.isArray(game.restDates) ? game.restDates : [];
  game.current = game.current || null;
  game.pendingPenalty = game.pendingPenalty || null;
  game.settings = {
    sound: true,
    music: true,
    systemMode: 'normal',
    dumbLockMinutes: 30,
    weeklyRestDays: 1,
    penaltyEnabled: true,
    ...(game.settings || {}),
  };
  game.settings.systemMode = game.settings.systemMode === 'real' ? 'real' : 'normal';
  const rawLockMin = Number(game.settings.dumbLockMinutes) || 30;
  game.settings.dumbLockMinutes = Math.max(30, Math.min(180, Math.round(rawLockMin / 30) * 30));

  game.meta = { totalXpEarned: 0, lastSeen: null, bodyRange: 90, ...(game.meta || {}) };
  game.meta.realRewards =
    game.meta.realRewards && typeof game.meta.realRewards === 'object' ? game.meta.realRewards : {};

  game.body = hydrateBody(game.body);
  game.nutrition = hydrateNutrition(game.nutrition);
  game.pantry = sanitizePantry(game.pantry);
  game.habits = sanitizeHabits(game.habits);

  return game;
}

export function createGame(name, classId) {
  const cls = CLASSES[classId] || CLASSES.fighter;
  const stats = BASE_STATS();

  for (const [key, value] of Object.entries(cls.bonus || {})) {
    stats[key] = round1(stats[key] + value);
  }

  const today = dateKey();

  return {
    version: 2,
    player: {
      name: (name || '').trim().slice(0, 24) || 'Jugador',
      class: cls.id,
      createdAt: Date.now(),
      level: 1,
      xp: 0,
      stats,
      statPoints: 0,
      streak: 0,
      bestStreak: 0,
      lastQuestDate: null,
      titles: [DEFAULT_TITLE],
      title: DEFAULT_TITLE,
      aura: 'base',
      frame: 'base',
      milestones: {},
      unlocks: { auras: ['base'], frames: ['base'] },
      appearance: DEFAULT_APPEARANCE(),
      dumbLockPasses: 0,
      dumbLockPassWeek: null,
    },
    quests: [],
    restDates: [],
    current: null,
    pendingPenalty: null,
    settings: { sound: true, music: true, systemMode: 'normal', dumbLockMinutes: 30, weeklyRestDays: 1, penaltyEnabled: true },
    meta: { totalXpEarned: 0, lastSeen: today, bodyRange: 90, realRewards: {} },
    body: hydrateBody(null),
    pantry: [],
    nutrition: hydrateNutrition(null),
    habits: sanitizeHabits(null),
  };
}

/**
 * Cierra el día anterior, aplica penalizaciones vencidas y garantiza que
 * exista un quest para hoy. Devuelve los eventos que la UI debe mostrar.
 */
export function ensureToday(game) {
  const events = [];
  const today = dateKey();

  // 1. Penalización vencida: −10% de la XP actual.
  if (game.pendingPenalty && Date.now() > game.pendingPenalty.deadline) {
    const loss = Math.floor(game.player.xp * (game.pendingPenalty.xpPenaltyRate ?? PENALTY_RATE));
    game.player.xp = Math.max(0, game.player.xp - loss);
    game.pendingPenalty = null;
    events.push({ type: 'penalty-expired', loss });
  }

  // 2. Archivar el quest de días anteriores y fallarlo si seguía activo.
  if (game.current && game.current.date !== today) {
    if (game.current.status === 'active') {
      game.current.status = 'failed';
      game.current.failedAt = Date.now();
      game.player.streak = 0;

      if (game.settings.penaltyEnabled && !game.pendingPenalty) {
        game.pendingPenalty = {
          deadline: Date.now() + PENALTY_MS,
          minutes: 10,
          xpPenaltyRate: PENALTY_RATE,
          sourceDate: game.current.date,
          createdAt: Date.now(),
          dumbLockState: 'pending_accept',
          dumbLockUntil: null,
          exercises: penaltyExercisesFor(game),
        };
      }
      events.push({ type: 'quest-failed', date: game.current.date });
    }

    game.quests.unshift(game.current);
    game.current = null;
  }

  // 3. Perdonar huecos solo si fueron días de descanso registrados.
  if (!game.current && game.player.lastQuestDate) {
    const gap = gapDays(game.player.lastQuestDate, today);
    if (gap.length > 0 && !gap.every((day) => game.restDates.includes(day))) {
      game.player.streak = 0;
    }
  }

  // 4. Generar el quest de hoy si falta.
  if (!game.current) {
    game.current = generateQuest(game.player, today);
    events.push({ type: 'new-quest', date: today });
  }

  if (game.quests.length > 400) game.quests.length = 400;
  game.meta.lastSeen = today;

  syncDumbLockPasses(game, today);
  return events;
}

export function penaltyExercisesFor(game) {
  const pool = exercisesForClass(game?.player?.class);
  const lvl = game?.player?.level || 1;
  const list = [{ name: 'Cardio continuo (trote/bici/salto)', target: '10 min' }];
  for (const ex of pool.slice(0, 2)) {
    const t = scaledTarget(ex, lvl);
    list.push({ name: ex.name, target: `${t} ${ex.unit}` });
  }
  return list;
}

export function syncDumbLockPasses(game, today = dateKey()) {
  const week = mondayKey(today);
  if ((game.player.streak || 0) >= 7 && game.player.dumbLockPassWeek !== week) {
    game.player.dumbLockPasses = 2;
    game.player.dumbLockPassWeek = week;
  }
}

export function isDumbLockLocked(game, now = Date.now()) {
  if (game?.settings?.systemMode !== 'real') return false;
  const p = game.pendingPenalty;
  if (!p) return false;
  return p.dumbLockState === 'active' && Number(p.dumbLockUntil) > now;
}

export function needsDumbLockAcceptance(game) {
  if (game?.settings?.systemMode !== 'real') return false;
  const p = game.pendingPenalty;
  if (!p) return false;
  return !p.dumbLockState || p.dumbLockState === 'pending_accept';
}

export function acceptDumbLock(game, now = Date.now()) {
  const p = game.pendingPenalty;
  if (!p) return { ok: false, reason: 'none' };
  const mins = Math.max(30, Math.round((Number(game.settings.dumbLockMinutes) || 30) / 30) * 30);
  p.dumbLockState = 'active';
  p.dumbLockUntil = now + mins * 60 * 1000;
  p.dumbLockMinutes = mins;
  if (!Array.isArray(p.exercises) || !p.exercises.length) p.exercises = penaltyExercisesFor(game);
  return { ok: true, until: p.dumbLockUntil, minutes: mins };
}

export function useDumbLockPass(game) {
  const p = game.pendingPenalty;
  if (!p) return { ok: false, reason: 'none' };
  if ((game.player.dumbLockPasses || 0) <= 0) return { ok: false, reason: 'no-passes' };
  game.player.dumbLockPasses -= 1;
  p.dumbLockState = 'waived';
  p.dumbLockUntil = null;
  return { ok: true, remaining: game.player.dumbLockPasses };
}

export function setSystemMode(game, mode) {
  if (isDumbLockLocked(game)) return { ok: false, reason: 'locked' };
  game.settings.systemMode = mode === 'real' ? 'real' : 'normal';
  return { ok: true, mode: game.settings.systemMode };
}

export function setDumbLockMinutes(game, minutes) {
  if (isDumbLockLocked(game)) return { ok: false, reason: 'locked' };
  const n = Math.max(30, Math.min(180, Math.round((Number(minutes) || 30) / 30) * 30));
  game.settings.dumbLockMinutes = n;
  return { ok: true, minutes: n };
}

export function toggleTask(game, taskId) {
  const quest = game.current;
  if (!quest || quest.status !== 'active') return false;

  const task = quest.tasks.find((item) => item.id === taskId);
  if (!task) return false;

  task.done = !task.done;
  return true;
}

export function completeQuest(game) {
  const quest = game.current;
  if (!quest || quest.status !== 'active') return { ok: false, reason: 'no-quest' };
  if (!quest.tasks.every((task) => task.done)) return { ok: false, reason: 'unfinished' };

  const totalXp = quest.tasks.reduce((sum, task) => sum + task.xp, 0);
  const gains = {};

  for (const task of quest.tasks) {
    for (const [key, value] of Object.entries(task.statMap)) {
      gains[key] = round1((gains[key] || 0) + value);
    }
  }

  quest.status = 'complete';
  quest.completedAt = Date.now();

  applyStatGains(game.player, gains);

  const today = dateKey();
  if (game.player.lastQuestDate !== today) {
    game.player.streak = game.player.streak > 0 ? game.player.streak + 1 : 1;
    game.player.lastQuestDate = today;
    game.player.bestStreak = Math.max(game.player.bestStreak || 0, game.player.streak);
  }
  syncDumbLockPasses(game, today);

  const bodyAlignment = evaluateBodyAlignment(game);
  const earnedXp = Math.max(5, Math.round(totalXp * bodyAlignment.xpMultiplier));
  quest.totalXp = earnedXp;
  game.meta.totalXpEarned = (game.meta.totalXpEarned || 0) + earnedXp;

  const level = addXp(game.player, earnedXp, { canLevelUp: bodyAlignment.canLevelUp });

  return {
    ok: true,
    xp: earnedXp,
    gains,
    level,
    bodyAlignment,
    streak: game.player.streak,
    quest,
  };
}

export function syncPendingLevelUp(game) {
  const alignment = evaluateBodyAlignment(game);
  if (!alignment.canLevelUp) return { leveled: 0, alignment };
  const level = addXp(game.player, 0, { canLevelUp: true });
  return { ...level, alignment };
}

export function canRestToday(game) {
  const today = dateKey();
  const weekStart = mondayKey(today);
  const used = game.restDates.filter((day) => day >= weekStart && day <= today).length;
  return used < (game.settings.weeklyRestDays ?? 1);
}

export function restToday(game) {
  const quest = game.current;
  if (!quest || quest.status !== 'active') return { ok: false, reason: 'no-quest' };
  if (!canRestToday(game)) return { ok: false, reason: 'no-rest' };

  quest.status = 'rest';
  quest.restedAt = Date.now();
  if (!game.restDates.includes(quest.date)) game.restDates.push(quest.date);

  return { ok: true, date: quest.date };
}

export function payPenalty(game) {
  if (!game.pendingPenalty) return { ok: false, reason: 'none' };
  if (Date.now() > game.pendingPenalty.deadline) return { ok: false, reason: 'expired' };
  if (isDumbLockLocked(game)) return { ok: false, reason: 'dumblock' };

  game.pendingPenalty = null;
  const level = addXp(game.player, PENALTY_BONUS_XP);

  return { ok: true, bonus: PENALTY_BONUS_XP, level };
}

export function assignStat(game, key) {
  if (!STAT_KEYS.includes(key)) return { ok: false, reason: 'bad-stat' };
  if (game.player.statPoints <= 0) return { ok: false, reason: 'no-points' };

  game.player.stats[key] = round1(game.player.stats[key] + 1);
  game.player.statPoints -= 1;

  return { ok: true, key, value: game.player.stats[key] };
}

export function setName(game, name) {
  const clean = (name || '').trim().slice(0, 24);
  if (!clean) return false;
  game.player.name = clean;
  return true;
}

export function historyStats(game) {
  const all = [...game.quests, ...(game.current ? [game.current] : [])];
  return {
    completed: all.filter((quest) => quest.status === 'complete').length,
    failed: all.filter((quest) => quest.status === 'failed').length,
    rest: all.filter((quest) => quest.status === 'rest').length,
    totalXp: game.meta.totalXpEarned || 0,
  };
}

export function questMap(game) {
  const map = new Map();
  for (const quest of game.quests) map.set(quest.date, quest);
  if (game.current) map.set(game.current.date, game.current);
  return map;
}
