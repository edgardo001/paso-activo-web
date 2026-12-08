/* ==========================================================================
   PasoActivo — 12-progreso.js
   Progresión: etapas, sesiones válidas, registro de insignias y cálculo del
   progreso (sin DOM).
   Usa: 01-datos.js, 08-almacen.js. Dentro de funciones también llama a
   16-exportar.js, 17-importar.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   PROGRESIÓN DE NIVELES (etapas, sesiones válidas, insignias)
   El progreso se deriva del historial, pero se guarda en un registro aparte
   (PROGRESS_KEY): el historial rota a HISTORY_MAX y las insignias no deben
   perderse. Registro: { version, niveles: { lvl3: { "AAAA-MM-DD": idSesion } } },
   un id por día (la primera sesión válida de ese día).
   ======================================================================== */
var PROGRESS_KEY = "pasoactivo_v2_progress";
var PROGRESS_MIN_RUN_RATIO = 0.9;
var LATE_CLOSE_MS = 15 * 60 * 1000;
var SENSACIONES = { facil: "Fácil", justo: "Justo", muy_duro: "Muy duro" };
var MEDAL_NAMES = { bronce: "bronce", plata: "plata", oro: "oro" };

function levelOrder() {
  var out = [];
  STAGES.forEach(function (st) { st.levels.forEach(function (k) { out.push(k); }); });
  return out;
}

function stageOfLevel(key) {
  for (var i = 0; i < STAGES.length; i++) {
    if (STAGES[i].levels.indexOf(key) >= 0) return STAGES[i];
  }
  return null;
}

// Nivel de una entrada del historial: plan.nivel_clave o, en entradas antiguas, el nombre.
// A medida nunca es un nivel de progresión.
function presetKeyOfEntry(h) {
  if (!h) return null;
  var k = h.plan && typeof h.plan.nivel_clave === "string" ? h.plan.nivel_clave : null;
  if (k && stageOfLevel(k)) return k;
  var order = levelOrder();
  for (var i = 0; i < order.length; i++) {
    if (PRESETS[order[i]].name === h.preset) return order[i];
  }
  return null;
}

function plannedRunSecOf(h, key) {
  var v = h.plan ? h.plan.trote_planificado_s : null;
  if (typeof v === "number" && isFinite(v) && v > 0) return v;
  var p = PRESETS[key];
  return Math.round(p.runMin * 60) * (p.continuous ? 1 : p.rounds);
}

function actualRunSecOf(h) {
  var fases = h.analisis && Array.isArray(h.analisis.fases) ? h.analisis.fases : null;
  if (!fases) return null;
  for (var i = 0; i < fases.length; i++) {
    var f = fases[i];
    if (f && f.tipo === "trote" && typeof f.segundos === "number" && isFinite(f.segundos)) return f.segundos;
  }
  return 0; // hay análisis, pero sin trote (por ejemplo, se saltó)
}

function isFeel(v) {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(SENSACIONES, v);
}

// ¿Cuenta esta sesión para subir de nivel? Nunca inventa trote: sin análisis no es válida.
function sessionValidity(h) {
  var key = presetKeyOfEntry(h);
  if (!key) return { key: null, ok: false, reason: "sin_nivel" };
  if (h.en_curso || h.id === "en_curso") return { key: key, ok: false, reason: "en_curso" };
  // Primero: sin confirmar, sus métricas pueden ser de un plan que nadie entrenó.
  if (h.cerradaAlReabrir === true) return { key: key, ok: false, reason: "cerrada_al_reabrir" };
  var real = actualRunSecOf(h);
  if (real === null) return { key: key, ok: false, reason: "sin_analisis" };
  var plan = plannedRunSecOf(h, key);
  var pct = plan > 0 ? Math.floor(real / plan * 100) : 0;
  if (real < plan * PROGRESS_MIN_RUN_RATIO) return { key: key, ok: false, reason: "trote_insuficiente", pct: pct };
  if (h.sensacion === "muy_duro") return { key: key, ok: false, reason: "muy_duro", pct: pct };
  return { key: key, ok: true, reason: null, pct: pct };
}

function sessionDayKey(h) {
  var t = Number(h && h.id);
  return isFinite(t) && t > 0 ? toDateInputValue(t) : null;
}

function isValidDayKey(v) {
  if (typeof v !== "string") return false;
  var t = parseDateInput(v);
  return t !== null && toDateInputValue(t) === v;
}

