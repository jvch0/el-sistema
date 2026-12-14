// Pantalla CUERPO: resumen y subventanas de peso, objetivo, gráfico e historial.

import {
  GOAL_RATES,
  GOAL_TYPES,
  bmi,
  bmiCategory,
  goalProgress,
  latestEntry,
  weightChart,
  weightTrend,
} from './body.js';
import { dateKey, esc, formatNumber, formatShort } from './util.js';

function card(label, value, tone = '', sub = '') {
  return `<div class="summary-card ${tone}">
    <span class="summary-label">${label}</span>
    <span class="summary-value">${value}</span>
    ${sub ? `<span class="summary-sub">${sub}</span>` : ''}
  </div>`;
}

function moduleCard(action, title, code, body, meta = '') {
  return `<button type="button" class="window module-card" data-action="${action}">
    <span class="window-bar"><span class="window-title">${esc(title)}</span><span class="window-code">${esc(code)}</span></span>
    <span class="module-body">${body}</span>
    ${meta ? `<span class="module-foot">${meta}</span>` : ''}
  </button>`;
}

function optionalNumber(value) {
  return value === '' || value === null || value === undefined ? null : Number(value);
}

function trendTone(trend, goalType) {
  if (trend.perWeek === null || !goalType) return '';
  if (goalType === 'lose') return trend.perWeek <= 0 ? 'ok' : 'warn';
  if (goalType === 'gain') return trend.perWeek >= 0 ? 'ok' : 'warn';
  return Math.abs(trend.perWeek) <= 0.3 ? 'ok' : 'warn';
}

function currentRange(game) {
  return [30, 90, 365].includes(Number(game.meta.bodyRange)) ? Number(game.meta.bodyRange) : 90;
}

function chartHTML(chart, range) {
  if (chart.empty) {
    return `<div class="chart-empty">Sin registros de peso en los últimos ${range} días.<br><span class="dim small">Añade tu peso para ver la evolución.</span></div>`;
  }

  const { plot } = chart;
  const grid = chart.grid
    .map(
      (line) =>
        `<line class="chart-grid-line" x1="${plot.left}" y1="${line.y}" x2="${plot.right}" y2="${line.y}"></line>
         <text class="chart-axis-label" x="${plot.left - 6}" y="${line.y + 3}" text-anchor="end">${formatNumber(line.value)}</text>`,
    )
    .join('');

  const target =
    chart.targetY !== null
      ? `<line class="chart-target" x1="${plot.left}" y1="${chart.targetY}" x2="${plot.right}" y2="${chart.targetY}"></line>
         <text class="chart-axis-label chart-target-label" x="${plot.right}" y="${chart.targetY - 5}" text-anchor="end">meta ${formatNumber(chart.target)} kg</text>`
      : '';

  const first = chart.points[0];
  const last = chart.points[chart.points.length - 1];
  const area =
    chart.points.length > 1
      ? `<polygon class="chart-area" points="${first.x},${plot.bottom} ${chart.polyline} ${last.x},${plot.bottom}"></polygon>`
      : '';

  const dots = chart.points
    .map(
      (point) =>
        `<circle class="chart-dot" cx="${point.x}" cy="${point.y}" r="2.8"><title>${esc(formatShort(point.date))}: ${formatNumber(point.weightKg)} kg</title></circle>`,
    )
    .join('');

  return `<svg class="chart-svg" viewBox="0 0 ${chart.width} ${chart.height}" role="img" aria-label="Evolución del peso">
    <defs>
      <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.3"></stop>
        <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"></stop>
      </linearGradient>
    </defs>
    ${grid}
    ${target}
    ${area}
    ${chart.points.length > 1 ? `<polyline class="chart-line" points="${chart.polyline}"></polyline>` : ''}
    ${dots}
    <text class="chart-axis-label" x="${plot.left}" y="${chart.height - 8}">${esc(formatShort(chart.startDate))}</text>
    <text class="chart-axis-label" x="${plot.right}" y="${chart.height - 8}" text-anchor="end">${esc(formatShort(chart.endDate))}</text>
  </svg>`;
}

function goalHTML(game) {
  const progress = goalProgress(game.body);

  if (!progress) {
    return `<p class="hint">Define un peso meta y un ritmo para ver el progreso. Sin meta, el Sistema solo registra tu evolución.</p>`;
  }

  const label = GOAL_TYPES[progress.type] ? GOAL_TYPES[progress.type].name : 'Mantener';
  const eta = progress.reached
    ? 'Meta alcanzada'
    : progress.type === 'maintain'
      ? 'Objetivo de mantenimiento'
      : `${formatNumber(progress.remainingKg)} kg restantes · ${progress.etaWeeks} semana${progress.etaWeeks === 1 ? '' : 's'}`;

  return `<div class="goal-block">
    <div class="goal-meta"><span>${esc(label)}</span><b>${progress.pct}%</b></div>
    <div class="meter"><div class="meter-fill" style="width:${progress.pct}%"></div></div>
    <div class="goal-meta">
      <span>${formatNumber(progress.currentKg)} → ${formatNumber(progress.targetKg)} kg</span>
      <span>${eta}</span>
    </div>
  </div>`;
}

