// Gestor de subventanas flotantes del Sistema.
// Pila de ventanas, foco atrapado, cierre con Esc/backdrop y botón atrás.

import { esc } from './util.js';

let stack = [];
let lastFocus = null;
let layer = null;
let pendingBack = 0;
let deferredGuard = false;
let guard = false;

function ensureGuard() {
  if (guard) return;
  if (pendingBack > 0) {
    // Espera a que termine el retroceso en curso antes de apilar otra entrada.
    deferredGuard = true;
    return;
  }
  history.pushState({ elsWindow: true }, '');
  guard = true;
}

function releaseGuard() {
  if (!guard) return;
  guard = false;
  pendingBack += 1;
  history.back();
}

function getLayer() {
  if (!layer) layer = document.getElementById('modal-layer');
  return layer;
}

function uid() {
  return `win-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function top() {
  return stack.length ? stack[stack.length - 1] : null;
}

function resolveWindow(win, value) {
  if (win && typeof win.resolve === 'function') {
    const resolve = win.resolve;
    win.resolve = null;
    resolve(value);
  }
}

function actionsHTML(win) {
  if (!win.actions || !win.actions.length) return '';
  return `<div class="modal-actions">
    ${win.actions
      .map(
        (action, index) =>
          `<button type="button" class="btn ${action.primary ? 'btn-primary' : 'btn-ghost'}" data-window-value="${index}">${esc(action.label)}</button>`,
      )
      .join('')}
  </div>`;
}

function paint({ focus = false } = {}) {
  const el = getLayer();
  if (!el) return;

  const win = top();
  if (!win) {
    el.classList.remove('open');
    el.innerHTML = '';
    document.body.classList.remove('window-open');
    return;
  }

  el.classList.add('open');
  document.body.classList.add('window-open');

  el.innerHTML = `
    <div class="modal-backdrop" data-window-backdrop>
      <section class="modal window modal-size-${win.size} ${win.kind ? `modal-${win.kind}` : ''}"
        role="dialog" aria-modal="true" aria-label="${esc(win.title)}">
        <div class="window-bar">
          <span class="window-title">${esc(win.title)}</span>
          <span class="window-code">${esc(win.code)}</span>
          <button type="button" class="window-close" data-window-close aria-label="Cerrar ventana">✕</button>
        </div>
        ${win.subtitle ? `<div class="modal-subtitle">${esc(win.subtitle)}</div>` : ''}
        <div class="modal-body">${win.render()}</div>
        ${actionsHTML(win)}
      </section>
    </div>`;

  el.querySelector('[data-window-close]')?.addEventListener('click', () => requestClose(null));

  const backdrop = el.querySelector('[data-window-backdrop]');
  backdrop?.addEventListener('click', (event) => {
    if (event.target === backdrop && win.dismissible) requestClose(null);
  });

  el.querySelectorAll('[data-window-value]').forEach((button) => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.windowValue);
      const action = win.actions[index];
      requestClose(action ? action.value : true);
    });
  });

  if (focus) {
    const target =
      el.querySelector('[autofocus]') ||
      el.querySelector('.modal-body input:not([disabled]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])') ||
      el.querySelector('.btn-primary') ||
      el.querySelector('[data-window-close]');
    target?.focus({ preventScroll: true });
  }
}

function removeTop() {
  const win = stack.pop();
  resolveWindow(win, null);
  paint({ focus: false });

  if (!stack.length) {
    if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }
}

function requestClose(value = null) {
  const win = top();
  if (!win) return;

  resolveWindow(win, value);
  removeTop();

  if (!stack.length) releaseGuard();
}

export function openWindow({
  id,
  title = 'EL SISTEMA',
  subtitle = '',
  code = 'SYS',
  size = 'md',
  kind = '',
  body = '',
  render,
  actions = [],
  dismissible = true,
} = {}) {
  const win = {
    id: id || uid(),
    title,
    subtitle,
    code,
    size,
    kind,
    render: typeof render === 'function' ? render : () => body,
    actions,
    dismissible,
    resolve: null,
  };

  const promise = new Promise((resolve) => {
    win.resolve = resolve;
  });

  if (!stack.length) lastFocus = document.activeElement;
  stack.push(win);
  ensureGuard();
  paint({ focus: true });
  return promise;
}

export function closeTopWindow(value = null) {
  requestClose(value);
}

export function closeAllWindows() {
  if (!stack.length) return;
  for (const win of stack) resolveWindow(win, null);
  stack = [];
  paint({ focus: false });
  lastFocus = null;

  // Todas las ventanas comparten una sola entrada centinela.
  releaseGuard();
}

export function refreshWindows() {
  if (!stack.length) return;

  const panel = getLayer()?.querySelector('.modal');
  const scrollTop = panel ? panel.scrollTop : 0;
  paint({ focus: false });
  const nextPanel = getLayer()?.querySelector('.modal');
  if (nextPanel) nextPanel.scrollTop = scrollTop;
}

export function hasWindows() {
  return stack.length > 0;
}

/* Cierre con Esc, foco atrapado y sincronización con el historial. */

document.addEventListener('keydown', (event) => {
  const win = top();
  if (!win) return;

  if (event.key === 'Escape' && win.dismissible) {
    event.preventDefault();
    requestClose(null);
    return;
  }

  if (event.key !== 'Tab') return;

  const el = getLayer()?.querySelector('.modal');
  if (!el) return;
  const focusables = [...el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
    (node) => !node.disabled && node.offsetParent !== null,
  );
  if (!focusables.length) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

window.addEventListener('popstate', () => {
  if (pendingBack > 0) {
    // Este retroceso lo provocó un cierre de ventana, no el usuario.
    pendingBack -= 1;
    if (deferredGuard) {
      deferredGuard = false;
      if (stack.length) ensureGuard();
    }
    return;
  }

  // El «atrás» del usuario consumió la entrada centinela.
  guard = false;

  if (!stack.length) return;

  removeTop();

  if (stack.length) {
    // Mantén una guardia para que el siguiente «atrás» cierre otra ventana.
    ensureGuard();
  }
});
