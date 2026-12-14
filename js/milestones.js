// Hitos, recompensas del Sistema y premios reales del Jugador.

import { goalProgress } from './body.js';

export const AURAS = {
  base: { name: 'Base', color: '#5b7394' },
  azul: { name: 'Azul', color: '#3b82f6' },
  hielo: { name: 'Hielo', color: '#7dd3fc' },
  alba: { name: 'Alba', color: '#bfdbfe' },
  trascendente: { name: 'Trascendente', color: '#e0f2fe' },
};

export const FRAMES = {
  base: { name: 'Base', color: '#24405f' },
  bronce: { name: 'Bronce', color: '#8a6a44' },
  plata: { name: 'Plata', color: '#94a3b8' },
  alba: { name: 'Alba', color: '#bfdbfe' },
};

export const DEFAULT_TITLE = 'Despertar';

function completedQuests(game) {
  const archived = (game.quests || []).filter((quest) => quest.status === 'complete').length;
  const current = game.current && game.current.status === 'complete' ? 1 : 0;
  return archived + current;
}

function statTotal(game) {
  const stats = game.player?.stats || {};
  return Object.values(stats).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

function weightReached(game) {
  const progress = goalProgress(game.body);
  return progress && progress.reached ? 1 : 0;
}

function streak(game) {
  return Number(game.player?.streak) || 0;
}

function level(game) {
  return Number(game.player?.level) || 1;
}

export const MILESTONES = [
  {
    id: 'streak-3',
    name: 'Constante',
    desc: 'Mantén una racha de 3 días.',
    tier: 'inicio',
    progress: (game) => ({ value: streak(game), target: 3 }),
    rewards: { titles: ['Constante'] },
    realSuggestion: 'Un capricho pequeño (café, postre, serie).',
  },
  {
    id: 'streak-7',
    name: 'Imparable',
    desc: 'Mantén una racha de 7 días.',
    tier: 'inicio',
    progress: (game) => ({ value: streak(game), target: 7 }),
    rewards: { auras: ['azul'] },
    realSuggestion: 'Una noche de cine o un día sin alarmas.',
  },
  {
    id: 'streak-14',
    name: 'Disciplina de hierro',
    desc: 'Mantén una racha de 14 días.',
    tier: 'medio',
    progress: (game) => ({ value: streak(game), target: 14 }),
    rewards: { titles: ['Disciplina de hierro'], frames: ['bronce'] },
    realSuggestion: 'Algo que llevas tiempo posponiendo.',
  },
  {
    id: 'streak-30',
    name: 'Inquebrantable',
    desc: 'Mantén una racha de 30 días.',
    tier: 'alto',
    progress: (game) => ({ value: streak(game), target: 30 }),
    rewards: { titles: ['Inquebrantable'], auras: ['hielo'], frames: ['plata'] },
    realSuggestion: 'Un día libre de verdad, sin culpa.',
  },
  {
    id: 'level-5',
    name: 'Despierto',
    desc: 'Alcanza el nivel 5.',
    tier: 'inicio',
    progress: (game) => ({ value: level(game), target: 5 }),
    rewards: { titles: ['Despierto'] },
    realSuggestion: 'Una recompensa pequeña por arrancar.',
  },
  {
    id: 'level-10',
    name: 'Vanguardia',
    desc: 'Alcanza el nivel 10.',
    tier: 'medio',
    progress: (game) => ({ value: level(game), target: 10 }),
    rewards: { titles: ['Vanguardia'], statPoints: 1 },
    realSuggestion: 'Ropa deportiva o accesorio que te falte.',
  },
  {
    id: 'level-20',
    name: 'Ascendente',
    desc: 'Alcanza el nivel 20.',
    tier: 'medio',
    progress: (game) => ({ value: level(game), target: 20 }),
    rewards: { auras: ['alba'] },
    realSuggestion: 'Una comida especial o un plan con alguien.',
  },
  {
    id: 'level-30',
    name: 'Élite',
    desc: 'Alcanza el nivel 30.',
    tier: 'alto',
    progress: (game) => ({ value: level(game), target: 30 }),
    rewards: { titles: ['Élite'], frames: ['alba'], statPoints: 1 },
    realSuggestion: 'Un premio de verdad: masaje, escapada corta, algo grande.',
  },
  {
    id: 'level-40',
    name: 'Monarca',
    desc: 'Alcanza el nivel 40.',
    tier: 'alto',
    progress: (game) => ({ value: level(game), target: 40 }),
    rewards: { titles: ['Monarca'] },
    realSuggestion: 'Un plan que recuerdes durante meses.',
  },
  {
    id: 'level-50',
    name: 'Trascendido',
    desc: 'Alcanza el nivel 50.',
    tier: 'legendario',
    progress: (game) => ({ value: level(game), target: 50 }),
    rewards: { titles: ['Trascendido'], auras: ['trascendente'], statPoints: 1 },
    realSuggestion: 'El premio que te prometiste al empezar.',
  },
  {
    id: 'quests-10',
    name: 'Veterano',
    desc: 'Completa 10 quests diarios.',
    tier: 'inicio',
    progress: (game) => ({ value: completedQuests(game), target: 10 }),
    rewards: { titles: ['Veterano'] },
    realSuggestion: 'Una tarde para ti.',
  },
  {
    id: 'quests-25',
    name: 'Disciplinado',
    desc: 'Completa 25 quests diarios.',
    tier: 'medio',
    progress: (game) => ({ value: completedQuests(game), target: 25 }),
    rewards: { titles: ['Disciplinado'] },
    realSuggestion: 'Un capricho que no sea comida.',
  },
  {
    id: 'quests-50',
    name: 'Élite del Sistema',
    desc: 'Completa 50 quests diarios.',
    tier: 'alto',
    progress: (game) => ({ value: completedQuests(game), target: 50 }),
    rewards: { titles: ['Élite del Sistema'] },
    realSuggestion: 'Algo duradero: libro, herramienta, equipo.',
  },
  {
    id: 'quests-100',
    name: 'Leyenda',
    desc: 'Completa 100 quests diarios.',
    tier: 'legendario',
    progress: (game) => ({ value: completedQuests(game), target: 100 }),
    rewards: { titles: ['Leyenda'] },
    realSuggestion: 'El premio que llevas meses aplazando.',
  },
  {
    id: 'goal-weight',
    name: 'Nuevo Cuerpo',
    desc: 'Alcanza tu peso objetivo.',
    tier: 'alto',
    progress: (game) => ({ value: weightReached(game), target: 1 }),
    rewards: { titles: ['Nuevo Cuerpo'], auras: ['azul'] },
    realSuggestion: 'Ropa que marque el cambio.',
  },
  {
    id: 'stats-100',
    name: 'Atleta',
    desc: 'Suma 100 puntos de atributos.',
    tier: 'medio',
    progress: (game) => ({ value: statTotal(game), target: 100 }),
    rewards: { titles: ['Atleta'] },
    realSuggestion: 'Un accesorio o suplemento que quieras probar.',
  },
  {
    id: 'stats-200',
    name: 'Cuerpo perfecto',
    desc: 'Suma 200 puntos de atributos.',
    tier: 'legendario',
    progress: (game) => ({ value: statTotal(game), target: 200 }),
    rewards: { titles: ['Cuerpo perfecto'], statPoints: 1 },
    realSuggestion: 'Una experiencia grande.',
  },
];

export function milestoneState(game, milestone) {
  const { value, target } = milestone.progress(game);
  const safeValue = Number(value) || 0;
  const safeTarget = Math.max(1, Number(target) || 1);
  const pct = Math.max(0, Math.min(100, Math.round((safeValue / safeTarget) * 100)));
  return {
    value: safeValue,
    target: safeTarget,
    pct,
    done: safeValue >= safeTarget,
  };
}

export function claimedMilestones(game) {
  return (game.player && game.player.milestones) || {};
}

export function unclaimedMilestones(game) {
  const claimed = claimedMilestones(game);
  return MILESTONES.filter((milestone) => !claimed[milestone.id] && milestoneState(game, milestone).done);
}

export function realRewardFor(game, milestone) {
  const stored = game.meta && game.meta.realRewards ? game.meta.realRewards[milestone.id] : '';
  return (stored || '').trim() || milestone.realSuggestion;
}

export function setRealReward(game, milestoneId, text) {
  if (!MILESTONES.some((milestone) => milestone.id === milestoneId)) return false;
  game.meta = game.meta || {};
  game.meta.realRewards = game.meta.realRewards || {};
  const clean = String(text || '').trim().slice(0, 140);
  if (clean) game.meta.realRewards[milestoneId] = clean;
  else delete game.meta.realRewards[milestoneId];
  return true;
}

export function claimMilestones(game, ids) {
  const claimed = new Set(Object.keys(claimedMilestones(game)));
  const records = [];
  const titles = new Set();
  const auras = new Set();
  const frames = new Set();
  let statPoints = 0;

  game.player.milestones = game.player.milestones || {};
  game.player.titles = Array.isArray(game.player.titles) ? game.player.titles : [];
  game.player.unlocks = game.player.unlocks || {};
  game.player.unlocks.auras = Array.isArray(game.player.unlocks.auras) ? game.player.unlocks.auras : ['base'];
  game.player.unlocks.frames = Array.isArray(game.player.unlocks.frames) ? game.player.unlocks.frames : ['base'];

  for (const milestone of MILESTONES) {
    if (!ids.includes(milestone.id)) continue;
    if (claimed.has(milestone.id)) continue;
    if (!milestoneState(game, milestone).done) continue;

    game.player.milestones[milestone.id] = Date.now();
    claimed.add(milestone.id);
    records.push(milestone);

    for (const title of milestone.rewards.titles || []) {
      if (!game.player.titles.includes(title)) {
        game.player.titles.push(title);
        titles.add(title);
      }
    }
    for (const aura of milestone.rewards.auras || []) {
      if (!game.player.unlocks.auras.includes(aura)) {
        game.player.unlocks.auras.push(aura);
        auras.add(aura);
      }
    }
    for (const frame of milestone.rewards.frames || []) {
      if (!game.player.unlocks.frames.includes(frame)) {
        game.player.unlocks.frames.push(frame);
        frames.add(frame);
      }
    }
    if (milestone.rewards.statPoints) {
      game.player.statPoints = (game.player.statPoints || 0) + milestone.rewards.statPoints;
      statPoints += milestone.rewards.statPoints;
    }
  }

  return { records, titles: [...titles], auras: [...auras], frames: [...frames], statPoints };
}

export function auraFor(game) {
  const selected = game.player?.aura;
  const unlocked = game.player?.unlocks?.auras || ['base'];
  return AURAS[selected] && unlocked.includes(selected) ? AURAS[selected] : AURAS.base;
}

export function frameFor(game) {
  const selected = game.player?.frame;
  const unlocked = game.player?.unlocks?.frames || ['base'];
  return FRAMES[selected] && unlocked.includes(selected) ? FRAMES[selected] : FRAMES.base;
}

export function selectTitle(game, title) {
  if (!game.player.titles || !game.player.titles.includes(title)) return false;
  game.player.title = title;
  return true;
}

export function selectAura(game, aura) {
  if (!AURAS[aura] || !(game.player.unlocks?.auras || []).includes(aura)) return false;
  game.player.aura = aura;
  return true;
}

export function selectFrame(game, frame) {
  if (!FRAMES[frame] || !(game.player.unlocks?.frames || []).includes(frame)) return false;
  game.player.frame = frame;
  return true;
}
