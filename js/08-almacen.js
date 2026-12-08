/* ==========================================================================
   PasoActivo — 08-almacen.js
   localStorage: estado, historial, agua, almacenamiento persistente y
   construcción/guardado de la entrada de historial.
   Usa: 01-datos.js, 02-dom.js, 06-plan.js, 07-gps.js. Dentro de funciones
   también llama a 09-calorias.js, 10-analisis.js, 11-analytics.js,
   15-edicion.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   LOCAL STORAGE PERSISTENCE & HISTORY
   ======================================================================== */
function saveState() {
  if (!stateLoaded) return; // antes de loadState(): no pisar el estado guardado
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

var WATER_DEFAULT_ML = 500;
var WATER_MIN_TOTAL_ML = 50;
var WATER_MAX_TOTAL_ML = 5000;
var WATER_DEFAULT_TAP_ML = 100;
var WATER_MIN_TAP_ML = 10;
var WATER_MAX_TAP_ML = 1000;

// Normaliza las claves de agua (estados antiguos, null tras NaN serializado, etc.).
function normalizeWater() {
  var t = Number(state.waterMlTotal);
  if (!isFinite(t) || t < WATER_MIN_TOTAL_ML || t > WATER_MAX_TOTAL_ML) t = WATER_DEFAULT_ML;
  state.waterMlTotal = Math.round(t);
  // waterMlConsumidos = total bebido en la sesión (puede superar la capacidad gracias a los rellenos).
  var c = Number(state.waterMlConsumidos);
  if (!isFinite(c) || c < 0) c = 0;
  state.waterMlConsumidos = Math.round(c);
  // waterMlDesdeRelleno = lo bebido de la botella actual; nivel = total - desdeRelleno.
  // Estados anteriores sin esta clave: se asume que todo salió de la botella actual.
  var d = Number(state.waterMlDesdeRelleno);
  if (state.waterMlDesdeRelleno === undefined || state.waterMlDesdeRelleno === null || !isFinite(d) || d < 0) {
    d = state.waterMlConsumidos;
  }
  // Sin acotar a la capacidad: si se reduce y luego se restaura, el nivel no se pierde.
  state.waterMlDesdeRelleno = Math.min(Math.round(d), state.waterMlConsumidos);
  var r = Number(state.waterRellenos);
  state.waterRellenos = isFinite(r) && r > 0 ? Math.floor(r) : 0;
  var p = Number(state.waterMlPorToque);
  if (!isFinite(p) || p < WATER_MIN_TAP_ML || p > WATER_MAX_TAP_ML) p = WATER_DEFAULT_TAP_ML;
  state.waterMlPorToque = Math.round(p);
}

// Convierte el valor de un campo a ml enteros; null si está vacío o no es un número
// (rechaza "150ml" o "1.5e3", que parseInt aceptaba a medias).
function parseMl(text) {
  if (text === null || text === undefined) return null;
  var t = String(text).trim();
  if (t === "" || !/^-?\d+(?:[.,]\d+)?$/.test(t)) return null;
  var n = Number(t.replace(",", "."));
  return isFinite(n) ? Math.round(n) : null;
}

function getWaterRemaining() {
  return Math.max(0, state.waterMlTotal - state.waterMlDesdeRelleno);
}

// Suma agua bebida (limitada a lo que queda en la botella) o, si ml < 0, la resta
// para corregir errores. Devuelve los ml realmente aplicados (0 si no cambió nada).
function registrarAgua(ml) {
  normalizeWater();
  if (typeof ml !== "number" || !isFinite(ml) || ml === 0) return 0;
  var amount;
  if (ml > 0) {
    amount = Math.min(Math.round(ml), getWaterRemaining());
    state.waterMlConsumidos += amount;
    state.waterMlDesdeRelleno += amount;
  } else {
    amount = Math.min(Math.round(-ml), state.waterMlConsumidos);
    state.waterMlConsumidos -= amount;
    state.waterMlDesdeRelleno = Math.max(0, state.waterMlDesdeRelleno - amount);
  }
  if (amount > 0) {
    saveState();
    syncFinishedSessionWater();
    updateWaterUi();
  }
  return amount;
}

// Si la sesión ya terminó, lo que se registre después pertenece a esa sesión:
// se actualiza la entrada más reciente del historial (la que se acaba de guardar).
function syncFinishedSessionWater() {
  if (state.status !== "finished") return;
  try {
    var raw = localStorage.getItem(HISTORY_KEY);
    var list = raw ? JSON.parse(raw) : [];
    // Por id: una sesión importada más reciente puede quedar en la posición 0.
    var wi = Array.isArray(list) ? findHistoryIndex(list, state.finishedSessionId) : -1;
    if (wi < 0) return;
    list[wi].waterMlConsumidos = state.waterMlConsumidos;
    list[wi].waterMlTotal = state.waterMlTotal;
    list[wi].waterRellenos = state.waterRellenos;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch (e) {}
}

// Rellenar: la botella vuelve a estar llena; el total bebido de la sesión se conserva.
function rellenarBotella() {
  normalizeWater();
  if (state.waterMlDesdeRelleno === 0) return false;
  state.waterMlDesdeRelleno = 0;
  state.waterRellenos += 1;
  saveState();
  syncFinishedSessionWater();
  updateWaterUi();
  return true;
}

function setWaterTotal(ml) {
  if (typeof ml !== "number" || !isFinite(ml)) return false;
  if (ml < WATER_MIN_TOTAL_ML || ml > WATER_MAX_TOTAL_ML) return false;
  state.waterMlTotal = Math.round(ml);
  normalizeWater();
  saveState();
  updateWaterUi();
  return true;
}

function resetWaterSession() {
  state.waterMlConsumidos = 0;
  state.waterMlDesdeRelleno = 0;
  state.waterRellenos = 0;
  updateWaterUi();
}

function updateWaterUi() {
  if (!el.waterLabel || !el.btnWater) return;
  // Etiqueta corta (solo lo bebido) para no chocar con la píldora de fase en 320 px;
  // la capacidad va en el title.
  var remaining = getWaterRemaining();
  var text = state.waterMlConsumidos + " ml";
  if (el.waterLabel.textContent !== text) el.waterLabel.textContent = text;
  var title = "Agua bebida: " + state.waterMlConsumidos + " ml. Quedan " + remaining + " de " +
    state.waterMlTotal + " ml en la botella. Toca para sumar " + state.waterMlPorToque +
    " ml; mantén pulsado para más opciones";
  if (el.btnWater.title !== title) el.btnWater.title = title;
  var aria = "Botella de agua: " + state.waterMlConsumidos + " ml bebidos, quedan " + remaining +
    " ml. Toca para sumar " + state.waterMlPorToque + " ml; mantén pulsado o pulsa Mayúsculas+Intro para más opciones";
  if (el.btnWater.getAttribute("aria-label") !== aria) el.btnWater.setAttribute("aria-label", aria);
  if (el.waterModalHint) {
    el.waterModalHint.textContent = "Toque: +" + state.waterMlPorToque + " ml · Mantener pulsado: este panel";
  }
  if (el.waterModalRemaining) {
    el.waterModalRemaining.textContent = String(remaining);
    el.waterModalTotal.textContent = String(state.waterMlTotal);
    el.waterModalFill.style.width = Math.round(100 * remaining / state.waterMlTotal) + "%";
    el.waterModalStats.textContent = "Bebido: " + state.waterMlConsumidos + " ml" +
      (state.waterRellenos > 0 ? " · Rellenos: " + state.waterRellenos : "");
    el.btnWaterRefill.disabled = state.waterMlDesdeRelleno === 0;
    el.btnWaterRefill.classList.toggle("is-urgent", remaining === 0);
  }
  el.btnWater.classList.toggle("has-water", state.waterMlConsumidos > 0);
  el.btnWater.classList.toggle("is-empty", remaining === 0);
}

function loadState() {
  stateLoaded = true;
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    var parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      for (var k in parsed) {
        if (Object.prototype.hasOwnProperty.call(state, k)) {
          state[k] = parsed[k];
        }
      }
    }
    // El estado de señal GPS debe revalidarse en cada carga de página.
    state.gpsStatus = "idle";
    state.gpsAccuracy = null;
  } catch (e) {
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
  }
}

