// Pruebas de lógica pura (sin DOM). Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

import { addDays, mondayKey, gapDays, dateKey, parseKey, weekdayIndex, round1 } from '../js/util.js';
import { xpToNext, rankForLevel, progressPercent, addXp } from '../js/progression.js';
import { scaledTarget, generateQuest } from '../js/quests.js';
import {
  createGame,
  hydrateGame,
  ensureToday,
  toggleTask,
  completeQuest,
  restToday,
  canRestToday,
  payPenalty,
  assignStat,
  historyStats,
  syncPendingLevelUp,
  acceptDumbLock,
  isDumbLockLocked,
  needsDumbLockAcceptance,
  setDumbLockMinutes,
  setSystemMode,
  syncDumbLockPasses,
  useDumbLockPass,
} from '../js/game.js';
import { addHabit, removeHabit, toggleHabitToday } from '../js/habits.js';
import { evaluateBodyAlignment } from '../js/body.js';
import { EXERCISES } from '../js/data.js';

const exercise = (id) => EXERCISES.find((item) => item.id === id);

/* ------------------------------------------------------------------ */
/* Fechas                                                              */
/* ------------------------------------------------------------------ */

test('dateKey y addDays cruzan meses y años', () => {
  assert.equal(dateKey(new Date(2026, 11, 12, 9, 0, 0)), '2026-12-12');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
});

test('weekdayIndex empieza en lunes y mondayKey apunta al lunes', () => {
  assert.equal(weekdayIndex('2026-12-14'), 0); // lunes
  assert.equal(weekdayIndex('2026-12-20'), 6); // domingo
  assert.equal(mondayKey('2026-12-17'), '2026-12-14');
  assert.equal(mondayKey('2026-12-14'), '2026-12-14');
});

test('gapDays excluye extremos y soporta rango vacío', () => {
  assert.deepEqual(gapDays('2026-12-10', '2026-12-13'), ['2026-12-11', '2026-12-12']);
  assert.deepEqual(gapDays('2026-12-12', '2026-12-13'), []);
  assert.deepEqual(gapDays('2026-12-12', '2026-12-12'), []);
});

test('parseKey devuelve mediodía local para evitar saltos de zona', () => {
  const d = parseKey('2026-12-12');
  assert.equal(d.getHours(), 12);
  assert.equal(dateKey(d), '2026-12-12');
});

/* ------------------------------------------------------------------ */
/* Progresión                                                          */
/* ------------------------------------------------------------------ */

test('xpToNext sigue 100 × nivel^1.5', () => {
  assert.equal(xpToNext(1), 100);
  assert.equal(xpToNext(2), 283);
  assert.equal(xpToNext(4), 800);
  assert.equal(xpToNext(9), 2700);
});

test('rankForLevel aplica los rangos E a S', () => {
  assert.equal(rankForLevel(1).rank, 'E');
  assert.equal(rankForLevel(9).rank, 'E');
  assert.equal(rankForLevel(10).rank, 'D');
  assert.equal(rankForLevel(19).rank, 'D');
  assert.equal(rankForLevel(20).rank, 'C');
  assert.equal(rankForLevel(30).rank, 'B');
  assert.equal(rankForLevel(40).rank, 'A');
  assert.equal(rankForLevel(50).rank, 'S');
  assert.equal(rankForLevel(999).rank, 'S');
});

test('addXp sube varios niveles y entrega 3 puntos por nivel', () => {
  const player = { level: 1, xp: 0, statPoints: 0 };
  const result = addXp(player, 500);
  // 100 + 283 = 383 -> nivel 3 con 117 xp
  assert.equal(player.level, 3);
  assert.equal(player.xp, 117);
  assert.equal(player.statPoints, 6);
  assert.equal(result.leveled, 2);
  assert.equal(result.from, 1);
  assert.equal(result.to, 3);
});

test('addXp no sube de nivel con XP insuficiente', () => {
  const player = { level: 1, xp: 40, statPoints: 0 };
  const result = addXp(player, 30);
  assert.equal(player.level, 1);
  assert.equal(player.xp, 70);
  assert.equal(result.leveled, 0);
});

test('progressPercent se mantiene entre 0 y 100', () => {
  assert.equal(progressPercent({ level: 1, xp: 50 }), 50);
  assert.equal(progressPercent({ level: 1, xp: 0 }), 0);
  assert.equal(progressPercent({ level: 1, xp: 120 }), 100);
});

/* ------------------------------------------------------------------ */
/* Quest                                                               */
/* ------------------------------------------------------------------ */

