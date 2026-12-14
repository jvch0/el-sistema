// Orquestador: arranque, navegación, acciones y eventos del día.

import { loadGame, saveGame, clearGame } from './db.js';
import {
  createGame,
  ensureToday,
  hydrateGame,
  toggleTask,
  completeQuest,
  restToday,
  canRestToday,
  payPenalty,
  assignStat,
  setName,
  syncPendingLevelUp,
  isDumbLockLocked,
  needsDumbLockAcceptance,
  acceptDumbLock,
  useDumbLockPass,
  setSystemMode,
  setDumbLockMinutes,
  penaltyExercisesFor,
} from './game.js';
import { addHabit, removeHabit, toggleHabitToday } from './habits.js';
import { rankForLevel } from './progression.js';
import { addWeightEntry, removeWeightEntry, setGoal, setHeight } from './body.js';
import {
  allFoods,
  createCustomFood,
  customFoods,
  sanitizePantry,
  setCustomFoods,
} from './foods.js';
import { createCustomRecipe, customRecipes, setCustomRecipes } from './recipes.js';
import { SLOT_LABELS, nutritionSummary } from './nutrition.js';
import { generatePlan, swapMeal } from './planner.js';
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
} from './milestones.js';
import { CLASSES, STAT_META } from './data.js';
import { dateKey, formatDate, formatNumber, round1, esc } from './util.js';
import {
  bodyChartHTML,
  bodyGoalFormHTML,
  bodyHistoryHTML,
  bodyWeightFormHTML,
  readBodyForm,
  readWeightForm,
} from './ui-body.js';
import {
  nutritionPantryHTML,
  nutritionPlanHTML,
  nutritionProfileHTML,
  nutritionRecipesHTML,
  nutritionShoppingHTML,
  pantryUnitOptionsHTML,
  readCustomFoodForm,
  readCustomRecipeForm,
  readPantryForm,
  readProfileForm,
  recipeIngredientRowHTML,
} from './ui-nutrition.js';
import { closeAllWindows, openWindow, refreshWindows } from './windows.js';
import * as UI from './ui.js';

const root = document.getElementById('app');

let game = null;
let screen = 'dashboard';
let syncing = false;
let ticker = null;
let deferredInstallPrompt = null;

/* ------------------------------------------------------------------ */
/* Infraestructura                                                     */
/* ------------------------------------------------------------------ */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

async function persist() {
  if (!game) return;
  UI.setSound(game.settings.sound !== false);
  UI.setMusic(game.settings.music !== false);
  try {
    await saveGame(game);
  } catch (error) {
    console.error(error);
    UI.toast('No se pudo guardar el progreso.', 'error');
  }
}

function refresh() {
  const scrollY = window.scrollY;
  if (!game) {
    UI.renderBoot(root);
    return;
  }
  UI.setSound(game.settings.sound !== false);
  UI.setMusic(game.settings.music !== false);
  UI.renderGame(root, game, screen);
  refreshWindows();
  window.scrollTo(0, scrollY);
}

function syncAndroidDumbLock() {
  const bridge = window.AndroidBridge;
  if (!bridge) return;
  if (isDumbLockLocked(game) && typeof bridge.startDumbLock === 'function') {
    const p = game.pendingPenalty;
    const exercises = Array.isArray(p.exercises) && p.exercises.length ? p.exercises : penaltyExercisesFor(game);
    const text = exercises.map((ex) => `• ${ex.name}: ${ex.target}`).join('\n');
    bridge.startDumbLock(Number(p.dumbLockUntil), 'SISTEMA REAL · PENALIZACIÓN', text);
  } else if (!isDumbLockLocked(game) && typeof bridge.stopDumbLock === 'function') {
    bridge.stopDumbLock();
  }
}

function openModePrompt() {
  return openWindow({
    title: 'SELECCIÓN DE MODO',
    code: 'SYSTEM MODE',
    size: 'md',
    render: () => UI.modePromptHTML(game),
  });
}

let tutorialStep = 0;

function openTutorial(step = 0) {
  tutorialStep = Math.max(0, Number(step) || 0);
  return openWindow({
    title: 'GUÍA DEL SISTEMA',
    code: 'TUTORIAL',
    size: 'md',
    render: () => UI.tutorialWindowHTML(tutorialStep),
    onClose: () => {
      if (game?.meta?.tutorialPending) {
        game.meta.tutorialPending = false;
        persist();
      }
    },
  });
}

async function init() {
  registerServiceWorker();
  UI.initAudio();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    UI.setInstallReady(true);
    if (game) refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    UI.setInstallReady(false);
    if (game) refresh();
  });

  try {
    game = hydrateGame(await loadGame());
  } catch (error) {
    console.error(error);
    UI.toast('No se pudo abrir la base de datos local.', 'error');
  }

  if (!game) {
    refresh();
    return;
  }

  const events = ensureToday(game);
  await persist();
  refresh();
  syncAndroidDumbLock();
  handleEvents(events);
  startTicker();

  if (!needsDumbLockAcceptance(game) && !isDumbLockLocked(game) && game.meta?.tutorialPending) {
    openTutorial(0);
  } else if (!needsDumbLockAcceptance(game) && !isDumbLockLocked(game) && !sessionStorage.getItem('el_sistema_mode_prompted')) {
    sessionStorage.setItem('el_sistema_mode_prompted', '1');
    openModePrompt();
  }
}

