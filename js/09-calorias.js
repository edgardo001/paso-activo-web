/* ==========================================================================
   PasoActivo — 09-calorias.js
   Calorías estimadas (ACSM/MET) derivadas de hitos y segmentos.
   Usa: 01-datos.js, 02-dom.js, 06-plan.js, 08-almacen.js. Dentro de funciones
   también llama a 10-analisis.js, 15-edicion.js (posteriores: nunca al
   cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   CALORÍAS ESTIMADAS (ver docs/spects/2026-12-03-calorias.md)
   Derivado de los hitos y de los segmentos del plan: sin contador de tiempo.
   Esfuerzo = Σ VO2·min (ml/kg), independiente del peso.
   kcal (brutas) = esfuerzo · peso · 5 / 1000.
   ======================================================================== */
var WEIGHT_MIN_KG = 30;
var WEIGHT_MAX_KG = 250;
var KCAL_MET = { run: 7.0, walk: 4.3, warmup: 3.5, cooldown: 3.0 }; // Compendium
var KCAL_SPEED_MIN = 50;        // m/min: por debajo, parada o GPS perdido -> MET
var KCAL_SPEED_MAX = 300;       // m/min (18 km/h): por encima, salto de GPS -> MET
var KCAL_RUN_EQ_FROM = 134;     // m/min: desde aquí, ecuación ACSM de carrera
var KCAL_WALK_EQ_UNTIL = 100;   // m/min: hasta aquí, ecuación de caminata; entre ambos decide la fase
var KCAL_MIN_GPS_SEC = 30;
var KCAL_MIN_GPS_DIST = 30;
var WP_JUMP_EVENTS = { SALTAR_SIGUIENTE: true, VOLVER_ANTERIOR: true };
var WP_MARK_EVENTS = { CAMBIO_FASE: true, PUNTO_RETORNO: true };

function normalizeWeight() {
  var w = Number(state.weightKg);
  if (state.weightKg === null || state.weightKg === undefined || !isFinite(w) ||
      w < WEIGHT_MIN_KG || w > WEIGHT_MAX_KG) {
    state.weightKg = null; // nunca se inventa un peso
    return;
  }
  state.weightKg = Math.round(w * 10) / 10;
}

// "72", "72.5" o "72,5" -> número; "" -> "vacío"; cualquier otra cosa -> null.
function parseWeightInput(text) {
  var t = String(text === null || text === undefined ? "" : text).trim();
  if (t === "") return "vacío";
  if (!/^\d{2,3}(?:[.,]\d)?$/.test(t)) return null;
  var n = Number(t.replace(",", "."));
  if (!isFinite(n) || n < WEIGHT_MIN_KG || n > WEIGHT_MAX_KG) return null;
  return Math.round(n * 10) / 10;
}

function parseWpTs(w) {
  var t = w ? Date.parse(w.timestamp) : NaN;
  return isFinite(t) ? t : null;
}

function addEffortInterval(res, p0, p1, distM, segs) {
  var dur = p1 - p0;
  if (dur <= 0) return;
  var speed = distM / (dur / 60);
  var gpsOk = dur >= KCAL_MIN_GPS_SEC && distM >= KCAL_MIN_GPS_DIST &&
    speed >= KCAL_SPEED_MIN && speed <= KCAL_SPEED_MAX;
  for (var i = 0; i < segs.length; i++) {
    var sg = segs[i];
    var o = Math.min(p1, sg.endSec) - Math.max(p0, sg.startSec);
    if (o <= 0) continue;
    var bt = res.byType[sg.type] || (res.byType[sg.type] = { sec: 0, distM: 0, gpsSec: 0, vo2Min: 0 });
    bt.sec += o;
    bt.distM += distM * (o / dur);
    var vo2;
    if (gpsOk) {
      var useRun = speed >= KCAL_RUN_EQ_FROM || (speed >= KCAL_WALK_EQ_UNTIL && sg.type === "run");
      vo2 = useRun ? 0.2 * speed + 3.5 : 0.1 * speed + 3.5;
      res.gpsSec += o;
      bt.gpsSec += o;
    } else {
      vo2 = (KCAL_MET[sg.type] || 3.5) * 3.5;
      res.metSec += o;
    }
    res.vo2Min += vo2 * (o / 60);
    bt.vo2Min += vo2 * (o / 60);
  }
}