// Días de calendario de a a b ("AAAA-MM-DD"). En UTC sobre la fecha: el cambio de hora no influye.
function dayDiff(a, b) {
  var pa = a.split("-"), pb = b.split("-");
  var ua = Date.UTC(Number(pa[0]), Number(pa[1]) - 1, Number(pa[2]));
  var ub = Date.UTC(Number(pb[0]), Number(pb[1]) - 1, Number(pb[2]));
  return Math.round((ub - ua) / 86400000);
}

var PROGRESS_VERSION = 1;
// Un registro de una versión futura de la app no se sobrescribe: se lee, pero no se guarda.
var progressReadOnly = false;

function emptyProgress() {
  return { version: PROGRESS_VERSION, niveles: {} };
}

// Clave de nivel que esta versión no conoce (por ejemplo, de una etapa futura): se conserva tal cual.
function isForeignLevelKey(k) {
  return /^[a-z][a-z0-9_]{0,19}$/.test(k) && !Object.prototype.hasOwnProperty.call(PRESETS, k);
}

// Registro saneado: solo niveles de progresión, fechas reales e ids numéricos.
function sanitizeProgressRegistry(raw) {
  var out = emptyProgress();
  var niv = raw && typeof raw === "object" && raw.niveles && typeof raw.niveles === "object" ? raw.niveles : null;
  if (!niv) return out;
  var keys = levelOrder();
  for (var fk in niv) {
    if (Object.prototype.hasOwnProperty.call(niv, fk) && isForeignLevelKey(fk) && keys.length < 200) keys.push(fk);
  }
  keys.forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(niv, k)) return;
    var days = niv[k];
    if (!days || typeof days !== "object" || Array.isArray(days)) return;
    var clean = {};
    var n = 0;
    for (var d in days) {
      if (!Object.prototype.hasOwnProperty.call(days, d) || !isValidDayKey(d)) continue;
      var id = Number(days[d]);
      if (!isFinite(id) || id <= 0) continue;
      clean[d] = id;
      if (++n >= 5000) break;
    }
    if (n) out.niveles[k] = clean;
  });
  return out;
}

function loadProgress() {
  var raw = null;
  try {
    raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    var parsed = JSON.parse(raw);
    progressReadOnly = !!(parsed && Number(parsed.version) > PROGRESS_VERSION);
    return sanitizeProgressRegistry(parsed);
  } catch (e) {
    // Registro dañado: se guarda una copia antes de que el próximo guardado lo reemplace.
    try {
      if (raw && !localStorage.getItem(PROGRESS_KEY + "_bak")) localStorage.setItem(PROGRESS_KEY + "_bak", raw);
    } catch (e2) {}
    return emptyProgress();
  }
}

// Devuelve true si quedó guardado. Si falta espacio, libera la sesión más antigua del
// historial (su día ya está en este registro) y reintenta una vez.
function saveProgress(reg) {
  if (progressReadOnly) return false;
  var text = JSON.stringify(reg);
  try {
    localStorage.setItem(PROGRESS_KEY, text);
    return true;
  } catch (e) {
    try {
      var hist = getHistory();
      if (hist.length <= 1) return false;
      hist.sort(function (a, b) { return (numOrNull(b.id) || 0) - (numOrNull(a.id) || 0); });
      hist.pop();
      saveHistoryList(hist);
      localStorage.setItem(PROGRESS_KEY, text);
      return true;
    } catch (e2) {
      return false;
    }
  }
}

// Une otro registro (por ejemplo, importado): solo agrega días que faltan.
function mergeProgressRegistry(base, extra) {
  var add = sanitizeProgressRegistry(extra);
  var added = 0;
  for (var k in add.niveles) {
    if (!Object.prototype.hasOwnProperty.call(add.niveles, k)) continue;
    var dst = base.niveles[k] || (base.niveles[k] = {});
    for (var d in add.niveles[k]) {
      if (Object.prototype.hasOwnProperty.call(add.niveles[k], d) && !Object.prototype.hasOwnProperty.call(dst, d)) {
        dst[d] = add.niveles[k][d];
        added += 1;
      }
    }
  }
  return added;
}