test('scaledTarget crece con el nivel y respeta el mínimo', () => {
  assert.equal(scaledTarget(exercise('pushups'), 1), 20);
  assert.equal(scaledTarget(exercise('pushups'), 10), 40);
  assert.equal(scaledTarget(exercise('run'), 1), 1.5);
  assert.equal(scaledTarget(exercise('run'), 10), 3.1);
  assert.ok(scaledTarget(exercise('squats'), 20) > scaledTarget(exercise('squats'), 5));
});

test('generateQuest crea 5 tareas y una bolsa de XP coherente', () => {
  const player = { level: 1 };
  const quest = generateQuest(player, '2026-12-12');
  assert.equal(quest.tasks.length, 5);
  assert.equal(quest.status, 'active');
  assert.equal(quest.date, '2026-12-12');
  assert.equal(quest.totalXp, 120);
  assert.ok(quest.tasks.every((task) => task.done === false));
  assert.equal(quest.tasks[0].name, 'Flexiones');
});

test('generateQuest genera ejercicios diferenciados por clase', () => {
  const classes = ['fighter', 'tank', 'ranger', 'scholar'];
  const sets = classes.map((cls) => generateQuest({ level: 1, class: cls }, '2026-12-14'));
  for (const quest of sets) {
    assert.equal(quest.tasks.length, 5);
    assert.equal(quest.totalXp, 120);
  }
  assert.equal(sets[0].tasks[0].id, 'fighter-pushups');
  assert.equal(sets[1].tasks[0].id, 'tank-decline-pushups');
  assert.equal(sets[2].tasks[0].id, 'ranger-run');
  assert.equal(sets[3].tasks[0].id, 'scholar-cossack');
});

test('toggleTask alterna el estado y completaQuest exige todas', () => {
  const game = createGame('Tester', 'fighter');
  const quest = generateQuest(game.player, '2026-12-12');
  game.current = quest;

  assert.equal(completeQuest(game).reason, 'unfinished');
  assert.equal(toggleTask(game, 'fighter-pushups'), true);
  assert.equal(quest.tasks.find((task) => task.id === 'fighter-pushups').done, true);
  assert.equal(toggleTask(game, 'nope'), false);
  assert.equal(completeQuest(game).reason, 'unfinished');

  for (const task of quest.tasks) task.done = true;
  const result = completeQuest(game);
  assert.equal(result.ok, true);
  assert.equal(quest.status, 'complete');
  assert.equal(game.player.level, 2);
  assert.equal(game.player.statPoints, 3);
  assert.equal(game.player.streak, 1);
  assert.equal(game.player.bestStreak, 1);
  assert.equal(game.meta.totalXpEarned, 120);
});

test('completar dos veces el mismo quest no duplica recompensas', () => {
  const game = createGame('Tester', 'fighter');
  game.current = generateQuest(game.player, '2026-12-12');
  for (const task of game.current.tasks) task.done = true;

  assert.equal(completeQuest(game).ok, true);
  const xpAfter = game.player.xp;
  const second = completeQuest(game);
  assert.equal(second.ok, false);
  assert.equal(game.player.xp, xpAfter);
});

/* ------------------------------------------------------------------ */
/* Evaluación diaria, rachas y penalización                            */
/* ------------------------------------------------------------------ */

test('ensureToday falla el quest vencido y abre la Zona de Penalización', () => {
  const game = createGame('Tester', 'fighter');
  const yesterday = addDays(dateKey(), -1);
  game.current = generateQuest(game.player, yesterday);
  game.player.lastQuestDate = yesterday;
  game.player.streak = 7;

  const events = ensureToday(game);

  assert.ok(events.some((event) => event.type === 'quest-failed'));
  assert.ok(events.some((event) => event.type === 'new-quest'));
  assert.equal(game.player.streak, 0);
  assert.ok(game.pendingPenalty);
  assert.equal(game.pendingPenalty.sourceDate, yesterday);
  assert.equal(game.pendingPenalty.minutes, 10);
  assert.equal(game.current.date, dateKey());
  assert.equal(game.quests.length, 1);
  assert.equal(game.quests[0].status, 'failed');
});

test('la penalización vencida resta 10% de la XP actual', () => {
  const game = createGame('Tester', 'fighter');
  game.player.xp = 200;
  game.pendingPenalty = {
    deadline: Date.now() - 1000,
    minutes: 10,
    xpPenaltyRate: 0.1,
    sourceDate: addDays(dateKey(), -1),
    createdAt: Date.now() - 90000000,
  };

  const events = ensureToday(game);

  assert.equal(game.player.xp, 180);
  assert.equal(game.pendingPenalty, null);
  const expired = events.find((event) => event.type === 'penalty-expired');
  assert.ok(expired);
  assert.equal(expired.loss, 20);
});