function historyHTML(entries) {
  if (!entries.length) {
    return '<p class="empty">Aún no hay registros. Empieza con tu peso de hoy.</p>';
  }

  const rows = [...entries]
    .reverse()
    .slice(0, 60)
    .map((entry) => {
      const meta = [];
      if (entry.waistCm) meta.push(`cintura ${formatNumber(entry.waistCm)} cm`);
      if (entry.bodyFat) meta.push(`${formatNumber(entry.bodyFat)} % grasa`);
      if (entry.note) meta.push(entry.note);

      return `<li class="weight-item">
        <span class="weight-date">${esc(formatShort(entry.date))}</span>
        <span class="weight-value">${formatNumber(entry.weightKg)} kg</span>
        <span class="weight-meta">${meta.length ? esc(meta.join(' · ')) : '<span class="dim">sin notas</span>'}</span>
        <button type="button" class="icon-btn" data-action="body-delete" data-date="${esc(entry.date)}" aria-label="Borrar registro del ${esc(entry.date)}">✕</button>
      </li>`;
    })
    .join('');

  return `<ul class="weight-list">${rows}</ul>`;
}

export function renderBody(game) {
  const body = game.body || {};
  const entries = body.entries || [];
  const latest = latestEntry(entries);
  const bmiValue = bmi(latest?.weightKg, body.heightCm);
  const category = bmiCategory(bmiValue);
  const trend = weightTrend(entries, { days: 30 });
  const goalType = body.goal?.type || 'maintain';
  const trendValue =
    trend.perWeek === null
      ? '—'
      : `${trend.perWeek > 0 ? '+' : ''}${formatNumber(trend.perWeek)} kg/sem`;
  const progress = goalProgress(body);

  return `<div class="page-head"><h1>CUERPO</h1><p class="dim">Peso, altura y evolución del Jugador.</p></div>

    <div class="summary-grid">
      ${card('PESO ACTUAL', latest ? `${formatNumber(latest.weightKg)} kg` : '—', '', latest ? esc(formatShort(latest.date)) : 'sin registros')}
      ${card('IMC', bmiValue === null ? '—' : formatNumber(bmiValue), category.id === 'normal' ? 'ok' : category.id === 'unknown' ? '' : category.id === 'obese' ? 'fail' : 'warn', esc(category.name))}
      ${card('ALTURA', body.heightCm ? `${formatNumber(body.heightCm)} cm` : '—', '', body.heightCm ? 'para el IMC' : 'pendiente')}
      ${card('TENDENCIA 30 D', trendValue, trendTone(trend, goalType), trend.points >= 2 ? `${trend.points} registros` : 'faltan datos')}
    </div>

    <div class="module-grid module-grid-2">
      ${moduleCard(
        'open-body-weight',
        'REGISTRAR PESO',
        'WEIGHT',
        `<span class="module-big">${latest ? `${formatNumber(latest.weightKg)} kg` : '—'}</span><small>Último registro: ${latest ? esc(formatShort(latest.date)) : 'sin datos'}</small>`,
        'Añade peso, cintura y notas',
      )}
      ${moduleCard(
        'open-body-goal',
        'DATOS Y OBJETIVO',
        'BODY',
        `<span class="module-big">${body.heightCm ? `${formatNumber(body.heightCm)} cm` : '—'}</span>
         <span class="meter"><span class="meter-fill" style="width:${progress ? progress.pct : 0}%"></span></span>
         <small>${progress ? `${progress.pct}% hacia ${formatNumber(progress.targetKg)} kg` : 'Sin objetivo definido'}</small>`,
        'Altura, meta y ritmo',
      )}
      ${moduleCard(
        'open-body-chart',
        'GRÁFICO',
        `${currentRange(game)} D`,
        `<span class="module-big">${trendValue}</span><small>${entries.length} registro${entries.length === 1 ? '' : 's'} en total</small>`,
        'Evolución del peso',
      )}
      ${moduleCard(
        'open-body-history',
        'HISTORIAL',
        `${entries.length}`,
        `<span class="module-big">${entries.length}</span><small>Registros guardados</small>`,
        'Consulta y borra registros',
      )}
    </div>`;
}