// Recalcula los días de las sesiones presentes en el historial y conserva los de sesiones
// que ya rotaron fuera. Pura sobre (reg, hist): devuelve un registro nuevo.
function recomputeProgress(reg, hist) {
  var present = {};
  hist.forEach(function (h) { if (h && h.id !== undefined) present[String(h.id)] = true; });
  var out = emptyProgress();
  levelOrder().forEach(function (k) {
    var days = reg.niveles[k] || {};
    var kept = {};
    for (var d in days) {
      if (Object.prototype.hasOwnProperty.call(days, d) && !present[String(days[d])]) kept[d] = days[d];
    }
    out.niveles[k] = kept;
  });
  for (var fk in reg.niveles) {
    if (Object.prototype.hasOwnProperty.call(reg.niveles, fk) && isForeignLevelKey(fk)) out.niveles[fk] = reg.niveles[fk];
  }
  hist.forEach(function (h) {
    var v = sessionValidity(h);
    var day = sessionDayKey(h);
    if (!v.ok || !day) return;
    var days = out.niveles[v.key];
    var id = Number(h.id);
    if (!Object.prototype.hasOwnProperty.call(days, day) || id < days[day]) days[day] = id;
  });
  levelOrder().forEach(function (k) {
    var has = false;
    for (var d in out.niveles[k]) { if (Object.prototype.hasOwnProperty.call(out.niveles[k], d)) { has = true; break; } }
    if (!has) delete out.niveles[k];
  });
  return out;
}

function syncProgressFromHistory() {
  var reg = recomputeProgress(loadProgress(), getHistory());
  saveProgress(reg);
  return reg;
}

// Al eliminar una sesión a propósito, su día no debe quedar como si hubiera rotado.
function removeSessionFromProgress(id) {
  var reg = loadProgress();
  for (var k in reg.niveles) {
    if (!Object.prototype.hasOwnProperty.call(reg.niveles, k)) continue;
    for (var d in reg.niveles[k]) {
      if (Object.prototype.hasOwnProperty.call(reg.niveles[k], d) && String(reg.niveles[k][d]) === String(id)) delete reg.niveles[k][d];
    }
  }
  saveProgress(reg);
}

// Estado de cada nivel a partir del registro. Pura: nowTs fija "hoy".
function computeProgress(reg, nowTs) {
  var today = toDateInputValue(nowTs);
  var order = levelOrder();
  var levels = {};
  order.forEach(function (k) {
    var st = stageOfLevel(k);
    var days = Object.keys(reg.niveles[k] || {}).sort();
    var count = days.length;
    var span = count ? dayDiff(days[0], days[count - 1]) + 1 : 0;
    var bronze = count >= st.sessions && span >= st.minDays;
    var medal = !bronze ? null : (count >= st.sessions * 3 ? "oro" : (count >= st.sessions * 2 ? "plata" : "bronce"));
    var faltan = null;
    if (!bronze && count >= st.sessions) {
      // Fecha en que se cumple el tiempo mínimo, contada desde el primer día.
      var p = days[0].split("-");
      var target = toDateInputValue(new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + st.minDays - 1).getTime());
      faltan = Math.max(0, dayDiff(today, target));
    }
    levels[k] = { key: k, stage: st.key, dias: count, insignia: medal, superadoPorSuperior: false, faltanDias: faltan, requeridas: st.sessions };
  });
  var seen = false;
  for (var i = order.length - 1; i >= 0; i--) {
    var lv = levels[order[i]];
    if (!lv.insignia && seen) lv.superadoPorSuperior = true;
    if (lv.insignia) seen = true;
  }
  var sugerido = null;
  for (var j = 0; j < order.length; j++) {
    if (!levels[order[j]].insignia && !levels[order[j]].superadoPorSuperior) { sugerido = order[j]; break; }
  }
  var stages = STAGES.map(function (st) {
    var n = 0;
    st.levels.forEach(function (k) { if (levels[k].insignia || levels[k].superadoPorSuperior) n += 1; });
    return { key: st.key, name: st.name, superados: n, total: st.levels.length };
  });
  var etapa = sugerido ? stageOfLevel(sugerido) : STAGES[STAGES.length - 1];
  return { levels: levels, order: order, sugerido: sugerido, etapaActual: etapa.key, completo: !sugerido, stages: stages };
}

function getProgress() {
  return computeProgress(loadProgress(), Date.now());
}

// Línea corta de estado de un nivel (precedencia: medalla, superado, avance).
function levelStatusText(lv) {
  if (lv.insignia) return "Insignia de " + MEDAL_NAMES[lv.insignia];
  if (lv.superadoPorSuperior) return "Superado";
  if (!lv.dias) return "";
  if (lv.dias >= lv.requeridas) {
    return lv.dias + "/" + lv.requeridas + (lv.faltanDias > 0
      ? " · faltan " + lv.faltanDias + (lv.faltanDias === 1 ? " día" : " días")
      : " · una sesión más");
  }
  return lv.dias + "/" + lv.requeridas;
}