// Recorre los hitos y devuelve { vo2Min, gpsSec, metSec, method }.
function computeSessionEffort() {
  var res = { vo2Min: 0, gpsSec: 0, metSec: 0, method: "tiempo", byType: {} };
  if (!segments.length || state.status === "idle") return res;
  var src = state.waypoints || [];
  var pts = [];
  for (var i = 0; i < src.length; i++) {
    var w = src[i];
    if (!w || typeof w.elapsedSec !== "number" || !isFinite(w.elapsedSec)) continue;
    var last = pts[pts.length - 1];
    // Hitos de recuperación tras pantalla bloqueada: mismo instante -> quedarse con el último.
    if (last && WP_MARK_EVENTS[w.event] && WP_MARK_EVENTS[last.event] && last.timestamp === w.timestamp) {
      pts[pts.length - 1] = w;
      continue;
    }
    pts.push(w);
  }
  if (!pts.length && state.status === "running") {
    pts.push({ event: "INICIO", elapsedSec: 0, cumDistM: 0, timestamp: null });
  }
  if (state.status === "running") {
    pts.push({ event: "VIVO", elapsedSec: getElapsedSec(), cumDistM: Math.round(state.distanceMeters), timestamp: null });
  }

  var paused = false;
  var cursor = null;
  for (var j = 0; j < pts.length - 1; j++) {
    var a = pts[j];
    var b = pts[j + 1];
    if (a.event === "PAUSA") paused = true;
    else if (a.event === "REANUDAR" || a.event === "INICIO") paused = false;
    cursor = cursor === null || WP_JUMP_EVENTS[a.event] ? a.elapsedSec : Math.max(cursor, a.elapsedSec);
    if (paused || a.event === "FIN_SESION") continue;
    var p0 = cursor;
    var p1;
    if (WP_JUMP_EVENTS[b.event]) {
      if (typeof b.fromSec === "number" && isFinite(b.fromSec)) {
        p1 = b.fromSec;
      } else {
        var ta = parseWpTs(a);
        var tb = parseWpTs(b);
        p1 = ta !== null && tb !== null ? p0 + Math.max(0, (tb - ta) / 1000) : p0;
      }
    } else {
      p1 = b.elapsedSec;
    }
    p1 = Math.min(Math.max(p1, p0), totalDurationSec);
    if (p1 <= p0) continue;
    var dist = Math.max(0, (b.cumDistM || 0) - (a.cumDistM || 0));
    addEffortInterval(res, p0, p1, dist, segments);
  }
  res.method = res.gpsSec > 0 && res.metSec > 0 ? "mixto" : (res.gpsSec > 0 ? "gps" : "tiempo");
  return res;
}

function getCurrentEffort() {
  if (state.status === "finished" && typeof state.finishedVo2Min === "number") {
    return { vo2Min: state.finishedVo2Min, method: state.finishedKcalMethod || "tiempo" };
  }
  return computeSessionEffort();
}

function kcalFromVo2Min(vo2Min, kg) {
  if (typeof kg !== "number" || !isFinite(kg) || typeof vo2Min !== "number") return null;
  return Math.round(vo2Min * kg * 5 / 1000);
}

function getCurrentKcal() {
  if (state.weightKg === null) return null;
  return kcalFromVo2Min(getCurrentEffort().vo2Min, state.weightKg);
}

var KCAL_METHOD_TEXT = { gps: "por velocidad GPS", tiempo: "por tiempo (sin GPS)", mixto: "GPS y tiempo" };

function updateKcalUi() {
  if (!el.teleKcal) return;
  var text;
  var title;
  if (state.weightKg === null) {
    text = "--";
    title = "Configura tu peso en Ajustes para estimar las calorías";
  } else {
    var eff = getCurrentEffort();
    var kcal = kcalFromVo2Min(eff.vo2Min, state.weightKg);
    text = String(kcal);
    title = "Calorías estimadas (aprox. ±20–30 %), " + (KCAL_METHOD_TEXT[eff.method] || "por tiempo");
  }
  if (el.teleKcal.textContent !== text) el.teleKcal.textContent = text;
  if (el.teleKcalBtn.title !== title) {
    el.teleKcalBtn.title = title;
    el.teleKcalBtn.setAttribute("aria-label", "Kcal: " + text + ". " + title);
  }
}

// Con la sesión terminada, un cambio de peso actualiza la entrada recién guardada.
function syncFinishedSessionKcal() {
  if (state.status !== "finished" || typeof state.finishedVo2Min !== "number") return;
  try {
    var raw = localStorage.getItem(HISTORY_KEY);
    var list = raw ? JSON.parse(raw) : [];
    // Solo la entrada de ESTA sesión (puede haberse eliminado del historial).
    var ki = Array.isArray(list) ? findHistoryIndex(list, state.finishedSessionId) : -1;
    if (ki < 0) return;
    list[ki].kcal = kcalFromVo2Min(list[ki].kcalVo2Min, state.weightKg);
    list[ki].weightKg = state.weightKg;
    applyWeightToAnalysis(list[ki].analisis, state.weightKg);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch (e) {}
}

function setWeightNote(text, isError) {
  if (!el.weightNote) return;
  el.weightNote.textContent = text;
  el.weightNote.classList.toggle("is-error", !!isError);
}

var WEIGHT_NOTE_DEFAULT = "Para estimar calorías (aprox. ±20–30 %). Solo se guarda en este teléfono.";

function applyWeightInput() {
  var parsed = parseWeightInput(el.inpWeight.value);
  if (parsed === null) {
    setWeightNote("Peso no válido: usa un valor entre " + WEIGHT_MIN_KG + " y " + WEIGHT_MAX_KG + " kg.", true);
    el.inpWeight.value = state.weightKg === null ? "" : String(state.weightKg).replace(".", ",");
    return;
  }
  state.weightKg = parsed === "vacío" ? null : parsed;
  el.inpWeight.value = state.weightKg === null ? "" : String(state.weightKg).replace(".", ",");
  setWeightNote(WEIGHT_NOTE_DEFAULT, false);
  saveState();
  syncFinishedSessionKcal();
  updateKcalUi();
}