function formatClockHHMM(ts) {
  var d = new Date(ts);
  var hh = String(d.getHours());
  var mm = String(d.getMinutes());
  if (hh.length < 2) hh = "0" + hh;
  if (mm.length < 2) mm = "0" + mm;
  return hh + ":" + mm;
}

function getHistory() {
  try {
    var raw = localStorage.getItem(HISTORY_KEY);
    var list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

// 60 sesiones ≈ 1 mes a 2 sesiones diarias. Una sesión típica ocupa ~7 KB
// (≈ 420 KB en total); el peor caso (plan A medida de 50 rondas, ~30 KB) cabe igual.
var HISTORY_MAX = 60;
var HISTORY_WARN_AT = 55;

// Guarda el historial; si el almacenamiento está lleno, descarta las sesiones más
// antiguas hasta que quepa. Así una sesión recién terminada nunca se pierde en silencio.
function saveHistoryList(list) {
  var work = list.slice();
  while (true) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(work));
      return work.length;
    } catch (e) {
      if (work.length <= 1) return 0;
      work.pop();
    }
  }
}

function setHistory(list) {
  saveHistoryList(list);
}

// Pide al navegador que no desaloje los datos de la app cuando falte espacio.
function requestPersistentStorage() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persisted().then(function (already) {
        if (!already) return navigator.storage.persist();
      }).catch(function () {});
    }
  } catch (e) {}
}