export function bodyWeightFormHTML(game) {
  const latest = latestEntry(game.body?.entries || []);

  return `<div class="settings-body">
    <div class="form-grid">
      <label class="field">
        <span class="field-label">FECHA</span>
        <input id="weight-date" class="input" type="date" max="${dateKey()}" value="${dateKey()}">
      </label>
      <label class="field">
        <span class="field-label">PESO (KG)</span>
        <input id="weight-value" class="input" type="number" min="20" max="400" step="0.1" placeholder="${latest ? formatNumber(latest.weightKg) : '80'}">
      </label>
      <label class="field">
        <span class="field-label">CINTURA (CM) · OPCIONAL</span>
        <input id="weight-waist" class="input" type="number" min="30" max="250" step="0.1" placeholder="—">
      </label>
      <label class="field">
        <span class="field-label">% GRASA · OPCIONAL</span>
        <input id="weight-fat" class="input" type="number" min="2" max="70" step="0.1" placeholder="—">
      </label>
      <label class="field span-2">
        <span class="field-label">NOTA · OPCIONAL</span>
        <input id="weight-note" class="input" type="text" maxlength="140" placeholder="En ayunas, después de entrenar…">
      </label>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-primary" data-action="body-add-weight">GUARDAR REGISTRO</button>
      <span class="hint">Si ya existe un registro de esa fecha, se actualiza.</span>
    </div>
  </div>`;
}

export function bodyGoalFormHTML(game) {
  const body = game.body || {};
  const goalType = body.goal?.type || 'maintain';
  const rate = body.goal?.rateKgPerWeek ?? 0.5;
  const target = body.goal?.targetWeightKg ?? '';

  return `<div class="settings-body">
    <div class="form-grid">
      <label class="field">
        <span class="field-label">ALTURA (CM)</span>
        <input id="body-height" class="input" type="number" min="80" max="250" step="0.1" value="${body.heightCm ?? ''}" placeholder="180">
      </label>
      <label class="field">
        <span class="field-label">OBJETIVO</span>
        <select id="goal-type" class="select">
          ${Object.values(GOAL_TYPES)
            .map((item) => `<option value="${item.id}"${goalType === item.id ? ' selected' : ''}>${esc(item.name)}</option>`)
            .join('')}
        </select>
      </label>
      <label class="field">
        <span class="field-label">PESO META (KG)</span>
        <input id="goal-target" class="input" type="number" min="20" max="400" step="0.1" value="${target}" placeholder="75">
      </label>
      <label class="field">
        <span class="field-label">RITMO (KG/SEMANA)</span>
        <select id="goal-rate" class="select">
          ${GOAL_RATES.map(
            (value) =>
              `<option value="${value}"${Number(rate) === value ? ' selected' : ''}>${value.toFixed(2).replace('.', ',')} kg</option>`,
          ).join('')}
        </select>
      </label>
    </div>
    ${goalHTML(game)}
    <div class="form-actions">
      <button type="button" class="btn btn-primary" data-action="save-body">GUARDAR DATOS</button>
      <span class="hint">El IMC es orientativo; no sustituye a un profesional sanitario.</span>
    </div>
  </div>`;
}

export function bodyChartHTML(game) {
  const range = currentRange(game);
  const chart = weightChart(game.body || {}, { days: range });

  return `<div class="window-toolbar">
      <span class="range-tabs">
        ${[30, 90, 365]
          .map(
            (value) =>
              `<button type="button" class="range-btn${range === value ? ' active' : ''}" data-action="body-range" data-range="${value}">${value} d</button>`,
          )
          .join('')}
      </span>
    </div>
    ${chartHTML(chart, range)}`;
}

export function bodyHistoryHTML(game) {
  const entries = game.body?.entries || [];
  return `<div class="settings-body">${historyHTML(entries)}</div>`;
}

export function readBodyForm(scope = document) {
  const height = scope.querySelector('#body-height');
  const type = scope.querySelector('#goal-type');
  const target = scope.querySelector('#goal-target');
  const rate = scope.querySelector('#goal-rate');
  if (!height || !type || !target || !rate) return null;

  return {
    heightCm: height.value.trim() === '' ? null : Number(height.value),
    goal: {
      type: type.value,
      targetWeightKg: target.value.trim() === '' ? null : Number(target.value),
      rateKgPerWeek: Number(rate.value),
    },
  };
}

export function readWeightForm(scope = document) {
  const date = scope.querySelector('#weight-date');
  const weight = scope.querySelector('#weight-value');
  if (!date || !weight || date.value.trim() === '' || weight.value.trim() === '') return null;

  return {
    date: date.value,
    weightKg: Number(weight.value),
    waistCm: optionalNumber(scope.querySelector('#weight-waist')?.value.trim()),
    bodyFat: optionalNumber(scope.querySelector('#weight-fat')?.value.trim()),
    note: scope.querySelector('#weight-note')?.value || '',
  };
}
