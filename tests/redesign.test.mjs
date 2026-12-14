import test from 'node:test';
import assert from 'node:assert/strict';

import { hydrateGame } from '../js/game.js';
import { radarMax, radarPoints } from '../js/radar.js';
import { AVATAR_STAGES, avatarRailHTML, avatarSVG, stageIndexForLevel } from '../js/avatar.js';
import {
  MILESTONES,
  claimMilestones,
  milestoneState,
  realRewardFor,
  selectAura,
  selectFrame,
  selectTitle,
  setRealReward,
  unclaimedMilestones,
} from '../js/milestones.js';

function baseGame(overrides = {}) {
  const game = {
    player: {
      name: 'Prueba',
      class: 'fighter',
      level: 5,
      streak: 3,
      stats: { str: 10, agi: 10, vit: 10, int: 10, per: 10 },
      statPoints: 0,
      titles: [],
      title: '',
      aura: 'base',
      frame: 'base',
      milestones: {},
      unlocks: { auras: ['base'], frames: ['base'] },
    },
    quests: [],
    current: null,
    body: { heightCm: 180, entries: [], goal: null },
    meta: {},
  };
  return { ...game, ...overrides, player: { ...game.player, ...(overrides.player || {}) } };
}

test('radar: escala mínima 60 y crece en decenas por encima', () => {
  assert.equal(radarMax({ str: 10, agi: 20, vit: 30, int: 40, per: 50 }), 60);
  assert.equal(radarMax({ str: 60, agi: 60, vit: 60, int: 60, per: 60 }), 60);
  assert.equal(radarMax({ str: 61, agi: 10, vit: 10, int: 10, per: 10 }), 70);
});

test('radar: primer eje arriba y valores escalados al máximo', () => {
  const points = radarPoints({ str: 60, agi: 0, vit: 0, int: 0, per: 0 }, { size: 300, max: 60 });
  assert.equal(points.length, 5);
  assert.ok(Math.abs(points[0].x - 150) < 0.01);
  assert.ok(points[0].y < 150);
  assert.equal(points[1].value, 0);
  assert.ok(Math.abs(points[1].x - 150) < 0.01);
  assert.ok(Math.abs(points[1].y - 150) < 0.01);
});

test('avatar: seis etapas ligadas al nivel', () => {
  assert.equal(AVATAR_STAGES.length, 6);
  assert.equal(stageIndexForLevel(1), 0);
  assert.equal(stageIndexForLevel(9), 0);
  assert.equal(stageIndexForLevel(10), 1);
  assert.equal(stageIndexForLevel(25), 2);
  assert.equal(stageIndexForLevel(50), 5);
  assert.equal(stageIndexForLevel(200), 5);
  assert.match(avatarSVG({ level: 30 }), /avatar-stage-3/);
  assert.match(avatarSVG({ level: 30 }), /stage_3\.jpg/);
  assert.match(avatarRailHTML(30), /avatar-rail-item current/);
});

test('hitos: progreso, estado y premio real editable', () => {
  const game = baseGame();
  const streak = MILESTONES.find((item) => item.id === 'streak-3');
  assert.equal(milestoneState(game, streak).done, true);
  assert.equal(milestoneState(game, streak).pct, 100);

  assert.equal(realRewardFor(game, streak), streak.realSuggestion);
  assert.equal(setRealReward(game, 'streak-3', '  Un café especial  '), true);
  assert.equal(realRewardFor(game, streak), 'Un café especial');
  assert.equal(setRealReward(game, 'streak-3', ''), true);
  assert.equal(realRewardFor(game, streak), streak.realSuggestion);
  assert.equal(setRealReward(game, 'no-existe', 'x'), false);
});

test('hitos: reclamo idempotente y recompensas acumuladas', () => {
  const game = baseGame();
  assert.equal(unclaimedMilestones(game).some((item) => item.id === 'streak-3'), true);

  const first = claimMilestones(game, ['streak-3', 'level-5']);
  assert.deepEqual(first.titles.sort(), ['Constante', 'Despierto']);
  assert.equal(game.player.milestones['streak-3'] > 0, true);

  const second = claimMilestones(game, ['streak-3', 'level-5']);
  assert.equal(second.records.length, 0);
  assert.equal(game.player.titles.filter((title) => title === 'Constante').length, 1);
  assert.equal(unclaimedMilestones(game).some((item) => item.id === 'streak-3'), false);
});

test('hitos: reclamo bloqueado si no se ha cumplido', () => {
  const game = baseGame({ player: { streak: 0, level: 1 } });
  const result = claimMilestones(game, ['streak-30', 'level-50']);
  assert.equal(result.records.length, 0);
  assert.equal(game.player.milestones['streak-30'], undefined);
});

test('hitos: +1 punto de stat solo en hitos mayores', () => {
  const game = baseGame({ player: { level: 50, streak: 30 } });
  const result = claimMilestones(game, ['level-10', 'level-30', 'level-50', 'streak-30']);
  assert.equal(result.statPoints, 3);
  assert.equal(game.player.statPoints, 3);
  assert.equal(game.player.unlocks.auras.includes('hielo'), true);
  assert.equal(game.player.unlocks.frames.includes('plata'), true);
});

test('cosméticos: solo se equipan si están desbloqueados', () => {
  const game = baseGame();
  assert.equal(selectTitle(game, 'Constante'), false);
  game.player.titles.push('Constante');
  assert.equal(selectTitle(game, 'Constante'), true);
  assert.equal(game.player.title, 'Constante');

  assert.equal(selectAura(game, 'azul'), false);
  game.player.unlocks.auras.push('azul');
  assert.equal(selectAura(game, 'azul'), true);
  assert.equal(game.player.aura, 'azul');

  assert.equal(selectFrame(game, 'plata'), false);
  game.player.unlocks.frames.push('plata');
  assert.equal(selectFrame(game, 'plata'), true);
  assert.equal(game.player.frame, 'plata');
});

test('compatibilidad: un respaldo v1 se hidrata a v2 sin perder datos', () => {
  const raw = {
    version: 1,
    player: {
      name: 'Veterano',
      class: 'tank',
      level: 12,
      xp: 340,
      streak: 4,
      bestStreak: 9,
      stats: { str: 14, agi: 10, vit: 18, int: 10, per: 10 },
      statPoints: 2,
    },
    quests: [],
    restDates: [],
    current: null,
    pendingPenalty: null,
    settings: { sound: false, weeklyRestDays: 2, penaltyEnabled: true },
    meta: { totalXpEarned: 1200, lastSeen: '2026-12-01', bodyRange: 30 },
    body: { heightCm: 175, entries: [], goal: null },
    pantry: [],
    nutrition: {},
  };

  const game = hydrateGame(raw);
  assert.equal(game.version, 2);
  assert.equal(game.player.name, 'Veterano');
  assert.equal(game.player.level, 12);
  assert.equal(game.player.statPoints, 2);
  assert.equal(game.player.title, 'Despertar');
  assert.deepEqual(game.player.titles, ['Despertar']);
  assert.deepEqual(game.player.milestones, {});
  assert.deepEqual(game.player.unlocks, { auras: ['base'], frames: ['base'] });
  assert.deepEqual(game.meta.realRewards, {});
  assert.equal(game.settings.sound, false);
  assert.equal(game.meta.bodyRange, 30);
});