// Entrada de historial a partir del estado actual. Pura: no modifica state.
function buildSessionEntry(id, startTs, endTs, elapsed, effort, vo2Rounded) {
  var wpDist = computeWaypointDistanceM(state.waypoints);
  var effectiveDist = Math.max(state.distanceMeters, wpDist);
  return {
    id: id,
    date: new Date(endTs).toLocaleString("es-CL"),
    startTime: formatClockHHMM(startTs),
    endTime: formatClockHHMM(endTs),
    preset: PRESETS[state.preset] ? PRESETS[state.preset].name : "Sesión",
    durationSec: elapsed,
    distanceM: Math.round(effectiveDist),
    waypointsCount: state.waypoints.length,
    plannedDurationSec: totalDurationSec,
    completedFull: elapsed >= totalDurationSec,
    waterMlConsumidos: state.waterMlConsumidos,
    waterMlTotal: state.waterMlTotal,
    waterRellenos: state.waterRellenos,
    weightKg: state.weightKg,
    steps: state.stepsSensorOk || state.steps > 0 ? state.steps : null,
    stepsByType: state.stepsSensorOk || state.steps > 0 ? JSON.parse(JSON.stringify(state.stepsByType || {})) : null,
    kcal: kcalFromVo2Min(vo2Rounded, state.weightKg),
    kcalVo2Min: vo2Rounded,
    kcalMethod: effort.method,
    plan: currentPlanInfo(),
    analisis: buildSessionAnalysis(effort, state.weightKg),
    waypoints: state.waypoints.slice()
  };
}

// Sesión activa o en pausa como entrada provisional (id "en_curso"), sin tocar state.
// La pausa en curso aún no está sumada en totalPausedMs: el dato es provisional.
function buildCurrentSessionEntry() {
  if (state.status !== "running" && state.status !== "paused") return null;
  try {
    var now = Date.now();
    var elapsed = getElapsedSec();
    var startTs = state.startTimestamp || (now - elapsed * 1000);
    var effort = computeSessionEffort();
    var entry = buildSessionEntry("en_curso", startTs, now, elapsed, effort, round1(effort.vo2Min));
    entry.en_curso = true;
    return entry;
  } catch (e) {
    return null;
  }
}

// Historial completo para exportar: la sesión en curso (si la hay) va primero.
// Una sesión terminada ya está guardada en el historial y no se duplica.
function getSessionsForExport() {
  var hist = getHistory();
  var current = buildCurrentSessionEntry();
  return current ? [current].concat(hist) : hist;
}

// opts.late: la app no vio en vivo parte del trote (sesión cerrada al reabrir).
// opts.lateMin: minutos entre el fin teórico y el autocierre (0 si cerró a tiempo).
// Devuelve el id de la entrada guardada, o null.
function saveSessionToHistory(opts) {
  try {
    var raw = localStorage.getItem(HISTORY_KEY);
    var list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    var endTs = Date.now();
    var elapsed = getElapsedSec();
    var startTs = state.startTimestamp || (endTs - elapsed * 1000);
    // Hora de término real de la sesión medida por el reloj del entrenamiento.
    // Evita que una sesión recuperada horas después muestre un término falso.
    endTs = startTs + elapsed * 1000 + (state.totalPausedMs || 0);
    // Esfuerzo congelado al terminar: luego el plan puede editarse y no debe alterarlo.
    var effort = computeSessionEffort();
    state.finishedVo2Min = Math.round(effort.vo2Min * 10) / 10;
    state.finishedKcalMethod = effort.method;
    state.finishedSessionId = endTs;
    var entry = buildSessionEntry(endTs, startTs, endTs, elapsed, effort, state.finishedVo2Min);
    if (opts && opts.late) {
      entry.cerradaAlReabrir = true;
      if (opts.lateMin > 0) entry.cierreTardioMin = opts.lateMin;
    }
    list.unshift(entry);
    trackEvent("entrenamiento_terminado", {
      nivel: list[0].preset,
      completado: !!list[0].completedFull,
      minutos_activos: list[0].analisis ? Math.round(list[0].analisis.tiempo_activo_s / 60) : null,
      metodo_kcal: list[0].kcalMethod
    });
    if (list.length > HISTORY_MAX) list = list.slice(0, HISTORY_MAX);
    saveHistoryList(list);
    return endTs;
  } catch (e) {
    return null;
  }
}
