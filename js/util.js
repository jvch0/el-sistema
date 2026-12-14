// Utilidades de fecha, formato y escape compartidas por toda la app.

export function pad(n) {
  return String(n).padStart(2, '0');
}

export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

// 0 = lunes ... 6 = domingo
export function weekdayIndex(key) {
  return (parseKey(key).getDay() + 6) % 7;
}

export function mondayKey(key) {
  return addDays(key, -weekdayIndex(key));
}

// Días estrictamente entre fromKey y toKey (ambos excluidos).
export function gapDays(fromKey, toKey) {
  const out = [];
  let k = addDays(fromKey, 1);
  let guard = 0;
  while (k < toKey && guard < 400) {
    out.push(k);
    k = addDays(k, 1);
    guard += 1;
  }
  return out;
}

export function round1(n) {
  return Math.round(n * 10) / 10;
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

export function formatDate(key) {
  try {
    const text = new Intl.DateTimeFormat('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(parseKey(key));
    return text.charAt(0).toUpperCase() + text.slice(1);
  } catch {
    return key;
  }
}

export function formatShort(key) {
  try {
    return new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' }).format(parseKey(key));
  } catch {
    return key;
  }
}

export function formatDayShort(key) {
  try {
    const text = new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(parseKey(key));
    return text.charAt(0).toUpperCase() + text.slice(1);
  } catch {
    return key;
  }
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}h ${pad(m)}m` : `${m}:${pad(s)}`;
}

export function formatNumber(n) {
  try {
    return new Intl.NumberFormat('es-ES').format(n);
  } catch {
    return String(n);
  }
}
