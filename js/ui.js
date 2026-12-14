// Interfaz: onboarding, dashboard, historial, ajustes, modales y sonido.

import { CLASSES, STAT_META, STAT_KEYS } from './data.js';
import { rankForLevel, xpToNext, progressPercent } from './progression.js';
import {
  canRestToday,
  historyStats,
  isDumbLockLocked,
  needsDumbLockAcceptance,
  penaltyExercisesFor,
  questMap,
} from './game.js';
import { habitsTodayState, MAX_HABITS } from './habits.js';
import { evaluateBodyAlignment } from './body.js';
import { renderBody } from './ui-body.js';
import { renderNutrition } from './ui-nutrition.js';
import {
  formatDate,
  formatShort,
  formatDuration,
  formatNumber,
  esc,
  dateKey,
  addDays,
  mondayKey,
} from './util.js';
import { openWindow } from './windows.js';
import { radarSVG, radarTableHTML } from './radar.js';
import {
  AVATAR_MODES,
  AVATAR_PRESETS,
  AVATAR_STAGES,
  avatarRailHTML,
  avatarSVG,
  presetImageFor,
  stageIndexForLevel,
} from './avatar.js';
import {
  AURAS,
  FRAMES,
  MILESTONES,
  auraFor,
  claimedMilestones,
  frameFor,
  milestoneState,
  realRewardFor,
} from './milestones.js';

let soundOn = true;
let musicOn = true;
let installReady = false;
let bootClass = 'fighter';
let audioCtx = null;
let bgmEl = null;
let audioUnlocked = false;
const sfxBuffers = new Map();
const SFX_ASSETS = {
  click: { url: './sounds/click.mp3', volume: 0.35 },
  notify: { url: './sounds/notify.wav', volume: 0.55 },
  complete: { url: './sounds/complete.mp3', volume: 0.65 },
  levelup: { url: './sounds/levelup.mp3', volume: 0.78 },
  penalty: { url: './sounds/penalty.mp3', volume: 0.65 },
  error: { url: './sounds/error.wav', volume: 0.55 },
};

/* ------------------------------------------------------------------ */
/* Sonido                                                              */
/* ------------------------------------------------------------------ */

function syncBgm() {
  if (!bgmEl) return;
  if (musicOn && audioUnlocked && !document.hidden) {
    bgmEl.play().catch(() => {});
  } else {
    bgmEl.pause();
  }
}

export function setSound(on) {
  soundOn = !!on;
}

export function setMusic(on) {
  musicOn = !!on;
  syncBgm();
}

export function setInstallReady(on) {
  installReady = !!on;
}

function preloadSfx() {
  if (!audioCtx || sfxBuffers.size > 0) return;
  for (const [key, item] of Object.entries(SFX_ASSETS)) {
    sfxBuffers.set(key, null);
    fetch(item.url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && audioCtx ? audioCtx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded) sfxBuffers.set(key, decoded);
      })
      .catch(() => {});
  }
}

export function initAudio() {
  if (!bgmEl && typeof Audio !== 'undefined') {
    bgmEl = new Audio('./sounds/bgm.mp3');
    bgmEl.loop = true;
    bgmEl.volume = 0.2;
    bgmEl.preload = 'auto';
  }

  const unlock = () => {
    audioUnlocked = true;
    if (!audioCtx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) audioCtx = new AudioCtor();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    preloadSfx();
    syncBgm();
  };

  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', syncBgm);
  window.addEventListener('pagehide', () => {
    if (bgmEl) bgmEl.pause();
  });
  window.addEventListener('blur', () => {
    if (bgmEl) bgmEl.pause();
  });
  window.addEventListener('focus', syncBgm);
}