test('cumplir la penalización antes del plazo da +10 XP', () => {
  const game = createGame('Tester', 'fighter');
  game.player.xp = 90;
  game.pendingPenalty = {
    deadline: Date.now() + 60000,
    minutes: 10,
    xpPenaltyRate: 0.1,
    sourceDate: addDays(dateKey(), -1),
    createdAt: Date.now(),
  };

  const result = payPenalty(game);

  assert.equal(result.ok, true);
  assert.equal(result.bonus, 10);
  assert.equal(game.player.xp, 0);
  assert.equal(game.player.level, 2); // 90 + 10 cruza el nivel 1
  assert.equal(game.pendingPenalty, null);
  assert.equal(payPenalty(game).ok, false);
});

test('un hueco sin descanso rompe la racha; con descanso la mantiene', () => {
  const broken = createGame('Tester', 'fighter');
  broken.player.streak = 5;
  broken.player.lastQuestDate = addDays(dateKey(), -3);
  ensureToday(broken);
  assert.equal(broken.player.streak, 0);

  const kept = createGame('Tester', 'fighter');
  kept.player.streak = 5;
  kept.player.lastQuestDate = addDays(dateKey(), -3);
  kept.restDates = [addDays(dateKey(), -2), addDays(dateKey(), -1)];
  ensureToday(kept);
  assert.equal(kept.player.streak, 5);
});

test('restToday respeta el cupo semanal y marca el quest como descanso', () => {
  const game = createGame('Tester', 'fighter');
  game.current = generateQuest(game.player, dateKey());
  game.settings.weeklyRestDays = 1;

  assert.equal(canRestToday(game), true);
  assert.equal(restToday(game).ok, true);
  assert.equal(game.current.status, 'rest');
  assert.ok(game.restDates.includes(dateKey()));
  assert.equal(canRestToday(game), false);
  assert.equal(restToday(game).ok, false); // el quest ya no está activo
  assert.equal(restToday(game).reason, 'no-quest');

  // Con quest activo pero sin cupo, el motivo es 'no-rest'.
  const limited = createGame('Tester', 'fighter');
  limited.current = generateQuest(limited.player, dateKey());
  limited.restDates = [mondayKey(dateKey())];
  assert.equal(restToday(limited).reason, 'no-rest');
});

test('assignStat consume puntos y valida la stat', () => {
  const game = createGame('Tester', 'fighter');
  game.player.statPoints = 0;
  assert.equal(assignStat(game, 'str').reason, 'no-points');

  game.player.statPoints = 1;
  const before = game.player.stats.str;
  const result = assignStat(game, 'str');
  assert.equal(result.ok, true);
  assert.equal(game.player.stats.str, before + 1);
  assert.equal(game.player.statPoints, 0);
  assert.equal(assignStat(game, 'luck').reason, 'bad-stat');
});

test('historyStats cuenta completados, fallidos y descansos', () => {
  const game = createGame('Tester', 'fighter');
  game.quests = [
    { date: '2026-12-01', status: 'complete', tasks: [] },
    { date: '2026-12-02', status: 'failed', tasks: [] },
    { date: '2026-12-03', status: 'rest', tasks: [] },
  ];
  game.current = { date: '2026-12-04', status: 'active', tasks: [] };
  game.meta.totalXpEarned = 300;

  const stats = historyStats(game);
  assert.equal(stats.completed, 1);
  assert.equal(stats.failed, 1);
  assert.equal(stats.rest, 1);
  assert.equal(stats.totalXp, 300);
});

/* ------------------------------------------------------------------ */
/* Hidratación                                                         */
/* ------------------------------------------------------------------ */

test('hydrateGame rechaza datos inválidos y completa campos ausentes', () => {
  assert.equal(hydrateGame(null), null);
  assert.equal(hydrateGame({}), null);
  assert.equal(hydrateGame({ player: null }), null);

  const game = hydrateGame({ player: { name: 'Viejo', level: 4 } });
  assert.equal(game.player.name, 'Viejo');
  assert.equal(game.player.level, 4);
  assert.equal(game.player.stats.str, 10);
  assert.equal(game.player.streak, 0);
  assert.deepEqual(game.quests, []);
  assert.deepEqual(game.restDates, []);
  assert.equal(game.settings.sound, true);
  assert.equal(game.meta.totalXpEarned, 0);
});

