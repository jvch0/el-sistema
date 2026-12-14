// Curva de niveles, rangos y asignación de stats.

import { RANKS, STAT_KEYS } from './data.js';
import { round1 } from './util.js';

export function xpToNext(level) {
  return Math.round(100 * Math.pow(Math.max(1, level), 1.5));
}

export function rankForLevel(level) {
  for (const rank of RANKS) {
    if (level >= rank.min && level <= rank.max) return rank;
  }
  return RANKS[RANKS.length - 1];
}

export function progressPercent(player) {
  const need = xpToNext(player.level);
  if (need <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((player.xp / need) * 100)));
}

export function addXp(player, amount, { canLevelUp = true } = {}) {
  const from = player.level;
  let gained = 0;
  player.xp += Math.max(0, Math.round(amount));

  if (canLevelUp) {
    let need = xpToNext(player.level);
    while (player.xp >= need && gained < 500) {
      player.xp -= need;
      player.level += 1;
      player.statPoints += 3;
      gained += 1;
      need = xpToNext(player.level);
    }
  }

  return { leveled: gained, from, to: player.level, statPoints: gained * 3, held: !canLevelUp && player.xp >= xpToNext(player.level) };
}

export function applyStatGains(player, gains) {
  for (const key of STAT_KEYS) {
    if (gains[key]) player.stats[key] = round1(player.stats[key] + gains[key]);
  }
}