function tone(freq, delay, duration, type = 'sine', volume = 0.04) {
  if (!audioCtx) return;
  const start = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

export function sfx(kind) {
  if (!soundOn || !audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const buffer = sfxBuffers.get(kind);
  if (buffer) {
    const source = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    source.buffer = buffer;
    gain.gain.value = SFX_ASSETS[kind]?.volume ?? 0.6;
    source.connect(gain);
    gain.connect(audioCtx.destination);
    source.start(0);
    return;
  }

  switch (kind) {
    case 'click':
      tone(660, 0, 0.05, 'square', 0.018);
      break;
    case 'notify':
      tone(880, 0, 0.09, 'sine', 0.045);
      tone(1320, 0.1, 0.12, 'sine', 0.04);
      break;
    case 'complete':
      tone(660, 0, 0.1, 'triangle', 0.05);
      tone(880, 0.09, 0.12, 'triangle', 0.05);
      tone(1100, 0.19, 0.18, 'triangle', 0.05);
      break;
    case 'levelup':
      tone(523.25, 0, 0.12, 'triangle', 0.05);
      tone(659.25, 0.1, 0.12, 'triangle', 0.05);
      tone(783.99, 0.2, 0.14, 'triangle', 0.05);
      tone(1046.5, 0.32, 0.3, 'triangle', 0.055);
      break;
    case 'penalty':
      tone(120, 0, 0.5, 'sawtooth', 0.045);
      tone(80, 0.12, 0.6, 'sawtooth', 0.04);
      break;
    case 'error':
      tone(180, 0, 0.18, 'sawtooth', 0.04);
      break;
    default:
      tone(660, 0, 0.05, 'square', 0.02);
  }
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

export function toast(text, kind = 'info') {
  const layer = document.getElementById('toast-layer');
  if (!layer) return;

  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = text;
  layer.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));

  window.setTimeout(() => {
    el.classList.remove('show');
    window.setTimeout(() => el.remove(), 320);
  }, 2800);
}

/* ------------------------------------------------------------------ */
/* Modales del Sistema                                                 */
/* ------------------------------------------------------------------ */

export function showModal({
  title = 'EL SISTEMA',
  subtitle = '',
  body = '',
  kind = 'info',
  actions = [{ label: 'CONTINUAR', value: true, primary: true }],
  dismissible = true,
} = {}) {
  return openWindow({ title, subtitle, body, kind, actions, dismissible });
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

export function getSelectedClass() {
  return bootClass;
}

function typeText(el, text, speed = 18) {
  if (!el) return;
  el.textContent = '';
  let index = 0;

  const timer = window.setInterval(() => {
    if (!el.isConnected) {
      window.clearInterval(timer);
      return;
    }
    index += 1;
    el.textContent = text.slice(0, index);
    if (index >= text.length) window.clearInterval(timer);
  }, speed);
}

function classCardHTML(cls) {
  const bonus = Object.entries(cls.bonus)
    .map(([key, value]) => `+${value} ${STAT_META[key] ? STAT_META[key].abbr : key}`)
    .join(' · ');
  const selected = cls.id === bootClass;

  return `<button type="button" class="class-card${selected ? ' selected' : ''}" data-class="${cls.id}" role="radio" aria-checked="${selected}">
    <img class="class-card-img" src="./img/classes/${cls.id}.jpg" alt="" aria-hidden="true">
    <span class="class-icon" aria-hidden="true">${cls.icon}</span>
    <span class="class-name">${esc(cls.name)}</span>
    <span class="class-bonus">${esc(bonus)}</span>
    <span class="class-desc">${esc(cls.desc)}</span>
  </button>`;
}

export function renderBoot(root) {
  bootClass = 'fighter';

  root.innerHTML = `
    <section class="screen boot-screen">
      <div class="boot-shell">
        <div class="boot-rune" aria-hidden="true">⟡</div>
        <p class="boot-eyebrow">SISTEMA DE NIVELACIÓN</p>
        <h1 class="boot-title">HAS SIDO ELEGIDO</h1>
        <p class="boot-text" id="boot-text" aria-live="polite"></p>

        <div class="boot-form">
          <label class="field">
            <span class="field-label">NOMBRE DE JUGADOR</span>
            <input id="boot-name" class="input" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Escribe tu nombre">
          </label>

          <div class="field">
            <span class="field-label">CLASE INICIAL</span>
            <div class="class-grid" role="radiogroup" aria-label="Clase inicial">
              ${Object.values(CLASSES).map(classCardHTML).join('')}
            </div>
          </div>

          <button type="button" class="btn btn-primary btn-wide btn-lg" data-action="awake">DESPERTAR</button>
          <p class="boot-hint">Tus datos se guardan solo en este dispositivo.</p>
        </div>
      </div>
    </section>`;

  typeText(
    root.querySelector('#boot-text'),
    'El Sistema ha detectado un cuerpo sin entrenar y te ha concedido una segunda oportunidad. Completa el quest diario, sube de nivel y no falles.',
  );

  const cards = Array.from(root.querySelectorAll('.class-card'));
  cards.forEach((card) => {
    card.addEventListener('click', () => {
      bootClass = card.dataset.class || 'fighter';
      cards.forEach((item) => {
        const active = item === card;
        item.classList.toggle('selected', active);
        item.setAttribute('aria-checked', String(active));
      });
      sfx('click');
    });
  });
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export function renderGame(root, game, screen) {
  if (needsDumbLockAcceptance(game) || isDumbLockLocked(game)) {
    root.innerHTML = renderDumbLockGate(game);
    return;
  }

  const body =
    screen === 'body'
      ? renderBody(game)
      : screen === 'nutrition'
        ? renderNutrition(game)
        : screen === 'history'
          ? renderHistory(game)
          : screen === 'settings'
            ? renderSettings(game)
            : renderDashboard(game);

  root.innerHTML = `
    <section class="screen app-screen">
      ${renderTopbar(screen, game)}
      ${body}
      <footer class="app-footer">
        <span>EL SISTEMA v1.3.0</span>
        <span class="dim">Uso personal · datos locales</span>
      </footer>
    </section>`;
}

function renderTopbar(screen, game) {
  const items = [
    ['dashboard', 'ESTADO'],
    ['body', 'CUERPO'],
    ['nutrition', 'NUTRICIÓN'],
    ['history', 'HISTORIAL'],
    ['settings', 'AJUSTES'],
  ];
  const soundActive = game?.settings?.sound !== false;
  const musicActive = game?.settings?.music !== false;
  const isReal = game?.settings?.systemMode === 'real';

  return `<header class="topbar">
    <div class="brand"><span class="brand-mark" aria-hidden="true">⟡</span><span class="brand-text">EL SISTEMA</span></div>
    <nav class="nav" aria-label="Navegación principal">
      ${items
        .map(
          ([id, label]) =>
            `<button type="button" class="nav-btn ${screen === id ? 'active' : ''}" data-action="nav" data-screen="${id}">${label}</button>`,
        )
        .join('')}
    </nav>
    <div class="audio-toggles" aria-label="Controles rápidos">
      ${installReady ? '<button type="button" class="audio-pill on" data-action="install-pwa" title="Instalar como aplicación independiente">⬇ INSTALAR</button>' : ''}
      <button type="button" class="audio-pill ${isReal ? 'real' : 'on'}" data-action="open-mode-prompt" title="Cambiar modo del Sistema">${isReal ? '⛓ SISTEMA REAL' : '◈ NORMAL'}</button>
      <button type="button" class="audio-pill ${musicActive ? 'on' : 'off'}" data-action="toggle-music" aria-pressed="${musicActive}" title="${musicActive ? 'Quitar música' : 'Poner música'}">♪ MÚSICA</button>
      <button type="button" class="audio-pill ${soundActive ? 'on' : 'off'}" data-action="toggle-sound" aria-pressed="${soundActive}" title="${soundActive ? 'Quitar efectos' : 'Poner efectos'}">◈ SFX</button>
    </div>
  </header>`;
}

function classBaseStats(game) {
  const base = { str: 10, agi: 10, vit: 10, int: 10, per: 10 };
  const cls = CLASSES[game.player.class];
  for (const [key, value] of Object.entries(cls?.bonus || {})) {
    base[key] = (base[key] || 0) + Number(value || 0);
  }
  return base;
}

function moduleCard(action, title, code, body, meta = '') {
  return `<button type="button" class="window module-card" data-action="${action}">
    <span class="window-bar"><span class="window-title">${esc(title)}</span><span class="window-code">${esc(code)}</span></span>
    <span class="module-body">${body}</span>
    ${meta ? `<span class="module-foot">${meta}</span>` : ''}
  </button>`;
}

function renderIdentity(game) {
  const player = game.player;
  const rank = rankForLevel(player.level);
  const need = xpToNext(player.level);
  const pct = progressPercent(player);
  const className = CLASSES[player.class] ? CLASSES[player.class].name : 'Jugador';
  const align = evaluateBodyAlignment(game);
  const alignNote =
    align.status === 'aligned'
      ? `⚖ ${Math.round(align.xpMultiplier * 100)}% XP`
      : align.status === 'deviated'
        ? '⚖ Ascenso retenido'
        : `Rango ${rank.rank}`;

  const STAT_COLORS = { str: '#ef4444', agi: '#22c55e', vit: '#eab308', int: '#38bdf8', per: '#a855f7' };
  const maxStat = Math.max(30, ...STAT_KEYS.map((k) => Number(player.stats[k]) || 0));
  const miniStats = STAT_KEYS.map((k) => {
    const val = Number(player.stats[k]) || 0;
    const w = Math.min(100, Math.round((val / maxStat) * 100));
    return `<div class="mini-stat"><span class="mini-stat-lbl">${STAT_META[k].abbr}</span><span class="mini-stat-bar"><i style="width:${w}%;--sc:${STAT_COLORS[k]}"></i></span><b>${val}</b></div>`;
  }).join('');

  return `<section class="window identity-window">
    <div class="window-bar"><span class="window-title">VENTANA DE ESTADO</span><span class="window-code">STATUS</span></div>
    <div class="identity-body">
      <div class="monarch-crest" aria-hidden="true">
        <img src="${esc(presetImageFor(player.appearance))}" alt="">
      </div>
      <div class="identity-main">
        <span class="identity-name">${esc(player.name)}</span>
        <span class="identity-title">«${esc(player.title || 'Despertar')}»</span>
        <span class="identity-sub">${esc(className)} · Nivel ${player.level} · Rango ${rank.rank}</span>
      </div>
      <div class="identity-side">
        <span class="identity-streak">🔥 ${player.streak}</span>
        <span class="identity-xp">${formatNumber(player.xp)} / ${formatNumber(need)} XP</span>
      </div>
    </div>
    <div class="xp-bar"><div class="xp-fill" style="width:${pct}%"></div></div>
    <div class="identity-stats-mini">${miniStats}</div>
    <div class="identity-foot">
      <span>${pct}% al nivel ${player.level + 1}${align.status !== 'neutral' ? ` · ${esc(align.reason)}` : ''}</span>
      <span>${player.statPoints > 0 ? `◈ ${player.statPoints} punto${player.statPoints === 1 ? '' : 's'} sin asignar` : alignNote}</span>
    </div>
  </section>`;
}

function renderQuestCard(game) {
  const quest = game.current;
  if (!quest) return '';

  const total = quest.tasks.length;
  const done = quest.tasks.filter((task) => task.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const xpPool = quest.tasks.reduce((sum, task) => sum + task.xp, 0);
  const statusText = {
    active: 'EN CURSO',
    complete: 'COMPLETADO',
    rest: 'DESCANSO',
    failed: 'FALLIDO',
  }[quest.status] || 'SIN ESTADO';

  const clsName = CLASSES[game.player.class]?.name || 'Jugador';
  return `<section class="window quest-hub quest-${quest.status}">
    <img class="quest-knight-bg" src="./img/shadow_knight.jpg" alt="" aria-hidden="true">
    <div class="window-bar"><span class="window-title">QUEST DIARIO · ${esc(clsName.toUpperCase())}</span><span class="window-code">${esc(statusText)}</span></div>
    <div class="quest-hub-body">
      <div class="quest-ring" style="--pct:${pct}" aria-label="${done} de ${total} tareas"><span>${done}/${total}</span></div>
      <div class="quest-hub-info">
        <h2 class="quest-date">${esc(formatDate(quest.date))}</h2>
        <p class="quest-sub">${total} tareas · ${formatNumber(xpPool)} XP en juego</p>
        <p class="dim small">${quest.status === 'active' ? 'Completa todas las tareas antes de medianoche.' : statusText === 'COMPLETADO' ? 'Quest cerrado. El Sistema registró tu progreso.' : 'Abre la ventana para ver el detalle.'}</p>
        <button type="button" class="btn btn-primary btn-wide" data-action="open-quest">${quest.status === 'active' ? 'ABRIR QUEST' : 'VER DETALLE'}</button>
      </div>
    </div>
  </section>`;
}

function nextMilestone(game) {
  const claimed = claimedMilestones(game);
  const ready = MILESTONES.find((m) => !claimed[m.id] && milestoneState(game, m).done);
  if (ready) return { milestone: ready, state: milestoneState(game, ready), ready: true };
  const pending = MILESTONES.filter((m) => !claimed[m.id])
    .map((m) => ({ milestone: m, state: milestoneState(game, m) }))
    .filter((entry) => !entry.state.done)
    .sort((a, b) => b.state.pct - a.state.pct);
  return pending[0] ? { ...pending[0], ready: false } : null;
}

function renderModules(game) {
  const player = game.player;
  const aura = auraFor(game);
  const stage = AVATAR_STAGES[stageIndexForLevel(player.level)];
  const statSum = STAT_KEYS.reduce((sum, key) => sum + (Number(player.stats[key]) || 0), 0);
  const next = nextMilestone(game);
  const claimed = claimedMilestones(game);
  const claimedCount = MILESTONES.filter((m) => claimed[m.id]).length;

  const attributes = `<span class="module-radar">${radarSVG(player.stats, {
    size: 300,
    values: false,
    baseline: classBaseStats(game),
    label: 'Radar de atributos',
  })}</span>`;
  const evolution = `<span class="module-avatar">${avatarSVG({
    level: player.level,
    classId: player.class,
    appearance: player.appearance,
    size: 116,
    accent: aura.color,
    animate: Date.now() - Number(game.meta.lastLevelUp || 0) < 8000,
  })}</span>`;
  const rewards = next
    ? `<span class="module-reward">
        <b>${esc(next.milestone.name)}</b>
        <span class="meter"><span class="meter-fill" style="width:${next.state.pct}%"></span></span>
        <small>${next.state.value} / ${next.state.target}${next.ready ? ' · listo para reclamar' : ''}</small>
      </span>`
    : '<span class="module-reward"><b>Todo reclamado</b><small>El Sistema no tiene más hitos pendientes.</small></span>';

  return `<div class="module-grid">
    ${moduleCard('open-attributes', 'ATRIBUTOS', 'RADAR', attributes, `${statSum} puntos · ${player.statPoints > 0 ? `${player.statPoints} sin asignar` : 'sin pendientes'}`)}
    ${moduleCard('open-evolution', 'EVOLUCIÓN', 'AVATAR', evolution, `Etapa ${esc(stage.key)} · ${esc(stage.name)}`)}
    ${moduleCard('open-rewards', 'RECOMPENSAS', 'HONOR', rewards, `${claimedCount} / ${MILESTONES.length} reclamadas`)}
  </div>`;
}

function renderHabitsCard(game) {
  const list = habitsTodayState(game);
  const doneCount = list.filter((h) => h.done).length;
  const rows = list
    .map((h) => {
      const stats = Object.keys(h.statMap)
        .map((k) => STAT_META[k]?.abbr || k)
        .join(' · ');
      return `<button type="button" class="task ${h.done ? 'done' : ''}" data-action="toggle-habit" data-habit="${esc(h.id)}" aria-pressed="${h.done}">
        <span class="task-check" aria-hidden="true">${h.done ? '✓' : ''}</span>
        <span class="task-main"><span class="task-name">${esc(h.name)}</span><span class="task-meta">${stats}</span></span>
        <span class="task-xp">+${h.xp} XP</span>
      </button>`;
    })
    .join('');

  return `<section class="window habits-window">
    <div class="window-bar"><span class="window-title">MISIONES MENTALES · HÁBITOS</span><span class="window-code">${doneCount}/${list.length}</span></div>
    <div class="habits-body">
      <div class="task-list">${rows}</div>
      <div class="habits-foot">
        <span class="dim small">Bonificación diaria para INT y PER (sin penalización).</span>
        <button type="button" class="btn btn-ghost btn-xs" data-action="open-habits">GESTIONAR</button>
      </div>
    </div>
  </section>`;
}

export function habitsWindowHTML(game) {
  const list = habitsTodayState(game);
  const rows = list
    .map(
      (h) => `<div class="habit-edit-row">
        <span>${esc(h.name)} <small class="dim">(${Object.keys(h.statMap).map((k) => STAT_META[k]?.abbr || k).join('+')})</small></span>
        ${list.length > 1 ? `<button type="button" class="btn btn-ghost btn-xs" data-action="remove-habit" data-habit="${esc(h.id)}">✕</button>` : ''}
      </div>`,
    )
    .join('');

  return `<div class="habits-modal">
    <p class="dim small">Puedes tener hasta ${MAX_HABITS} misiones mentales activas.</p>
    <div class="habit-edit-list">${rows}</div>
    ${
      list.length < MAX_HABITS
        ? `<div class="habit-add-row">
            <input id="new-habit-name" class="input" type="text" maxlength="60" placeholder="Ej. Leer 15 páginas / Meditar">
            <select id="new-habit-stat" class="select">
              <option value="int">+ INT</option>
              <option value="per">+ PER</option>
            </select>
            <button type="button" class="btn btn-primary" data-action="add-habit">AÑADIR</button>
          </div>`
        : ''
    }
  </div>`;
}

function renderDashboard(game) {
  return `${renderIdentity(game)}
    ${renderQuestCard(game)}
    ${renderHabitsCard(game)}
    ${renderModules(game)}
    ${renderPenalty(game)}`;
}

export function questWindowHTML(game) {
  const quest = game.current;
  if (!quest) return '<p class="empty">No hay un quest activo. El Sistema generará el de hoy al abrir la app.</p>';

  const total = quest.tasks.length;
  const done = quest.tasks.filter((task) => task.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const left = restLeft(game);
  const xpPool = quest.tasks.reduce((sum, task) => sum + task.xp, 0);
  const interactive = quest.status === 'active';

  let inner = '';
  if (quest.status === 'active') {
    inner = `
      <p class="quest-warning">Completa todas las tareas antes de medianoche. Si fallas, se abrirá la <b>Zona de Penalización</b>.</p>
      <div class="task-list">${quest.tasks.map((task) => taskRowHTML(task, true)).join('')}</div>
      <div class="quest-progress">
        <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span class="quest-progress-label">${done} / ${total} tareas</span>
      </div>
      <button type="button" class="btn btn-primary btn-wide btn-lg" data-action="finish" ${done === total ? '' : 'disabled'}>FINALIZAR QUEST</button>
      <button type="button" class="btn btn-ghost btn-wide" data-action="rest" ${left > 0 ? '' : 'disabled'}>MARCAR DESCANSO · ${left} restante${left === 1 ? '' : 's'}</button>`;
  } else if (quest.status === 'complete') {
    inner = `
      <div class="quest-banner ok">QUEST COMPLETADO · +${formatNumber(quest.totalXp || xpPool)} XP</div>
      <div class="task-list">${quest.tasks.map((task) => taskRowHTML(task, false)).join('')}</div>`;
  } else if (quest.status === 'rest') {
    inner = `<div class="quest-banner rest">DÍA DE DESCANSO · la racha se mantiene</div>
      <p class="dim small">El Sistema acepta este descanso. Mañana vuelve el quest.</p>`;
  } else if (quest.status === 'failed') {
    inner = `<div class="quest-banner fail">QUEST FALLIDO</div>`;
  }

  const cls = CLASSES[game.player.class];
  return `<div class="quest-head">
      <div>
        <h2 class="quest-date">${esc(formatDate(quest.date))}</h2>
        <p class="quest-sub">${cls ? `${esc(cls.icon)} Rutina ${esc(cls.name)} · ` : ''}${total} tareas · ${formatNumber(xpPool)} XP en juego</p>
      </div>
      <div class="quest-ring" style="--pct:${pct}" aria-label="${done} de ${total} tareas"><span>${done}/${total}</span></div>
    </div>
    ${inner}`;
}

export function attributesWindowHTML(game) {
  const player = game.player;
  const rank = rankForLevel(player.level);
  const sum = STAT_KEYS.reduce((total, key) => total + (Number(player.stats[key]) || 0), 0);

  const STAT_COLORS = { str: '#ef4444', agi: '#22c55e', vit: '#eab308', int: '#38bdf8', per: '#a855f7' };
  const maxStat = Math.max(30, ...STAT_KEYS.map((k) => Number(player.stats[k]) || 0));

  const rows = STAT_KEYS.map((key) => {
    const meta = STAT_META[key];
    const val = Number(player.stats[key]) || 0;
    const pct = Math.min(100, Math.round((val / maxStat) * 100));
    const canAssign = player.statPoints > 0;
    return `<div class="stat-row">
      <div class="stat-row-info">
        <span class="stat-row-name">${esc(meta.name)} <small>${meta.abbr}</small></span>
        <span class="stat-bar"><span class="stat-bar-fill" style="width:${pct}%;--stat-color:${STAT_COLORS[key] || '#c084fc'}"></span></span>
      </div>
      <span class="stat-row-value">${val}</span>
      ${canAssign ? `<button type="button" class="btn btn-ghost btn-xs" data-action="assign" data-stat="${key}">＋1</button>` : ''}
    </div>`;
  }).join('');

  return `<div class="attributes-layout">
    <div class="radar-panel">
      ${radarSVG(player.stats, { baseline: classBaseStats(game), size: 300, label: 'Radar de atributos' })}
      ${radarTableHTML(player.stats)}
    </div>
    <div class="attributes-side">
      <p class="dim small">Rango ${rank.rank} · ${sum} puntos totales. El polígono fantasma muestra la base de tu clase.</p>
      <div class="stat-list">${rows}</div>
      ${player.statPoints > 0 ? `<p class="points-note">◈ Tienes <b>${player.statPoints}</b> punto${player.statPoints === 1 ? '' : 's'} sin asignar.</p>` : '<p class="hint">Completa quests para ganar puntos de atributo.</p>'}
    </div>
  </div>`;
}

export function evolutionWindowHTML(game) {
  const player = game.player;
  const aura = auraFor(game);
  const frame = frameFor(game);
  const currentIndex = stageIndexForLevel(player.level);
  const current = AVATAR_STAGES[currentIndex];
  const next = AVATAR_STAGES[currentIndex + 1];

  const titles = `<div class="chip-row">${player.titles
    .map(
      (title) =>
        `<button type="button" class="chip-btn${player.title === title ? ' active' : ''}" data-action="select-title" data-title="${esc(title)}">${esc(title)}</button>`,
    )
    .join('')}</div>`;

  const auraSwatches = Object.entries(AURAS)
    .map(([id, item]) => {
      const unlocked = player.unlocks.auras.includes(id);
      return `<button type="button" class="swatch${player.aura === id ? ' active' : ''}${unlocked ? '' : ' locked'}"
        style="--swatch:${item.color}" data-action="select-aura" data-aura="${id}" ${unlocked ? '' : 'disabled'}
        title="${esc(item.name)}${unlocked ? '' : ' (bloqueada)'}" aria-label="Aura ${esc(item.name)}"><span></span></button>`;
    })
    .join('');

  const frameSwatches = Object.entries(FRAMES)
    .map(([id, item]) => {
      const unlocked = player.unlocks.frames.includes(id);
      return `<button type="button" class="swatch${player.frame === id ? ' active' : ''}${unlocked ? '' : ' locked'}"
        style="--swatch:${item.color}" data-action="select-frame" data-frame="${id}" ${unlocked ? '' : 'disabled'}
        title="${esc(item.name)}${unlocked ? '' : ' (bloqueado)'}" aria-label="Marco ${esc(item.name)}"><span></span></button>`;
    })
    .join('');

  const app = player.appearance || { preset: 'default', mode: 'preset' };
  const activePreset = AVATAR_PRESETS[app.preset] ? app.preset : 'default';
  const activeMode = AVATAR_MODES[app.mode] ? app.mode : 'preset';

  const presetCards = `<div class="preset-grid">${Object.values(AVATAR_PRESETS)
    .map(
      (item, idx) => `<button type="button" class="preset-card${activePreset === item.id ? ' active' : ''}" data-action="set-appearance" data-key="preset" data-val="${item.id}" aria-label="Avatar ${idx + 1}">
        <img src="${item.img}" alt="Avatar ${idx + 1}">
      </button>`,
    )
    .join('')}</div>`;

  const modeChips = `<div class="chip-row">${Object.entries(AVATAR_MODES)
    .map(
      ([id, item]) =>
        `<button type="button" class="chip-btn${activeMode === id ? ' active' : ''}" data-action="set-appearance" data-key="mode" data-val="${id}">${esc(item.name)}</button>`,
    )
    .join('')}</div>`;

  return `<div class="evolution-layout">
    <div class="avatar-hero" style="--avatar-frame:${frame.color}">
      <div class="avatar-frame">
        ${avatarSVG({
          level: player.level,
          classId: player.class,
          appearance: { preset: activePreset, mode: activeMode },
          size: 250,
          accent: aura.color,
          label: 'Tu avatar actual',
          animate: Date.now() - Number(game.meta.lastLevelUp || 0) < 8000,
        })}
      </div>
      <p class="dim small">Aura ${esc(aura.name)} · Marco ${esc(frame.name)}</p>
    </div>
    <div class="evolution-side">
      <p class="evolution-stage-line"><b>ETAPA ${esc(current.key)} · ${esc(current.name)}</b></p>
      <p class="dim small">${next ? `Siguiente etapa a nivel ${next.minLevel}. Te faltan ${Math.max(0, next.minLevel - player.level)} niveles.` : 'Has alcanzado la etapa máxima del Sistema.'}</p>
      ${avatarRailHTML(player.level, { classId: player.class, appearance: { preset: activePreset, mode: activeMode } })}
      <div class="choice-block">
        <h4 class="field-label">AVATAR</h4>
        ${presetCards}
      </div>
      <div class="choice-block">
        <h4 class="field-label">VISTA</h4>
        ${modeChips}
      </div>
      <div class="choice-block">
        <h4 class="field-label">TÍTULO ACTIVO</h4>
        ${titles}
      </div>
      <div class="choice-block">
        <h4 class="field-label">AURA</h4>
        <div class="swatch-row">${auraSwatches}</div>
      </div>
      <div class="choice-block">
        <h4 class="field-label">MARCO</h4>
        <div class="swatch-row">${frameSwatches}</div>
      </div>
    </div>
  </div>`;
}

function rewardChips(milestone) {
  const chips = [];
  for (const title of milestone.rewards.titles || []) chips.push(`<span class="reward-chip">Título: ${esc(title)}</span>`);
  for (const aura of milestone.rewards.auras || []) chips.push(`<span class="reward-chip">Aura: ${esc(AURAS[aura]?.name || aura)}</span>`);
  for (const frame of milestone.rewards.frames || []) chips.push(`<span class="reward-chip">Marco: ${esc(FRAMES[frame]?.name || frame)}</span>`);
  if (milestone.rewards.statPoints) chips.push(`<span class="reward-chip">+${milestone.rewards.statPoints} punto de stat</span>`);
  return `<div class="reward-chips">${chips.join('')}</div>`;
}

function milestoneCardHTML(game, milestone) {
  const claimed = Boolean(claimedMilestones(game)[milestone.id]);
  const state = milestoneState(game, milestone);
  const real = realRewardFor(game, milestone);

  return `<article class="milestone-card${claimed ? ' claimed' : ''}${!claimed && state.done ? ' ready' : ''}">
    <header class="milestone-head">
      <b>${esc(milestone.name)}</b>
      <span class="milestone-tier">${esc(milestone.tier)}</span>
    </header>
    <p class="dim small">${esc(milestone.desc)}</p>
    <div class="meter"><div class="meter-fill" style="width:${state.pct}%"></div></div>
    <div class="milestone-meta"><span>${state.value} / ${state.target}</span><span>${claimed ? 'RECLAMADO' : `${state.pct}%`}</span></div>
    ${rewardChips(milestone)}
    <label class="field real-reward">
      <span class="field-label">MI RECOMPENSA REAL</span>
      <input class="input" type="text" maxlength="140" data-real-reward="${esc(milestone.id)}" value="${esc(real)}">
    </label>
    ${!claimed && state.done ? `<button type="button" class="btn btn-primary btn-wide" data-action="claim-milestone" data-id="${esc(milestone.id)}">RECLAMAR RECOMPENSA</button>` : ''}
  </article>`;
}

function milestoneBoardHTML(game, list) {
  if (!list.length) return '<p class="empty">Nada pendiente en esta sección.</p>';
  return `<div class="milestone-grid">${list.map((milestone) => milestoneCardHTML(game, milestone)).join('')}</div>`;
}

export function rewardsWindowHTML(game) {
  const claimed = claimedMilestones(game);
  const claimedIds = new Set(Object.keys(claimed));
  const ready = MILESTONES.filter((m) => !claimedIds.has(m.id) && milestoneState(game, m).done);
  const pending = MILESTONES.filter((m) => !claimedIds.has(m.id) && !milestoneState(game, m).done);
  const done = MILESTONES.filter((m) => claimedIds.has(m.id));
  const pct = Math.round((done.length / MILESTONES.length) * 100);

  return `<div class="rewards-summary">
    <div>
      <span class="summary-label">HONOR DEL JUGADOR</span>
      <b class="rewards-count">${done.length} / ${MILESTONES.length}</b>
    </div>
    <div class="meter"><div class="meter-fill" style="width:${pct}%"></div></div>
    <p class="dim small">Reclama hitos para desbloquear títulos, auras y marcos. Escribe tu premio real en cada uno.</p>
  </div>
  ${ready.length ? `<section class="reward-section"><h3>LISTOS PARA RECLAMAR</h3>${ready.length > 1 ? `<button type="button" class="btn btn-primary" data-action="claim-all">RECLAMAR TODO</button>` : ''}${milestoneBoardHTML(game, ready)}</section>` : ''}
  <section class="reward-section"><h3>EN PROGRESO</h3>${milestoneBoardHTML(game, pending)}</section>
  ${done.length ? `<section class="reward-section"><h3>RECLAMADOS</h3>${milestoneBoardHTML(game, done)}</section>` : ''}`;
}

export function rewardClaimHTML(game, records) {
  return `<p class="modal-lead">El Sistema reconoce tu progreso.</p>
    <div class="claim-list">
      ${records
        .map(
          (milestone) => `<div class="claim-item">
            <b>${esc(milestone.name)}</b>
            ${rewardChips(milestone)}
            <p class="dim small"><b>Tu recompensa real:</b> ${esc(realRewardFor(game, milestone))}</p>
          </div>`,
        )
        .join('')}
    </div>`;
}

function renderDumbLockGate(game) {
  const p = game.pendingPenalty;
  const exercises = Array.isArray(p.exercises) && p.exercises.length ? p.exercises : penaltyExercisesFor(game);
  const mins = Math.max(30, Number(game.settings?.dumbLockMinutes) || 30);
  const passes = Number(game.player?.dumbLockPasses) || 0;
  const active = isDumbLockLocked(game);
  const leftMs = active ? Math.max(0, Number(p.dumbLockUntil) - Date.now()) : 0;

  const exRows = exercises
    .map((ex) => `<li><b>${esc(ex.name)}</b> <span>${esc(ex.target)}</span></li>`)
    .join('');

  return `<section class="screen dumblock-screen">
    <div class="window penalty-window dumblock-box">
      <div class="window-bar"><span class="window-title">SISTEMA REAL · PENALIZACIÓN DUMBLOCK</span><span class="window-code">LOCK</span></div>
      <div class="penalty-body">
        ${
          active
            ? `<p><b>TELÉFONO BLOQUEADO</b> · Completa tus ejercicios mientras transcurre el castigo obligatorio de ${p.dumbLockMinutes || mins} min.</p>
               <div class="countdown" data-countdown="${p.dumbLockUntil}">${formatDuration(leftMs)}</div>`
            : `<p>Has fallado el quest del <b>${esc(formatShort(p.sourceDate))}</b>. En <b>Modo Sistema Real</b> debes aceptar el bloqueo de <b>${mins} minutos</b> para continuar usando El Sistema.</p>`
        }
        <ul class="penalty-ex-list">${exRows}</ul>
        ${
          active
            ? `<p class="dim small">El bloqueo dura obligatoriamente los ${p.dumbLockMinutes || mins} min completos. ${passes > 0 ? 'Puedes usar un Pase de Racha para liberar el teléfono (la Zona de Penalización sigue activa).' : ''}</p>`
            : `<button type="button" class="btn btn-danger btn-wide btn-lg" data-action="accept-dumblock">ACEPTAR BLOQUEO (${mins} MIN)</button>`
        }
        ${
          passes > 0
            ? `<button type="button" class="btn btn-ghost btn-wide" data-action="use-dumblock-pass">USAR PASE DE RACHA (${passes} disponibles)</button>`
            : `<p class="dim small">Cumple 7 días de racha para ganar 2 pases semanales contra el bloqueo móvil.</p>`
        }
      </div>
    </div>
  </section>`;
}

export function modePromptHTML(game) {
  const current = game?.settings?.systemMode === 'real' ? 'real' : 'normal';
  const mins = Number(game?.settings?.dumbLockMinutes) || 30;
  const isAndroidApk = typeof window !== 'undefined' && !!window.AndroidBridge;
  return `<div class="mode-prompt">
    <p class="dim small">Elige cómo opera El Sistema hoy. Puedes cambiar de modo cuando quieras (salvo durante un bloqueo activo).</p>
    <div class="mode-cards">
      <button type="button" class="mode-card${current === 'normal' ? ' active' : ''}" data-action="choose-system-mode" data-mode="normal">
        <b>◈ MODO NORMAL</b>
        <span>Funcionamiento regular de quests, XP, cuerpo y nutrición sin bloqueo del teléfono.</span>
      </button>
      <button type="button" class="mode-card${current === 'real' ? ' active' : ''}" data-action="choose-system-mode" data-mode="real">
        <b>⛓ MODO SISTEMA REAL</b>
        <span>Activa bloqueo DumbLock (${mins} min) al fallar un quest, con ejercicios obligatorios y pases por racha de 7 días.</span>
      </button>
    </div>
    ${
      isAndroidApk
        ? ''
        : '<p class="dim small" style="margin-top:10px">En navegador web el bloqueo aplica dentro de El Sistema. Para bloqueo sobre otras apps en Android, <a href="https://github.com/jvch0/el-sistema/releases/latest" target="_blank" rel="noopener" style="color:var(--cyan)">descarga el APK</a>.</p>'
    }
  </div>`;
}

export const TUTORIAL_TABS = [
  {
    title: 'Estado y Nivel',
    lead: 'Tu centro de mando como Jugador.',
    points: [
      'Muestra tu nombre, clase elegida, nivel, rango (E a S) y barra de XP.',
      'Las barras de colores resumen tus 5 atributos: FUE, AGI, VIT, INT y PER.',
      'Si defines un objetivo de peso en CUERPO, subir de nivel también premia o exige constancia con tu meta.',
    ],
  },
  {
    title: 'Quest Diario',
    lead: 'Tu entrenamiento físico diario adaptado a tu clase.',
    points: [
      'Cada clase (Luchador, Tanque, Explorador, Erudito) recibe 5 ejercicios distintos.',
      'La dificultad sube +12 % con cada nivel. Marca las 5 tareas y pulsa FINALIZAR QUEST antes de medianoche.',
      'Si fallas el quest, se abre la Zona de Penalización durante 24 h.',
    ],
  },
  {
    title: 'Misiones Mentales',
    lead: 'Hábitos diarios para entrenar INT y PER.',
    points: [
      'Incluye Sueño, Enfoque/Estudio e Hidratación, y puedes añadir tus propios hábitos en GESTIONAR.',
      'Cada hábito suma XP y atributos una vez al día.',
      'Son misiones de bonificación: nunca activan la Zona de Penalización.',
    ],
  },
  {
    title: 'Cuerpo y Nutrición',
    lead: 'Seguimiento físico y planificador semanal 100 % offline.',
    points: [
      'En CUERPO registras altura, peso, IMC y objetivo (bajar, mantener o subir).',
      'En NUTRICIÓN gestionas tu despensa e ingredientes propios y generas dos planes semanales con lista de compra.',
    ],
  },
  {
    title: 'Evolución y Modos',
    lead: 'Tu avatar y el nivel de exigencia del Sistema.',
    points: [
      'En EVOLUCIÓN eliges tu avatar y ves su progreso desde Etapa E (novato) hasta S (Monarca).',
      'Desde la barra superior alternas entre Modo Normal y Modo Sistema Real (bloqueo DumbLock de 30+ min al fallar, con 2 pases semanales al cumplir 7 días de racha).',
    ],
  },
];

export function tutorialWindowHTML(step = 0) {
  const idx = Math.max(0, Math.min(TUTORIAL_TABS.length - 1, Number(step) || 0));
  const tab = TUTORIAL_TABS[idx];
  const tabsHTML = TUTORIAL_TABS.map(
    (item, i) =>
      `<button type="button" class="tutorial-tab${i === idx ? ' active' : ''}" data-action="tutorial-tab" data-step="${i}">${i + 1}. ${esc(item.title)}</button>`,
  ).join('');
  const pointsHTML = tab.points.map((p) => `<li>${esc(p)}</li>`).join('');

  return `<div class="tutorial-box">
    <div class="tutorial-tabs" role="tablist">${tabsHTML}</div>
    <div class="tutorial-body">
      <h3>${esc(tab.title)}</h3>
      <p class="tutorial-lead">${esc(tab.lead)}</p>
      <ul class="tutorial-list">${pointsHTML}</ul>
    </div>
    <div class="tutorial-actions">
      <div class="tutorial-nav">
        <button type="button" class="btn btn-ghost" data-action="tutorial-tab" data-step="${idx - 1}" ${idx === 0 ? 'disabled' : ''}>ANTERIOR</button>
        <button type="button" class="btn btn-primary" data-action="tutorial-tab" data-step="${idx + 1}" ${idx === TUTORIAL_TABS.length - 1 ? 'disabled' : ''}>SIGUIENTE</button>
      </div>
      <button type="button" class="btn btn-danger" data-action="close-tutorial">CERRAR TUTORIAL</button>
    </div>
  </div>`;
}

function renderPenalty(game) {
  const penalty = game.pendingPenalty;
  if (!penalty) return '';

  const left = Math.max(0, penalty.deadline - Date.now());
  const exercises = Array.isArray(penalty.exercises) && penalty.exercises.length ? penalty.exercises : penaltyExercisesFor(game);
  const exText = exercises.map((ex) => `${ex.name} (${ex.target})`).join(' · ');

  return `<section class="window penalty-window">
    <div class="window-bar"><span class="window-title">ZONA DE PENALIZACIÓN</span><span class="window-code">PENALTY</span></div>
    <div class="penalty-body">
      <p>Has incumplido el quest del <b>${esc(formatShort(penalty.sourceDate))}</b>. El Sistema exige una reparación.</p>
      <p class="penalty-task">◈ ${esc(exText)}</p>
      <div class="countdown" data-countdown="${penalty.deadline}">${formatDuration(left)}</div>
      <button type="button" class="btn btn-danger btn-wide" data-action="pay-penalty">CUMPLIR PENALIZACIÓN</button>
      <p class="dim small">Si el contador llega a cero: −10% de tu XP actual.</p>
    </div>
  </section>`;
}

function formatTarget(task) {
  if (task.unit === 'km') return `${Number(task.target).toFixed(1)} km`;
  return `${task.target} ${task.unit}`;
}

function taskRowHTML(task, interactive) {
  const stats = Object.keys(task.statMap)
    .map((key) => (STAT_META[key] ? STAT_META[key].abbr : key))
    .join(' · ');

  const inner = `<span class="task-check" aria-hidden="true">${task.done ? '✓' : ''}</span>
    <span class="task-main">
      <span class="task-name">${esc(task.name)}</span>
      <span class="task-meta">${formatTarget(task)} · ${stats}</span>
    </span>
    <span class="task-xp">+${task.xp} XP</span>`;

  if (interactive) {
    return `<button type="button" class="task ${task.done ? 'done' : ''}" data-action="toggle-task" data-task="${task.id}" aria-pressed="${task.done}">${inner}</button>`;
  }
  return `<div class="task readonly ${task.done ? 'done' : ''}">${inner}</div>`;
}

function restLeft(game) {
  const weekStart = mondayKey(dateKey());
  const used = game.restDates.filter((day) => day >= weekStart).length;
  return Math.max(0, (game.settings.weeklyRestDays ?? 1) - used);
}

/* ------------------------------------------------------------------ */
/* Historial                                                           */
/* ------------------------------------------------------------------ */

function statusLabel(status) {
  return {
    active: 'En curso',
    complete: 'Completado',
    failed: 'Fallido',
    rest: 'Descanso',
    none: 'Sin registro',
  }[status] || status;
}

function summaryCard(label, value, tone) {
  return `<div class="summary-card ${tone}">
    <span class="summary-label">${label}</span>
    <span class="summary-value">${value}</span>
  </div>`;
}

function calendarData(game) {
  const today = dateKey();
  const start = addDays(mondayKey(today), -7 * 7);
  const map = questMap(game);
  const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const cells = [];

  for (let index = 0; index < 56; index += 1) {
    const date = addDays(start, index);
    const future = date > today;
    const quest = map.get(date);
    const status = quest ? quest.status : 'none';
    const title = `${formatShort(date)} · ${statusLabel(status)}`;
    cells.push(
      `<div class="cal-day ${status}${future ? ' future' : ''}${date === today ? ' today' : ''}" title="${esc(title)}">${Number(date.slice(8))}</div>`,
    );
  }

  return { today, start, weekdays, cells };
}

function recentQuests(game) {
  return [...game.quests, ...(game.current ? [game.current] : [])]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);
}

export function historyCalendarHTML(game) {
  const { today, start, weekdays, cells } = calendarData(game);

  return `<div class="calendar-body">
    <div class="window-toolbar"><span class="dim small">${esc(formatShort(start))} — ${esc(formatShort(today))}</span></div>
    <div class="calendar-head">${weekdays.map((day) => `<span>${day}</span>`).join('')}</div>
    <div class="calendar">${cells.join('')}</div>
    <div class="legend">
      <span><i class="dot complete"></i>Completado</span>
      <span><i class="dot failed"></i>Fallido</span>
      <span><i class="dot rest"></i>Descanso</span>
      <span><i class="dot none"></i>Sin registro</span>
    </div>
  </div>`;
}

export function historyRecentHTML(game) {
  const recent = recentQuests(game);
  if (!recent.length) return '<p class="empty">Aún no hay actividad. Completa tu primer quest.</p>';

  return `<ul class="recent-list">${recent
    .map((quest) => {
      const xp = quest.totalXp || quest.tasks.reduce((sum, task) => sum + task.xp, 0);
      return `<li class="recent-item">
        <span class="recent-date">${esc(formatShort(quest.date))}</span>
        <span class="recent-status ${quest.status}">${statusLabel(quest.status)}</span>
        <span class="recent-xp">${quest.status === 'complete' ? `+${formatNumber(xp)} XP` : ''}</span>
      </li>`;
    })
    .join('')}</ul>`;
}

function renderHistory(game) {
  const stats = historyStats(game);
  const recent = recentQuests(game);
  const today = dateKey();
  const start = addDays(mondayKey(today), -7 * 7);

  return `<div class="page-head"><h1>HISTORIAL</h1><p class="dim">Registro de actividad del Jugador.</p></div>

    <div class="summary-grid">
      ${summaryCard('QUESTS COMPLETADOS', formatNumber(stats.completed), 'ok')}
      ${summaryCard('QUESTS FALLIDOS', formatNumber(stats.failed), 'fail')}
      ${summaryCard('DÍAS DE DESCANSO', formatNumber(stats.rest), 'rest')}
      ${summaryCard('XP TOTAL', formatNumber(stats.totalXp), 'cyan')}
    </div>

    <div class="module-grid module-grid-2">
      ${moduleCard(
        'open-history-calendar',
        'CALENDARIO',
        '8 SEMANAS',
        `<span class="module-big">${stats.completed}</span><small>quests completados · ${stats.failed} fallidos</small>`,
        `${formatShort(start)} — ${formatShort(today)}`,
      )}
      ${moduleCard(
        'open-history-recent',
        'ACTIVIDAD RECIENTE',
        `${recent.length}`,
        `<span class="module-big">${recent.length}</span><small>últimos registros</small>`,
        recent[0] ? `Último: ${formatShort(recent[0].date)}` : 'Sin actividad',
      )}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Ajustes                                                             */
/* ------------------------------------------------------------------ */

export function settingsPlayerHTML(game) {
  const player = game.player;

  return `<div class="settings-body">
    <label class="field">
      <span class="field-label">NOMBRE</span>
      <div class="inline-row">
        <input id="settings-name" class="input" type="text" maxlength="24" value="${esc(player.name)}">
        <button type="button" class="btn" data-action="save-name">GUARDAR</button>
      </div>
    </label>

    <div class="setting-row">
      <div><b>Sonido del Sistema</b><p class="dim small">Efectos épicos al subir de nivel, completar quests y notificar.</p></div>
      <button type="button" class="switch ${game.settings.sound ? 'on' : ''}" data-action="toggle-sound" role="switch" aria-checked="${!!game.settings.sound}"><span></span></button>
    </div>

    <div class="setting-row">
      <div><b>Música de fondo</b><p class="dim small">Tema ambiental épico en bucle durante el entrenamiento.</p></div>
      <button type="button" class="switch ${game.settings.music !== false ? 'on' : ''}" data-action="toggle-music" role="switch" aria-checked="${game.settings.music !== false}"><span></span></button>
    </div>

    <div class="setting-row">
      <div><b>Modo del Sistema</b><p class="dim small">Normal o Sistema Real (bloqueo DumbLock al fallar). Pases de racha: <b>${Number(player.dumbLockPasses) || 0}/2</b></p></div>
      <select id="system-mode" class="select">
        <option value="normal"${game.settings.systemMode !== 'real' ? ' selected' : ''}>Normal</option>
        <option value="real"${game.settings.systemMode === 'real' ? ' selected' : ''}>Sistema Real</option>
      </select>
    </div>

    <div class="setting-row">
      <div><b>Duración DumbLock</b><p class="dim small">Múltiplos de 30 min al aceptar penalización.</p></div>
      <select id="dumblock-minutes" class="select">
        ${[30, 60, 90, 120, 150, 180]
          .map(
            (m) =>
              `<option value="${m}"${Number(game.settings.dumbLockMinutes || 30) === m ? ' selected' : ''}>${m} min</option>`,
          )
          .join('')}
      </select>
    </div>

    <div class="setting-row">
      <div><b>Descansos por semana</b><p class="dim small">Días que no rompen la racha.</p></div>
      <select id="weekly-rest" class="select">
        ${[0, 1, 2]
          .map(
            (value) =>
              `<option value="${value}"${Number(game.settings.weeklyRestDays) === value ? ' selected' : ''}>${value}</option>`,
          )
          .join('')}
      </select>
    </div>
  </div>`;
}

export function settingsDataHTML() {
  return `<div class="settings-body">
    <p class="dim small">Tu progreso vive solo en este navegador (IndexedDB). Exporta un respaldo antes de limpiar datos o cambiar de dispositivo.</p>
    <div class="button-row">
      <button type="button" class="btn" data-action="export">EXPORTAR JSON</button>
      <button type="button" class="btn" data-action="import">IMPORTAR JSON</button>
      <input id="import-file" class="hidden-input" type="file" accept="application/json,.json">
    </div>
    <div class="divider"></div>
    <button type="button" class="btn btn-danger btn-wide" data-action="reset">REINICIAR PROGRESO</button>
  </div>`;
}

export function settingsAboutHTML(game) {
  const player = game.player;
  const rank = rankForLevel(player.level);

  return `<div class="settings-body about">
    <p><b>EL SISTEMA</b> v1.3.0 — PWA local-first.</p>
    <p class="dim small">Fitness gamificado inspirado en el Sistema de Solo Leveling. Uso personal. Sin servidores, sin cuentas, sin telemetría.</p>
    <p class="dim small">Nivel ${player.level} · Rango ${rank.rank} · ${formatNumber(game.meta.totalXpEarned || 0)} XP acumulada.</p>
  </div>`;
}

function renderSettings(game) {
  const player = game.player;
  const rank = rankForLevel(player.level);

  return `<div class="page-head"><h1>AJUSTES</h1><p class="dim">Configuración del Sistema y respaldo de datos.</p></div>

    <div class="module-grid module-grid-2">
      ${moduleCard(
        'open-settings-player',
        'JUGADOR',
        'PROFILE',
        `<span class="module-big">${esc(player.name)}</span><small>Nivel ${player.level} · Rango ${rank.rank}</small>`,
        'Nombre, sonido y descansos',
      )}
      ${moduleCard(
        'open-settings-data',
        'DATOS',
        'LOCAL',
        `<span class="module-big">${formatNumber(game.meta.totalXpEarned || 0)}</span><small>XP acumulada · respaldo JSON</small>`,
        'Exportar, importar o reiniciar',
      )}
      ${moduleCard(
        'open-settings-about',
        'ACERCA DE',
        'v1.3.0',
        `<span class="module-big">v1.3.0</span><small>PWA local-first · sin telemetría</small>`,
        'Información del Sistema',
      )}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Contadores                                                          */
/* ------------------------------------------------------------------ */

export function updateCountdowns() {
  document.querySelectorAll('[data-countdown]').forEach((el) => {
    const deadline = Number(el.dataset.countdown);
    el.textContent = formatDuration(deadline - Date.now());
    if (Date.now() > deadline) el.classList.add('expired');
  });
}