test('createGame aplica el bonus de clase y nombra por defecto', () => {
  const tank = createGame('  ', 'tank');
  assert.equal(tank.player.name, 'Jugador');
  assert.equal(tank.player.stats.vit, 12);

  const scholar = createGame('Mago', 'scholar');
  assert.equal(scholar.player.class, 'scholar');
  assert.equal(scholar.player.stats.int, 11);
  assert.equal(scholar.player.stats.per, 11);
  assert.ok(scholar.player.titles.includes('Despertar'));
});

test('round1 redondea a un decimal', () => {
  assert.equal(round1(1.24), 1.2);
  assert.equal(round1(1.25), 1.3);
  assert.equal(round1(10), 10);
});

test('evaluateBodyAlignment modula XP y retiene ascenso si se desvía', () => {
  const game = createGame('Tester', 'fighter');
  game.body.goal = { type: 'lose', targetWeightKg: 70, rateKgPerWeek: 0.5 };
  game.body.entries = [
    { date: '2026-12-10', weightKg: 75 },
    { date: '2026-12-14', weightKg: 76.2 },
  ];
  const dev = evaluateBodyAlignment(game);
  assert.equal(dev.status, 'deviated');
  assert.equal(dev.canLevelUp, false);

  game.player.xp = 150;
  assert.equal(syncPendingLevelUp(game).leveled, 0);

  game.body.entries.push({ date: '2026-12-15', weightKg: 75.0 });
  const ok = evaluateBodyAlignment(game);
  assert.equal(ok.status, 'aligned');
  assert.equal(ok.xpMultiplier, 1.25);
  assert.equal(syncPendingLevelUp(game).leveled, 1);
  assert.equal(game.player.level, 2);
});

test('evaluateBodyAlignment en mantener exige constancia y peso estable', () => {
  const game = createGame('Tester', 'tank');
  game.body.goal = { type: 'maintain', targetWeightKg: 72, rateKgPerWeek: 0.5 };
  game.body.entries = [
    { date: '2026-12-10', weightKg: 72.1 },
    { date: '2026-12-14', weightKg: 72.3 },
  ];
  game.player.streak = 1;
  assert.equal(evaluateBodyAlignment(game).canLevelUp, false);

  game.player.streak = 2;
  const aligned = evaluateBodyAlignment(game);
  assert.equal(aligned.status, 'aligned');
  assert.equal(aligned.xpMultiplier, 1.2);
});

test('habits: toggleHabitToday acredita XP una sola vez al día y CRUD respeta límites', () => {
  const game = createGame('Tester', 'scholar');
  const r1 = toggleHabitToday(game, 'focus', '2026-12-14');
  assert.equal(r1.ok, true);
  assert.equal(r1.done, true);
  assert.equal(r1.xpGained, 15);
  const r2 = toggleHabitToday(game, 'focus', '2026-12-14');
  assert.equal(r2.done, false);
  const r3 = toggleHabitToday(game, 'focus', '2026-12-14');
  assert.equal(r3.xpGained, 0);

  const added = addHabit(game, 'Leer 20 min', 'int');
  assert.equal(added.ok, true);
  assert.equal(removeHabit(game, added.id).ok, true);
});

test('sistema real: DumbLock exige aceptación, múltiplos de 30 min y pases por 7 días de racha', () => {
  const game = createGame('Tester', 'fighter');
  setSystemMode(game, 'real');
  assert.equal(setDumbLockMinutes(game, 45).minutes, 60);

  game.pendingPenalty = {
    deadline: Date.now() + 86400000,
    minutes: 10,
    sourceDate: '2026-12-13',
    dumbLockState: 'pending_accept',
  };
  assert.equal(needsDumbLockAcceptance(game), true);

  const now = 1000000;
  const acc = acceptDumbLock(game, now);
  assert.equal(acc.ok, true);
  assert.equal(acc.minutes, 60);
  assert.equal(isDumbLockLocked(game, now + 1000), true);
  assert.equal(setSystemMode(game, 'normal').ok, false);
  assert.equal(payPenalty(game).reason, 'dumblock');

  game.player.streak = 7;
  syncDumbLockPasses(game, '2026-12-14');
  assert.equal(game.player.dumbLockPasses, 2);

  const pass = useDumbLockPass(game);
  assert.equal(pass.ok, true);
  assert.equal(pass.remaining, 1);
  assert.equal(isDumbLockLocked(game, now + 1000), false);
  assert.ok(game.pendingPenalty);
});