function startTicker() {
  if (ticker) return;

  ticker = window.setInterval(() => {
    if (!game) return;
    UI.updateCountdowns();

    const penaltyExpired = game.pendingPenalty && Date.now() > game.pendingPenalty.deadline;
    const dayChanged = game.current && game.current.date !== dateKey();
    const lockWasActive = game.pendingPenalty?.dumbLockState === 'active' && !isDumbLockLocked(game);
    if (lockWasActive) {
      game.pendingPenalty.dumbLockState = 'expired';
      persist().then(() => {
        refresh();
        syncAndroidDumbLock();
        UI.sfx('notify');
        UI.toast('Tiempo de bloqueo DumbLock cumplido.');
      });
    }
    if (penaltyExpired || dayChanged) syncDay();
  }, 15000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncDay();
  });
}

async function syncDay() {
  if (!game || syncing) return;
  syncing = true;

  try {
    const events = ensureToday(game);
    if (events.length) {
      await persist();
      refresh();
      if (events.some((event) => event.type === 'new-quest')) {
        UI.toast('Nuevo quest diario generado.');
      }
      handleEvents(events);
    }
  } finally {
    syncing = false;
  }
}

async function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'quest-failed') {
      UI.sfx('penalty');
      await UI.showModal({
        kind: 'penalty',
        title: 'HAS INCUMPLIDO EL QUEST',
        subtitle: formatDate(event.date),
        body: `<p>El Sistema ha abierto la <b>Zona de Penalización</b>. Tienes 24 horas para completar <b>10 minutos de cardio</b>.</p>
          <p class="dim small">Si el contador llega a cero, perderás un 10% de tu XP actual.</p>`,
        actions: [{ label: 'ACEPTAR EL CASTIGO', value: true, primary: true }],
      });
    } else if (event.type === 'penalty-expired') {
      UI.sfx('penalty');
      await UI.showModal({
        kind: 'penalty',
        title: 'PENALIZACIÓN EXPIRADA',
        body: `<p>No completaste la Zona de Penalización a tiempo.</p>
          <p class="loss">−${formatNumber(event.loss)} XP</p>`,
        actions: [{ label: 'CONTINUAR', value: true, primary: true }],
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Acciones                                                            */
/* ------------------------------------------------------------------ */

async function awake() {
  const input = root.querySelector('#boot-name');
  const name = input ? input.value : '';
  const classId = UI.getSelectedClass();

  if (!name.trim()) {
    UI.toast('El Sistema requiere un nombre.', 'error');
    if (input) input.focus();
    return;
  }

  game = createGame(name, classId);
  game.meta.tutorialPending = true;
  const events = ensureToday(game);
  await persist();
  UI.sfx('notify');
  refresh();

  await UI.showModal({
    kind: 'levelup',
    title: 'HAS DESPERTADO COMO JUGADOR',
    subtitle: game.player.name,
    body: `<p class="modal-lead">El Sistema te ha reconocido. Desde hoy, cada día cuenta.</p>
      <div class="reward-grid">
        <div class="reward"><span>NIVEL</span><b>${game.player.level}</b></div>
        <div class="reward"><span>RANGO</span><b>${rankForLevel(game.player.level).rank}</b></div>
        <div class="reward"><span>CLASE</span><b>${esc(CLASSES[game.player.class] ? CLASSES[game.player.class].name : 'Jugador')}</b></div>
      </div>
      <p class="dim small">Se ha generado tu primer quest diario. Completa todas las tareas y pulsa «FINALIZAR QUEST».</p>`,
    actions: [{ label: 'ACEPTAR', value: true, primary: true }],
  });

  handleEvents(events.filter((event) => event.type !== 'new-quest'));
  startTicker();
  if (game.meta.tutorialPending) openTutorial(0);
}

async function mutate(fn) {
  const result = fn(game);
  await persist();
  refresh();
  return result;
}

async function finishQuest() {
  const result = completeQuest(game);

  if (!result.ok) {
    UI.toast(
      result.reason === 'unfinished' ? 'Aún quedan tareas pendientes.' : 'No hay un quest activo.',
      'error',
    );
    return;
  }

  const leveledUp = result.level.leveled > 0;
  if (leveledUp) game.meta.lastLevelUp = Date.now();
  await persist();
  refresh();

  UI.sfx(leveledUp ? 'levelup' : 'complete');

  const levelBody = leveledUp
    ? `<div class="levelup-banner">
        <span>NIVEL ${result.level.from}</span>
        <span class="arrow">→</span>
        <span class="big">${result.level.to}</span>
      </div>
      <p class="dim small">Has ganado <b>+${result.level.leveled * 3} puntos de stat</b>. Asígnalos desde la Ventana de Estado.</p>`
    : result.level.held
      ? `<p class="dim small">⚖ <b>Ascenso retenido:</b> ${esc(result.bodyAlignment?.reason || 'Alinea tu peso objetivo para subir de nivel.')}</p>`
      : '';

  const gainRows = Object.keys(result.gains)
    .map(
      (key) =>
        `<div class="gain-row"><span>${STAT_META[key] ? STAT_META[key].name : key}</span><b>+${round1(result.gains[key])}</b></div>`,
    )
    .join('');

  await UI.showModal({
    kind: leveledUp ? 'levelup' : 'complete',
    title: leveledUp ? '¡HAS SUBIDO DE NIVEL!' : '¡QUEST COMPLETADO!',
    subtitle: `+${formatNumber(result.xp)} XP`,
    body: `${levelBody}
      <div class="reward-grid">
        <div class="reward"><span>XP</span><b>+${formatNumber(result.xp)}</b></div>
        <div class="reward"><span>RACHA</span><b>${result.streak} día${result.streak === 1 ? '' : 's'}</b></div>
        <div class="reward"><span>RANGO</span><b>${rankForLevel(game.player.level).rank}</b></div>
      </div>
      <div class="gain-list">${gainRows}</div>`,
    actions: [{ label: 'CONTINUAR', value: true, primary: true }],
  });

  await offerMilestones();
}

async function restDay() {
  if (!canRestToday(game)) {
    UI.toast('No te quedan descansos esta semana.', 'error');
    return;
  }

  const quest = game.current;
  const partial = quest && quest.tasks.some((task) => task.done);

  const confirmed = await UI.showModal({
    kind: 'info',
    title: 'DÍA DE DESCANSO',
    body: `<p>¿Marcar hoy como descanso? La racha se mantiene, pero no ganarás XP.</p>
      ${partial ? '<p class="dim small">Se perderá el progreso parcial de hoy.</p>' : ''}`,
    actions: [
      { label: 'CANCELAR', value: false },
      { label: 'DESCANSAR', value: true, primary: true },
    ],
  });

  if (!confirmed) return;

  const result = restToday(game);
  if (!result.ok) {
    UI.toast('No se pudo marcar el descanso.', 'error');
    return;
  }

  await persist();
  refresh();
  UI.sfx('notify');
  UI.toast('Día de descanso registrado. La racha sigue viva.');
}

async function assignPoint(key) {
  const result = assignStat(game, key);
  if (!result.ok) {
    UI.toast('No hay puntos de stat disponibles.', 'error');
    return;
  }

  UI.sfx('click');
  await persist();
  refresh();
}

async function completePenalty() {
  const result = payPenalty(game);

  if (!result.ok) {
    if (result.reason === 'expired') {
      UI.toast('La penalización ya expiró.', 'error');
      await syncDay();
    } else {
      UI.toast('No hay penalización pendiente.', 'error');
    }
    return;
  }

  await persist();
  refresh();
  UI.sfx('complete');

  await UI.showModal({
    kind: 'complete',
    title: 'PENALIZACIÓN CUMPLIDA',
    subtitle: `+${result.bonus} XP`,
    body: `<p>Has purgado la deuda con el Sistema. La Zona de Penalización se cierra.</p>
      ${result.level.leveled ? `<p class="levelup-line">NIVEL ${result.level.from} → ${result.level.to}</p>` : ''}`,
    actions: [{ label: 'CONTINUAR', value: true, primary: true }],
  });
}

async function saveName() {
  const input = document.querySelector('#settings-name');
  if (!setName(game, input ? input.value : '')) {
    UI.toast('El nombre no puede estar vacío.', 'error');
    return;
  }

  await persist();
  refresh();
  UI.sfx('notify');
  UI.toast('Nombre actualizado.');
}

async function toggleSound() {
  game.settings.sound = !game.settings.sound;
  UI.setSound(game.settings.sound);
  await persist();
  refresh();
  if (game.settings.sound) UI.sfx('notify');
}

async function toggleMusic() {
  game.settings.music = game.settings.music === false;
  UI.setMusic(game.settings.music);
  await persist();
  refresh();
}

function exportBackup() {
  const name = `el-sistema-${dateKey()}.json`;
  const json = JSON.stringify(game, null, 2);
  const bridge = window.AndroidBridge;

  // APK Android: diálogo nativo «Guardar como» (la WebView no descarga blobs).
  if (bridge && typeof bridge.saveJson === 'function') {
    const started = bridge.saveJson(name, json);
    if (started) {
      UI.sfx('notify');
      return;
    }
    UI.toast('No se pudo abrir el guardado del respaldo.', 'error');
    return;
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  UI.sfx('notify');
  UI.toast('Respaldo exportado.');
}

async function importBackup(file) {
  try {
    const text = await file.text();
    const parsed = hydrateGame(JSON.parse(text));
    if (!parsed) throw new Error('Formato inválido');

    const confirmed = await UI.showModal({
      kind: 'info',
      title: 'IMPORTAR RESPALDO',
      body: `<p>Se reemplazará tu progreso actual por el del archivo.</p>
        <p class="dim small">Jugador: <b>${esc(parsed.player.name)}</b> · Nivel ${parsed.player.level}</p>`,
      actions: [
        { label: 'CANCELAR', value: false },
        { label: 'IMPORTAR', value: true, primary: true },
      ],
    });

    if (!confirmed) return;

    game = parsed;
    const events = ensureToday(game);
    await persist();
    refresh();
    UI.sfx('complete');
    UI.toast('Respaldo importado.');
    handleEvents(events.filter((event) => event.type !== 'new-quest'));
  } catch (error) {
    console.error(error);
    UI.toast('El archivo no es un respaldo válido.', 'error');
  }
}

async function resetGame() {
  const confirmed = await UI.showModal({
    kind: 'penalty',
    title: 'REINICIAR PROGRESO',
    body: `<p>Se borrarán el jugador, los quests y todo el historial de este dispositivo.</p>
      <p class="dim small">Exporta un respaldo antes si quieres conservarlo. Esta acción no se puede deshacer.</p>`,
    actions: [
      { label: 'CANCELAR', value: false },
      { label: 'BORRAR TODO', value: true, primary: true },
    ],
  });

  if (!confirmed) return;

  await clearGame();
  game = null;
  screen = 'dashboard';
  refresh();
  UI.toast('Progreso borrado. El Sistema espera a un nuevo Jugador.');
}

/* ------------------------------------------------------------------ */
/* Cuerpo y nutrición                                                  */
/* ------------------------------------------------------------------ */

async function saveBodyData() {
  const form = readBodyForm(document);
  if (!form) {
    UI.toast('No se pudieron leer los datos del cuerpo.', 'error');
    return;
  }

  const height = setHeight(game.body, form.heightCm);
  if (!height.ok) {
    UI.toast('La altura debe estar entre 80 y 250 cm.', 'error');
    return;
  }

  const goal = setGoal(game.body, form.goal);
  if (!goal.ok) {
    UI.toast('El peso meta debe estar entre 20 y 400 kg.', 'error');
    return;
  }

  const sync = syncPendingLevelUp(game);
  if (sync.leveled > 0) game.meta.lastLevelUp = Date.now();
  await persist();
  refresh();
  UI.sfx(sync.leveled > 0 ? 'levelup' : 'notify');
  UI.toast(sync.leveled > 0 ? `¡Objetivo alineado! Subiste al nivel ${sync.to}.` : 'Datos del cuerpo guardados.');
}

async function addBodyWeight() {
  const form = readWeightForm(document);
  if (!form) {
    UI.toast('Indica la fecha y el peso.', 'error');
    return;
  }

  const result = addWeightEntry(game.body, form);
  if (!result.ok) {
    UI.toast('El peso debe estar entre 20 y 400 kg.', 'error');
    return;
  }

  const sync = syncPendingLevelUp(game);
  if (sync.leveled > 0) game.meta.lastLevelUp = Date.now();
  await persist();
  refresh();
  UI.sfx(sync.leveled > 0 ? 'levelup' : 'complete');
  UI.toast(
    sync.leveled > 0
      ? `¡Peso alineado! Subiste al nivel ${sync.to}.`
      : result.replaced
        ? 'Registro de ese día actualizado.'
        : 'Peso registrado.',
  );
}

async function deleteBodyWeight(date) {
  if (!date) return;

  const result = removeWeightEntry(game.body, date);
  if (!result.ok) {
    UI.toast('No se encontró ese registro.', 'error');
    return;
  }

  await persist();
  refresh();
  UI.sfx('click');
  UI.toast('Registro eliminado.');
}

async function changeBodyRange(range) {
  const value = Number(range);
  if (![30, 90, 365].includes(value)) return;
  game.meta.bodyRange = value;
  await persist();
  refresh();
  UI.sfx('click');
}

async function saveNutritionProfile() {
  const profile = readProfileForm(document);
  if (!profile) {
    UI.toast('Revisa la edad: debe estar entre 14 y 100.', 'error');
    return;
  }

  game.nutrition.profile = profile;
  await persist();
  refresh();
  UI.sfx('notify');
  UI.toast('Perfil del nutricionista guardado.');
}

async function addPantryItem() {
  const item = readPantryForm(document);
  if (!item) {
    UI.toast('Elige un alimento y una cantidad válida.', 'error');
    return;
  }

  game.pantry = sanitizePantry([...game.pantry, item]);
  await persist();
  refresh();
  UI.sfx('click');
  UI.toast('Despensa actualizada.');
}

async function removePantryItem(foodId) {
  if (!foodId) return;
  game.pantry = game.pantry.filter((item) => item.foodId !== foodId);
  await persist();
  refresh();
  UI.sfx('click');
}

async function clearPantry() {
  const confirmed = await UI.showModal({
    kind: 'info',
    title: 'VACIAR DESPENSA',
    body: '<p>Se quitarán todos los alimentos registrados. La lista de compra no los descontará.</p>',
    actions: [
      { label: 'CANCELAR', value: false },
      { label: 'VACIAR', value: true, primary: true },
    ],
  });

  if (!confirmed) return;

  game.pantry = [];
  await persist();
  refresh();
  UI.toast('Despensa vacía.');
}

async function generateWeeklyPlan() {
  const summary = nutritionSummary(game.nutrition.profile, game.body);
  if (!summary.ready) {
    UI.toast('Completa tu peso y altura en CUERPO.', 'error');
    return;
  }

  if (game.nutrition.plan || game.nutrition.pantryPlan) {
    const confirmed = await UI.showModal({
      kind: 'info',
      title: 'REGENERAR PLANES',
      body: `<p>Se reemplazarán los dos planes actuales por versiones nuevas de 7 días:</p>
        <ul class="notice-list">
          <li><b>Con mi despensa</b>: solo usa lo que tienes.</li>
          <li><b>Recomendado</b>: prioriza la despensa y completa con compra.</li>
        </ul>
        <p class="dim small">Objetivo: <b>${formatNumber(summary.target.kcal)} kcal</b> · ${formatNumber(summary.macros.protein)} g de proteína.</p>`,
      actions: [
        { label: 'CANCELAR', value: false },
        { label: 'GENERAR', value: true, primary: true },
      ],
    });
    if (!confirmed) return;
  }

  const seed = Date.now();
  const recommended = generatePlan({
    profile: game.nutrition.profile,
    targets: summary.target,
    pantry: game.pantry,
    seed,
    mode: 'recommended',
  });

  if (!recommended.ok) {
    const reason =
      recommended.reason === 'no-recipes'
        ? `No hay recetas compatibles para ${SLOT_LABELS[recommended.slot] || recommended.slot} del día ${recommended.day}. Revisa dieta, alergias y alimentos no deseados.`
        : 'No se pudo generar el plan. Revisa tu perfil y tus datos físicos.';
    UI.toast(reason, 'error');
    return;
  }

  const pantryResult = generatePlan({
    profile: game.nutrition.profile,
    targets: summary.target,
    pantry: game.pantry,
    seed: seed + 1,
    mode: 'pantry',
  });

  game.nutrition.plan = recommended.plan;
  game.nutrition.pantryPlan = pantryResult.ok ? pantryResult.plan : null;
  game.nutrition.view = pantryResult.ok ? 'pantry' : 'recommended';
  await persist();
  refresh();
  UI.sfx('complete');
  UI.toast(
    pantryResult.ok
      ? 'Dos planes generados: despensa y recomendado.'
      : 'Plan recomendado generado; no se pudo crear el de despensa.',
  );
}

async function swapPlanMeal(dayIndex, mealIndex, mode) {
  const planMode = mode === 'pantry' ? 'pantry' : 'recommended';
  const plan = planMode === 'pantry' ? game.nutrition.pantryPlan : game.nutrition.plan;
  if (!plan) return;

  const summary = nutritionSummary(game.nutrition.profile, game.body);
  if (!summary.ready) {
    UI.toast('Completa tu peso y altura en CUERPO.', 'error');
    return;
  }

  const result = swapMeal(plan, Number(dayIndex), Number(mealIndex), {
    profile: game.nutrition.profile,
    pantry: game.pantry,
    seed: Date.now(),
  });

  if (!result.ok) {
    UI.toast('No hay otra receta compatible para esa comida.', 'error');
    return;
  }

  if (planMode === 'pantry') game.nutrition.pantryPlan = result.plan;
  else game.nutrition.plan = result.plan;
  game.nutrition.view = planMode;
  await persist();
  refresh();
  UI.sfx('click');
}

async function setPlanView(view) {
  const next = view === 'pantry' ? 'pantry' : 'recommended';
  if (game.nutrition.view === next) return;
  game.nutrition.view = next;
  await persist();
  refresh();
  UI.sfx('click');
}

async function addCustomFood() {
  const form = readCustomFoodForm(document);
  const food = form ? createCustomFood(form) : null;
  if (!food) {
    UI.toast('Revisa el nombre y los valores del ingrediente.', 'error');
    return;
  }

  if (allFoods().some((item) => item.name.toLowerCase() === food.name.toLowerCase())) {
    UI.toast('Ya existe un ingrediente con ese nombre.', 'error');
    return;
  }

  game.nutrition.customFoods = [...(game.nutrition.customFoods || []), food];
  setCustomFoods(game.nutrition.customFoods);
  await persist();
  refresh();
  UI.sfx('complete');
  UI.toast('Ingrediente añadido a tu base local.');
}

async function removeCustomFood(foodId) {
  if (!foodId) return;
  const used = (game.nutrition.customRecipes || []).some((recipe) =>
    recipe.ingredients.some((ingredient) => ingredient.foodId === foodId),
  );
  if (used) {
    UI.toast('No puedes eliminarlo: se usa en una receta propia.', 'error');
    return;
  }

  game.nutrition.customFoods = customFoods().filter((item) => item.id !== foodId);
  game.pantry = game.pantry.filter((item) => item.foodId !== foodId);
  setCustomFoods(game.nutrition.customFoods);
  await persist();
  refresh();
  UI.sfx('click');
  UI.toast('Ingrediente eliminado.');
}

async function addCustomRecipe() {
  const form = readCustomRecipeForm(document);
  const recipe = form ? createCustomRecipe(form) : null;
  if (!recipe) {
    UI.toast('Revisa el nombre, los ingredientes y la preparación.', 'error');
    return;
  }

  game.nutrition.customRecipes = [...(game.nutrition.customRecipes || []), recipe];
  setCustomRecipes(game.nutrition.customRecipes);
  await persist();
  refresh();
  UI.sfx('complete');
  UI.toast('Receta añadida al planificador.');
}

async function removeCustomRecipe(recipeId) {
  if (!recipeId) return;
  game.nutrition.customRecipes = customRecipes().filter((recipe) => recipe.id !== recipeId);
  setCustomRecipes(game.nutrition.customRecipes);
  await persist();
  refresh();
  UI.sfx('click');
  UI.toast('Receta eliminada.');
}

function addRecipeRow() {
  const container = document.querySelector('#recipe-rows');
  if (!container) return;
  container.insertAdjacentHTML('beforeend', recipeIngredientRowHTML(container.children.length));
  UI.sfx('click');
}

function removeRecipeRow(button) {
  const row = button?.closest('.recipe-row');
  if (!row) return;
  const container = row.parentElement;
  row.remove();
  if (container && !container.children.length) container.insertAdjacentHTML('beforeend', recipeIngredientRowHTML(0));
  UI.sfx('click');
}

/* ------------------------------------------------------------------ */
/* Subventanas del Sistema                                            */
/* ------------------------------------------------------------------ */

function openQuestWindow() {
  UI.sfx('click');
  return openWindow({
    title: 'QUEST DIARIO',
    code: game.current ? formatDate(game.current.date) : 'SIN QUEST',
    size: 'lg',
    render: () => UI.questWindowHTML(game),
  });
}

function openAttributesWindow() {
  UI.sfx('click');
  return openWindow({
    title: 'ATRIBUTOS',
    code: 'RADAR',
    size: 'lg',
    render: () => UI.attributesWindowHTML(game),
  });
}

function openEvolutionWindow() {
  UI.sfx('click');
  return openWindow({
    title: 'EVOLUCIÓN',
    code: 'AVATAR',
    size: 'lg',
    render: () => UI.evolutionWindowHTML(game),
  });
}

function openRewardsWindow() {
  UI.sfx('click');
  return openWindow({
    title: 'RECOMPENSAS',
    code: 'HONOR',
    size: 'lg',
    render: () => UI.rewardsWindowHTML(game),
  });
}

function openBodyWindow(kind) {
  const titles = {
    weight: ['REGISTRAR PESO', 'WEIGHT'],
    goal: ['DATOS Y OBJETIVO', 'BODY'],
    chart: ['EVOLUCIÓN DEL PESO', 'CHART'],
    history: ['HISTORIAL DE PESO', 'LOG'],
  };
  const [title, code] = titles[kind] || ['CUERPO', 'BODY'];
  const render = {
    weight: () => bodyWeightFormHTML(game),
    goal: () => bodyGoalFormHTML(game),
    chart: () => bodyChartHTML(game),
    history: () => bodyHistoryHTML(game),
  }[kind];
  if (!render) return null;

  UI.sfx('click');
  return openWindow({ title, code, size: kind === 'chart' ? 'lg' : 'md', render });
}

function openNutritionWindow(kind) {
  const titles = {
    profile: ['PERFIL DEL NUTRICIONISTA', 'PROFILE'],
    pantry: ['MI DESPENSA', `${(game.pantry || []).length} ALIMENTOS`],
    recipes: ['MIS RECETAS', 'CUSTOM'],
    plan: ['PLAN SEMANAL', 'PLANNER'],
    shopping: ['LISTA DE COMPRA', 'SHOPPING'],
  };
  const [title, code] = titles[kind] || ['NUTRICIÓN', 'NUTRITION'];
  const render = {
    profile: () => nutritionProfileHTML(game.nutrition?.profile || {}),
    pantry: () => nutritionPantryHTML(game),
    recipes: () => nutritionRecipesHTML(),
    plan: () => nutritionPlanHTML(game),
    shopping: () => nutritionShoppingHTML(game),
  }[kind];
  if (!render) return null;

  UI.sfx('click');
  return openWindow({ title, code, size: kind === 'plan' ? 'lg' : 'md', render });
}

function openHistoryWindow(kind) {
  const titles = {
    calendar: ['CALENDARIO', '8 SEMANAS'],
    recent: ['ACTIVIDAD RECIENTE', 'LOG'],
  };
  const [title, code] = titles[kind] || ['HISTORIAL', 'LOG'];
  const render = {
    calendar: () => UI.historyCalendarHTML(game),
    recent: () => UI.historyRecentHTML(game),
  }[kind];
  if (!render) return null;

  UI.sfx('click');
  return openWindow({ title, code, size: 'lg', render });
}

function openSettingsWindow(kind) {
  const titles = {
    player: ['JUGADOR', 'PROFILE'],
    data: ['DATOS', 'LOCAL'],
    about: ['ACERCA DE', 'v1.3.0'],
  };
  const [title, code] = titles[kind] || ['AJUSTES', 'SETTINGS'];
  const render = {
    player: () => UI.settingsPlayerHTML(game),
    data: () => UI.settingsDataHTML(),
    about: () => UI.settingsAboutHTML(game),
  }[kind];
  if (!render) return null;

  UI.sfx('click');
  return openWindow({ title, code, size: 'md', render });
}

async function chooseTitle(title) {
  if (!selectTitle(game, title)) return;
  await persist();
  refresh();
  UI.sfx('click');
}

async function chooseAura(aura) {
  if (!selectAura(game, aura)) return;
  await persist();
  refresh();
  UI.sfx('click');
}

async function chooseFrame(frame) {
  if (!selectFrame(game, frame)) return;
  await persist();
  refresh();
  UI.sfx('click');
}

async function setAppearance(key, val) {
  if (!key || !val) return;
  game.player.appearance = { ...(game.player.appearance || {}), [key]: val };
  await persist();
  refresh();
  UI.sfx('click');
}

async function saveRealReward(id, value) {
  if (!setRealReward(game, id, value)) return;
  await persist();
  UI.sfx('click');
  UI.toast('Tu recompensa real quedó guardada.');
}

async function claimReady(ids) {
  const records = claimMilestones(game, ids).records;
  if (!records.length) {
    UI.toast('Ese hito ya estaba reclamado o no está listo.', 'error');
    return;
  }

  await persist();
  refresh();
  UI.sfx('levelup');

  await UI.showModal({
    kind: 'levelup',
    title: 'RECOMPENSA DEL SISTEMA',
    subtitle: records.length === 1 ? records[0].name : `${records.length} hitos`,
    body: UI.rewardClaimHTML(game, records),
    actions: [{ label: 'ACEPTAR', value: true, primary: true }],
  });
}

async function offerMilestones() {
  const ready = unclaimedMilestones(game);
  if (!ready.length) return;

  const accepted = await UI.showModal({
    kind: 'levelup',
    title: 'RECOMPENSA DEL SISTEMA',
    subtitle: 'HAS CUMPLIDO UN HITO',
    body: `<p class="modal-lead">El Sistema reconoce tu constancia y ha desbloqueado una recompensa.</p>
      <div class="claim-list">
        ${ready
          .map(
            (milestone) => `<div class="claim-item">
              <b>${esc(milestone.name)}</b>
              <p class="dim small">${esc(milestone.desc)}</p>
              <p class="dim small"><b>Tu recompensa real:</b> ${esc(realRewardFor(game, milestone))}</p>
            </div>`,
          )
          .join('')}
      </div>`,
    actions: [
      { label: 'VER LUEGO', value: false },
      { label: 'RECLAMAR AHORA', value: true, primary: true },
    ],
  });

  if (accepted) await claimReady(ready.map((milestone) => milestone.id));
}

/* ------------------------------------------------------------------ */
/* Eventos de la interfaz                                              */
/* ------------------------------------------------------------------ */

document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;

  const action = el.dataset.action;

  try {
    if (action === 'awake') {
      await awake();
      return;
    }

    if (action === 'nav') {
      closeAllWindows();
      screen = el.dataset.screen || 'dashboard';
      UI.sfx('click');
      refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!game) return;

    if (action === 'open-quest') {
      await openQuestWindow();
      return;
    }

    if (action === 'open-attributes') {
      await openAttributesWindow();
      return;
    }

    if (action === 'open-evolution') {
      await openEvolutionWindow();
      return;
    }

    if (action === 'open-rewards') {
      await openRewardsWindow();
      return;
    }

    if (action.startsWith('open-body-')) {
      await openBodyWindow(action.replace('open-body-', ''));
      return;
    }

    if (action.startsWith('open-nutrition-')) {
      await openNutritionWindow(action.replace('open-nutrition-', ''));
      return;
    }

    if (action.startsWith('open-history-')) {
      await openHistoryWindow(action.replace('open-history-', ''));
      return;
    }

    if (action.startsWith('open-settings-')) {
      await openSettingsWindow(action.replace('open-settings-', ''));
      return;
    }

    if (action === 'claim-milestone') {
      await claimReady([el.dataset.id]);
      return;
    }

    if (action === 'claim-all') {
      await claimReady(unclaimedMilestones(game).map((milestone) => milestone.id));
      return;
    }

    if (action === 'select-title') {
      await chooseTitle(el.dataset.title);
      return;
    }

    if (action === 'select-aura') {
      await chooseAura(el.dataset.aura);
      return;
    }

    if (action === 'select-frame') {
      await chooseFrame(el.dataset.frame);
      return;
    }

    if (action === 'set-appearance') {
      await setAppearance(el.dataset.key, el.dataset.val);
      return;
    }

    if (action === 'toggle-task') {
      await mutate((state) => toggleTask(state, el.dataset.task));
      UI.sfx('click');
      if (game.current && game.current.tasks.every((task) => task.done)) UI.sfx('notify');
      return;
    }

    if (action === 'finish') {
      await finishQuest();
      return;
    }

    if (action === 'rest') {
      await restDay();
      return;
    }

    if (action === 'assign') {
      await assignPoint(el.dataset.stat);
      return;
    }

    if (action === 'pay-penalty') {
      await completePenalty();
      return;
    }

    if (action === 'save-body') {
      await saveBodyData();
      return;
    }

    if (action === 'body-add-weight') {
      await addBodyWeight();
      return;
    }

    if (action === 'body-delete') {
      await deleteBodyWeight(el.dataset.date);
      return;
    }

    if (action === 'body-range') {
      await changeBodyRange(el.dataset.range);
      return;
    }

    if (action === 'save-profile') {
      await saveNutritionProfile();
      return;
    }

    if (action === 'add-pantry') {
      await addPantryItem();
      return;
    }

    if (action === 'remove-pantry') {
      await removePantryItem(el.dataset.food);
      return;
    }

    if (action === 'clear-pantry') {
      await clearPantry();
      return;
    }

    if (action === 'generate-plan') {
      await generateWeeklyPlan();
      return;
    }

    if (action === 'plan-view') {
      await setPlanView(el.dataset.view);
      return;
    }

    if (action === 'swap-meal') {
      await swapPlanMeal(el.dataset.day, el.dataset.meal, el.dataset.mode);
      return;
    }

    if (action === 'add-custom-food') {
      await addCustomFood();
      return;
    }

    if (action === 'remove-custom-food') {
      await removeCustomFood(el.dataset.food);
      return;
    }

    if (action === 'add-custom-recipe') {
      await addCustomRecipe();
      return;
    }

    if (action === 'remove-custom-recipe') {
      await removeCustomRecipe(el.dataset.recipe);
      return;
    }

    if (action === 'add-recipe-row') {
      addRecipeRow();
      return;
    }

    if (action === 'remove-recipe-row') {
      removeRecipeRow(el);
      return;
    }

    if (action === 'export') {
      exportBackup();
      return;
    }

    if (action === 'save-name') {
      await saveName();
      return;
    }

    if (action === 'toggle-sound') {
      await toggleSound();
      return;
    }

    if (action === 'toggle-music') {
      await toggleMusic();
      return;
    }

    if (action === 'install-pwa') {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      UI.setInstallReady(false);
      refresh();
      return;
    }

    if (action === 'toggle-habit') {
      const res = toggleHabitToday(game, el.dataset.habit);
      if (res.ok) {
        if (res.level?.leveled > 0) game.meta.lastLevelUp = Date.now();
        await persist();
        refresh();
        UI.sfx(res.level?.leveled > 0 ? 'levelup' : res.done ? 'complete' : 'click');
      }
      return;
    }

    if (action === 'open-habits') {
      UI.sfx('click');
      openWindow({ title: 'MISIONES MENTALES', code: 'HABITS', size: 'md', render: () => UI.habitsWindowHTML(game) });
      return;
    }

    if (action === 'add-habit') {
      const name = document.querySelector('#new-habit-name')?.value;
      const stat = document.querySelector('#new-habit-stat')?.value || 'int';
      const res = addHabit(game, name, stat);
      if (!res.ok) {
        UI.toast(res.reason === 'max' ? 'Máximo 6 misiones mentales.' : 'Escribe el nombre del hábito.', 'error');
        return;
      }
      await persist();
      refresh();
      UI.sfx('notify');
      return;
    }

    if (action === 'remove-habit') {
      const res = removeHabit(game, el.dataset.habit);
      if (res.ok) {
        await persist();
        refresh();
        UI.sfx('click');
      }
      return;
    }

    if (action === 'open-mode-prompt') {
      if (isDumbLockLocked(game)) {
        UI.toast('No puedes cambiar de modo durante un bloqueo activo.', 'error');
        return;
      }
      UI.sfx('click');
      openModePrompt();
      return;
    }

    if (action === 'tutorial-tab') {
      tutorialStep = Math.max(0, Number(el.dataset.step) || 0);
      UI.sfx('click');
      refreshWindows();
      return;
    }

    if (action === 'close-tutorial') {
      if (game?.meta) game.meta.tutorialPending = false;
      await persist();
      closeAllWindows();
      UI.sfx('notify');
      if (!sessionStorage.getItem('el_sistema_mode_prompted')) {
        sessionStorage.setItem('el_sistema_mode_prompted', '1');
        openModePrompt();
      }
      return;
    }

    if (action === 'choose-system-mode') {
      const mode = el.dataset.mode;
      const res = setSystemMode(game, mode);
      if (!res.ok) {
        UI.toast('No puedes cambiar de modo durante un bloqueo activo.', 'error');
        return;
      }
      if (mode === 'real' && window.AndroidBridge?.hasOverlayPermission && !window.AndroidBridge.hasOverlayPermission()) {
        UI.toast('Concede el permiso "Mostrar sobre otras apps" para activar el bloqueo DumbLock.');
        window.AndroidBridge.requestOverlayPermission?.();
      }
      sessionStorage.setItem('el_sistema_mode_prompted', '1');
      await persist();
      closeAllWindows();
      refresh();
      syncAndroidDumbLock();
      UI.sfx('notify');
      UI.toast(mode === 'real' ? 'Modo Sistema Real activado.' : 'Modo Normal activado.');
      return;
    }

    if (action === 'accept-dumblock') {
      if (window.AndroidBridge?.hasOverlayPermission && !window.AndroidBridge.hasOverlayPermission()) {
        UI.toast('Concede el permiso "Mostrar sobre otras apps" para iniciar el bloqueo.');
        window.AndroidBridge.requestOverlayPermission?.();
        return;
      }
      const res = acceptDumbLock(game);
      if (res.ok) {
        await persist();
        refresh();
        syncAndroidDumbLock();
        UI.sfx('penalty');
      }
      return;
    }

    if (action === 'use-dumblock-pass') {
      const res = useDumbLockPass(game);
      if (!res.ok) {
        UI.toast('No tienes pases de racha disponibles.', 'error');
        return;
      }
      await persist();
      refresh();
      syncAndroidDumbLock();
      UI.sfx('notify');
      UI.toast(`Pase usado. Bloqueo móvil levantado (${res.remaining} restantes). Cumple la Zona de Penalización.`);
      return;
    }

    if (action === 'reset') {
      await resetGame();
      return;
    }

    if (action === 'import') {
      const fileInput = document.querySelector('#import-file');
      if (fileInput) fileInput.click();
    }
  } catch (error) {
    console.error(error);
    UI.toast('El Sistema ha detectado un error.', 'error');
  }
});

document.addEventListener('change', async (event) => {
  if (!game) return;

  if (event.target.dataset && event.target.dataset.realReward) {
    await saveRealReward(event.target.dataset.realReward, event.target.value);
    return;
  }

  if (event.target.id === 'pantry-food') {
    const unit = document.querySelector('#pantry-unit');
    if (unit) unit.innerHTML = pantryUnitOptionsHTML(event.target.value, null);
  }

  if (event.target.classList.contains('recipe-food')) {
    const row = event.target.closest('.recipe-row');
    const unit = row?.querySelector('.recipe-unit');
    if (unit) unit.innerHTML = pantryUnitOptionsHTML(event.target.value, null);
  }

  if (event.target.id === 'new-food-unit') {
    const grams = document.querySelector('#new-food-grams-unit');
    if (grams) grams.disabled = event.target.value !== 'unit';
  }

  if (event.target.id === 'weekly-rest') {
    game.settings.weeklyRestDays = Number(event.target.value);
    await persist();
    refresh();
    UI.toast(`Descansos semanales: ${game.settings.weeklyRestDays}`);
  }

  if (event.target.id === 'system-mode') {
    const res = setSystemMode(game, event.target.value);
    if (!res.ok) {
      UI.toast('Bloqueo activo: espera a que termine para cambiar de modo.', 'error');
      refresh();
      return;
    }
    await persist();
    refresh();
    syncAndroidDumbLock();
    UI.toast(res.mode === 'real' ? 'Modo Sistema Real activado.' : 'Modo Normal activado.');
  }

  if (event.target.id === 'dumblock-minutes') {
    const res = setDumbLockMinutes(game, event.target.value);
    if (!res.ok) {
      UI.toast('Bloqueo activo: no puedes cambiar la duración ahora.', 'error');
      refresh();
      return;
    }
    await persist();
    refresh();
    UI.toast(`Duración DumbLock: ${res.minutes} min`);
  }

  if (event.target.id === 'import-file') {
    const file = event.target.files && event.target.files[0];
    if (file) await importBackup(file);
  }
});

init();
