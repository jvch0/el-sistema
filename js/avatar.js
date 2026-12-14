// Evolución visual del Jugador: inicia como humano promedio (Etapa E) y se vuelve más fornido y épico (D–S), reflejado también en su clase.

import { CLASSES } from './data.js';
import { esc } from './util.js';

export const AVATAR_STAGES = [
  { key: 'E', name: 'Despertar', minLevel: 1, color: '#7c6f9c', physique: 0.94 },
  { key: 'D', name: 'Iniciado', minLevel: 10, color: '#a855f7', physique: 0.98 },
  { key: 'C', name: 'Ascendente', minLevel: 20, color: '#c084fc', physique: 1.02 },
  { key: 'B', name: 'Élite', minLevel: 30, color: '#38bdf8', physique: 1.05 },
  { key: 'A', name: 'Monarca', minLevel: 40, color: '#d946ef', physique: 1.08 },
  { key: 'S', name: 'Trascendido', minLevel: 50, color: '#e9d5ff', physique: 1.1 },
];

export const AVATAR_PRESETS = {
  default: { id: 'default', img: './img/presets/default.jpg', filter: 'none' },
  medium: {
    id: 'medium',
    img: './img/presets/medium.jpg',
    filter: 'brightness(1.04) saturate(1.15) sepia(0.18)',
  },
  tan: {
    id: 'tan',
    img: './img/presets/tan.jpg',
    filter: 'brightness(0.9) contrast(1.08) saturate(1.24) sepia(0.34)',
  },
  dark: {
    id: 'dark',
    img: './img/presets/dark.jpg',
    filter: 'brightness(0.75) contrast(1.2) saturate(1.1) sepia(0.25)',
  },
};

export const AVATAR_MODES = {
  preset: { name: 'Evolución' },
  class: { name: 'Clase' },
};

const STAGE_OVERRIDES = {
  default: new Set([0, 1, 2, 3, 4, 5]),
  medium: new Set([0]),
  tan: new Set([0]),
  dark: new Set([5]),
};

export function stageIndexForLevel(level) {
  const value = Number(level) || 1;
  let index = 0;
  for (let i = 0; i < AVATAR_STAGES.length; i += 1) {
    if (value >= AVATAR_STAGES[i].minLevel) index = i;
  }
  return index;
}

export function presetImageFor(appearance) {
  const key = appearance?.preset;
  return (AVATAR_PRESETS[key] || AVATAR_PRESETS.default).img;
}

function evolutionOverlayHTML(index) {
  const ring = `
    <g class="avatar-rune-ring">
      <circle cx="120" cy="150" r="106" stroke-dasharray="${index >= 1 ? '8 7' : '4 12'}"></circle>
      ${index >= 1 ? '<circle cx="120" cy="150" r="96" stroke-dasharray="2 12"></circle>' : ''}
    </g>`;

  const particles =
    index >= 2
      ? [
          [28, 72, 2.2],
          [212, 84, 1.8],
          [22, 200, 1.8],
          [218, 192, 2.4],
          [48, 256, 1.6],
          [192, 250, 2],
        ]
          .map(
            ([cx, cy, r]) =>
              `<circle class="avatar-particle" cx="${cx}" cy="${cy}" r="${r}" style="animation-delay:${(cx % 7) * 0.12}s"></circle>`,
          )
          .join('')
      : '';

  const eliteCorners =
    index >= 3
      ? `<path class="avatar-plate" d="M10 34 L10 10 L34 10 M230 34 L230 10 L206 10 M10 266 L10 290 L34 290 M230 266 L230 290 L206 290" fill="none" stroke-width="2"></path>`
      : '';

  const monarchWings =
    index >= 4
      ? `<path class="avatar-line avatar-crest" d="M120 26 L111 10 L120 17 L129 10 Z"></path>
         <path class="avatar-wing" d="M52 132 L14 96 M188 132 L226 96"></path>`
      : '';

  const sHalo =
    index >= 5
      ? `<circle class="avatar-halo" cx="120" cy="58" r="36"></circle>
         <path class="avatar-wing" d="M46 152 L8 122 L18 184 Z"></path>
         <path class="avatar-wing" d="M194 152 L232 122 L222 184 Z"></path>`
      : '';

  return `${ring}${eliteCorners}${monarchWings}${sHalo}<g class="avatar-particles">${particles}</g>`;
}

export function avatarSVG({
  level = 1,
  classId = null,
  appearance = null,
  size = 240,
  animate = false,
  label = 'Avatar del Jugador',
  accent = null,
} = {}) {
  const index = stageIndexForLevel(level);
  const stage = AVATAR_STAGES[index];
  const height = Math.round((size * 300) / 240);
  const app = appearance && typeof appearance === 'object' ? appearance : {};
  const presetObj = AVATAR_PRESETS[app.preset] || AVATAR_PRESETS.default;

  const isClassMode = app.mode === 'class' && classId;
  let imgSrc = `./img/stages/default/stage_${index}.jpg`;
  let filterCSS = presetObj.filter;

  if (isClassMode && index >= 3) {
    imgSrc = `./img/classes/${esc(classId)}.jpg`;
  } else if (STAGE_OVERRIDES[presetObj.id]?.has(index)) {
    imgSrc = `./img/stages/${presetObj.id}/stage_${index}.jpg`;
    filterCSS = 'none';
  }

  const classBadge =
    classId && CLASSES[classId]
      ? `<span class="avatar-class-badge" title="${esc(CLASSES[classId].name)}">${CLASSES[classId].icon}</span>`
      : '';

  return `<div class="avatar-stage avatar-stage-${index}${animate ? ' is-bursting' : ''}" style="--avatar-accent:${accent || stage.color};--avatar-filter:${filterCSS};--avatar-physique:${stage.physique}" data-stage="${stage.key}">
    <div class="avatar-art-wrap" style="width:${size}px;height:${height}px">
      <img class="avatar-art-img" src="${imgSrc}" alt="${esc(label)}">
      ${classBadge}
      <svg class="avatar-svg avatar-overlay" viewBox="0 0 240 300" width="${size}" height="${height}" aria-hidden="true">
        ${evolutionOverlayHTML(index)}
      </svg>
    </div>
    <span class="avatar-stage-label">ETAPA ${esc(stage.key)} · ${esc(stage.name)}</span>
  </div>`;
}

export function avatarRailHTML(level, { classId = null, appearance = null } = {}) {
  const current = stageIndexForLevel(level);

  return `<div class="avatar-rail" aria-label="Etapas de evolución">
    ${AVATAR_STAGES.map((stage, index) => {
      const state = index < current ? 'unlocked' : index === current ? 'current' : 'locked';
      return `<div class="avatar-rail-item ${state}" title="${esc(stage.name)} (nivel ${stage.minLevel})">
        ${avatarSVG({ level: stage.minLevel, classId, appearance, size: 58, label: `Etapa ${stage.key}: ${stage.name}` })}
        <span>${esc(stage.key)}</span>
        ${state === 'locked' ? '<i class="avatar-lock" aria-hidden="true">·</i>' : ''}
      </div>`;
    }).join('')}
  </div>`;
}
