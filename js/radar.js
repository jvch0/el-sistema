// Radar de atributos: SVG accesible y geometría pura.

import { STAT_KEYS, STAT_META } from './data.js';
import { esc, formatNumber } from './util.js';

const TAU = Math.PI * 2;

export function radarMax(stats) {
  const values = STAT_KEYS.map((key) => Number(stats?.[key]) || 0);
  const highest = values.length ? Math.max(...values) : 0;
  return Math.max(60, Math.ceil(highest / 10) * 10);
}

export function radarPoints(stats, options = {}) {
  const size = Number(options.size) || 300;
  const padding = Number(options.padding) || 48;
  const max = Number(options.max) || radarMax(stats);
  const radius = Math.max(20, size / 2 - padding);
  const center = size / 2;

  return STAT_KEYS.map((key, index) => {
    const value = Math.max(0, Math.min(max, Number(stats?.[key]) || 0));
    const angle = -Math.PI / 2 + (index * TAU) / STAT_KEYS.length;
    const distance = (value / max) * radius;
    return {
      key,
      value,
      angle,
      x: center + Math.cos(angle) * distance,
      y: center + Math.sin(angle) * distance,
      axisX: center + Math.cos(angle) * radius,
      axisY: center + Math.sin(angle) * radius,
    };
  });
}

function poly(points) {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}

export function radarSVG(stats, { baseline = null, size = 300, label = 'Atributos del Jugador', values = null } = {}) {
  const max = radarMax(stats);
  const points = radarPoints(stats, { size, max });
  const baselinePoints = baseline ? radarPoints(baseline, { size, max }) : null;
  const center = size / 2;
  const padding = 48;
  const radius = Math.max(20, size / 2 - padding);
  const rings = [0.25, 0.5, 0.75, 1];
  const showValues = values === null ? size >= 240 : !!values;
  const gradientId = `radar-fill-${Math.random().toString(36).slice(2, 8)}`;

  const ringHTML = rings
    .map((ratio) => {
      const ringPoints = STAT_KEYS.map((key, index) => {
        const angle = -Math.PI / 2 + (index * TAU) / STAT_KEYS.length;
        return `${(center + Math.cos(angle) * radius * ratio).toFixed(2)},${(center + Math.sin(angle) * radius * ratio).toFixed(2)}`;
      }).join(' ');
      return `<polygon class="radar-ring${ratio === 1 ? ' radar-ring-outer' : ''}" points="${ringPoints}"></polygon>`;
    })
    .join('');

  const axesHTML = points
    .map((point) => `<line class="radar-axis" x1="${center}" y1="${center}" x2="${point.axisX.toFixed(2)}" y2="${point.axisY.toFixed(2)}"></line>`)
    .join('');

  const labelsHTML = points
    .map((point) => {
      const lx = center + Math.cos(point.angle) * (radius + 22);
      const ly = center + Math.sin(point.angle) * (radius + 22);
      return `<text class="radar-label" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" text-anchor="middle" dominant-baseline="middle">${esc(STAT_META[point.key].abbr)}</text>`;
    })
    .join('');

  const valuesHTML = showValues
    ? points
        .map((point) => {
          const lx = center + Math.cos(point.angle) * (radius - 20);
          const ly = center + Math.sin(point.angle) * (radius - 20);
          return `<text class="radar-value" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" text-anchor="middle" dominant-baseline="middle">${formatNumber(point.value)}</text>`;
        })
        .join('')
    : '';

  const dotsHTML = points
    .map((point) => `<circle class="radar-dot" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="3"></circle>`)
    .join('');

  const baselineHTML = baselinePoints
    ? `<polygon class="radar-baseline" points="${poly(baselinePoints)}"><title>Base de tu clase</title></polygon>`
    : '';

  return `<svg class="radar-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}">
    <defs>
      <linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c084fc" stop-opacity="0.5"></stop>
        <stop offset="100%" stop-color="#7e22ce" stop-opacity="0.16"></stop>
      </linearGradient>
    </defs>
    ${ringHTML}
    ${axesHTML}
    ${baselineHTML}
    <polygon class="radar-shape" points="${poly(points)}" fill="url(#${gradientId})"></polygon>
    ${dotsHTML}
    ${valuesHTML}
    ${labelsHTML}
  </svg>`;
}

export function radarTableHTML(stats) {
  return `<table class="radar-table">
    <caption class="sr-only">Atributos del Jugador</caption>
    <tbody>
      ${STAT_KEYS.map(
        (key) => `<tr><th scope="row">${esc(STAT_META[key].name)}</th><td>${formatNumber(Number(stats?.[key]) || 0)}</td></tr>`,
      ).join('')}
    </tbody>
  </table>`;
}
