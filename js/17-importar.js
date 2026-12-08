/* ==========================================================================
   PasoActivo — 17-importar.js
   Importar registros: lectura, saneo y unión con el historial.
   Usa: 02-dom.js, 08-almacen.js, 10-analisis.js, 12-progreso.js,
   13-progreso-ui.js, 14-render.js, 15-edicion.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   IMPORTAR REGISTROS
   Acepta lo que la app exporta: "Historial JSON", el JSON de una sesión y el
   .txt que se adjunta al compartir (mismo JSON). También un arreglo de entradas
   de historial en bruto. Pensado para traer las sesiones reales del teléfono
   al PC de desarrollo. Solo agrega: nunca modifica una sesión que ya existe.
   ======================================================================== */
var IMPORT_MAX_BYTES = 8 * 1024 * 1024;
var IMPORT_MAX_WAYPOINTS = 2000;            // una sesión real tiene decenas de hitos
var IMPORT_MAX_ENTRY_CHARS = 200 * 1024;    // una sesión típica ocupa ~7 KB

function numOrNull(v) {
  return typeof v === "number" && isFinite(v) ? v : null;
}

function strOrNull(v, max) {
  if (typeof v !== "string") return null;
  var t = v.trim();
  return t ? t.slice(0, max || 200) : null;
}

// Solo se conservan los campos conocidos de un hito, con su tipo. Así un archivo
// manipulado no puede meter texto en un enlace de mapa ni romper el CSV.
function sanitizeWaypoint(w, i) {
  if (!w || typeof w !== "object") return null;
  var out = {
    idx: numOrNull(w.idx) !== null ? w.idx : i + 1,
    event: (strOrNull(w.event, 30) || "HITO").replace(/[^A-Z_]/g, ""),
    phase: (strOrNull(w.phase, 40) || "").replace(/["\r\n]/g, ""),
    round: numOrNull(w.round),
    elapsedSec: numOrNull(w.elapsedSec) !== null ? w.elapsedSec : 0,
    timestamp: strOrNull(w.timestamp, 40),
    lat: numOrNull(w.lat),
    lng: numOrNull(w.lng),
    accuracyM: numOrNull(w.accuracyM),
    splitDistM: numOrNull(w.splitDistM) !== null ? w.splitDistM : 0,
    cumDistM: numOrNull(w.cumDistM) !== null ? w.cumDistM : 0
  };
  if (numOrNull(w.fromSec) !== null) out.fromSec = w.fromSec;
  if (numOrNull(w.coordsDiferidasS) !== null) out.coordsDiferidasS = w.coordsDiferidasS;
  if (out.lat !== null && (out.lat < -90 || out.lat > 90)) out.lat = null;
  if (out.lng !== null && (out.lng < -180 || out.lng > 180)) out.lng = null;
  return out;
}

// Copia solo los campos conocidos con su tipo: los lectores (phaseByName,
// sessionReportText, applyDistanceEdit) asumen números y objetos válidos.
function pickTyped(src, numKeys, strKeys) {
  var out = {};
  numKeys.forEach(function (k) { out[k] = numOrNull(src[k]); });
  (strKeys || []).forEach(function (k) { out[k] = strOrNull(src[k], 40); });
  return out;
}

function sanitizeAnalysis(a) {
  if (!a || typeof a !== "object" || !Array.isArray(a.fases)) return null;
  var out = pickTyped(a,
    ["version_esquema", "tiempo_activo_s", "tiempo_en_pausa_s", "distancia_m", "velocidad_media_kmh", "kcal_estimadas", "esfuerzo_vo2_ml_kg"],
    ["ritmo_medio_min_km", "metodo_kcal"]);
  out.tiempo_activo_s = out.tiempo_activo_s || 0;
  out.fases = a.fases.filter(function (f) { return f && typeof f === "object"; }).slice(0, 10).map(function (f) {
    var ph = pickTyped(f,
      ["segundos", "distancia_m", "velocidad_kmh", "segundos_con_gps_valido", "esfuerzo_vo2_ml_kg", "kcal"],
      ["tipo", "ritmo_min_km"]);
    ph.segundos = ph.segundos || 0;
    ph.distancia_m = ph.distancia_m || 0;
    return ph;
  });
  return out;
}

function sanitizePlan(pl) {
  if (!pl || typeof pl !== "object") return null;
  var out = pickTyped(pl, ["trote_min", "caminata_min", "rondas", "duracion_planificada_s"], ["nivel"]);
  if (typeof pl.nivel_clave === "string" && stageOfLevel(pl.nivel_clave)) out.nivel_clave = pl.nivel_clave;
  var tp = numOrNull(pl.trote_planificado_s);
  if (tp !== null && tp > 0) out.trote_planificado_s = tp;
  out.sin_calentamiento = pl.sin_calentamiento === true;
  out.ida_y_vuelta = pl.ida_y_vuelta === true;
  return out;
}

// Una sesión exportada (sessionForExport) o una entrada de historial en bruto
// -> entrada de historial. null si no sirve (sin id numérico o sesión en curso).
function importedSessionToEntry(x) {
  if (!x || typeof x !== "object" || x.en_curso === true) return null;
  var id = numOrNull(x.id);
  if (id === null || id <= 0) return null;
  var has = function (k) { return Object.prototype.hasOwnProperty.call(x, k); };
  var isExport = has("hitos") || has("fecha") || has("distancia_total_m");
  var an = sanitizeAnalysis(x.analisis);
  var plan = sanitizePlan(x.plan);
  var wpsSrc = isExport ? x.hitos : x.waypoints;
  if (Array.isArray(wpsSrc) && wpsSrc.length > IMPORT_MAX_WAYPOINTS) return null;
  var wps = Array.isArray(wpsSrc) ? wpsSrc.map(sanitizeWaypoint).filter(Boolean) : [];
  var agua = isExport ? (x.agua && typeof x.agua === "object" ? x.agua : null) : null;
  var editada = isExport ? (x.editada && typeof x.editada === "object" ? x.editada : null) : null;
  var entry = {
    id: id,
    date: strOrNull(isExport ? x.fecha : x.date, 60) || new Date(id).toLocaleString("es-CL"),
    startTime: strOrNull(isExport ? x.hora_inicio : x.startTime, 10),
    endTime: strOrNull(isExport ? x.hora_fin : x.endTime, 10),
    preset: strOrNull(isExport ? x.nivel : x.preset, 40) || "Sesión",
    durationSec: numOrNull(isExport ? x.duracion_plan_s : x.durationSec) || 0,
    distanceM: Math.max(0, Math.round(numOrNull(isExport ? x.distancia_total_m : x.distanceM) || 0)),
    waypointsCount: wps.length,
    plannedDurationSec: plan ? numOrNull(plan.duracion_planificada_s) : numOrNull(x.plannedDurationSec),
    completedFull: isExport ? x.completada !== false : x.completedFull !== false,
    waterMlConsumidos: isExport ? (agua ? numOrNull(agua.bebida_ml) : null) : numOrNull(x.waterMlConsumidos),
    waterMlTotal: isExport ? (agua ? numOrNull(agua.capacidad_botella_ml) : null) : numOrNull(x.waterMlTotal),
    waterRellenos: (isExport ? (agua ? numOrNull(agua.rellenos) : null) : numOrNull(x.waterRellenos)) || 0,
    weightKg: numOrNull(isExport ? x.peso_kg : x.weightKg),
    kcal: numOrNull(isExport ? x.kcal_estimadas : x.kcal),
    kcalVo2Min: isExport ? (an ? numOrNull(an.esfuerzo_vo2_ml_kg) : null) : numOrNull(x.kcalVo2Min),
    kcalMethod: isExport ? (an ? strOrNull(an.metodo_kcal, 20) : null) : strOrNull(x.kcalMethod, 20),
    plan: plan,
    analisis: an,
    waypoints: wps,
    importadoEn: new Date().toISOString()
  };
  var notas = strOrNull(x.notas, HIST_EDIT_NOTES_MAX);
  if (notas) entry.notas = notas;
  if (isFeel(x.sensacion)) entry.sensacion = x.sensacion;
  if (x.cerrada_al_reabrir === true || x.cerradaAlReabrir === true) {
    entry.cerradaAlReabrir = true;
    var lateMinIn = numOrNull(isExport ? x.cierre_tardio_min : x.cierreTardioMin);
    if (lateMinIn !== null && lateMinIn > 0 && lateMinIn < 100000) entry.cierreTardioMin = Math.round(lateMinIn);
  }
  var stepsTotal = isExport ? (x.pasos && typeof x.pasos === "object" ? numOrNull(x.pasos.total) : null) : numOrNull(x.steps);
  if (stepsTotal !== null && stepsTotal >= 0) {
    entry.steps = Math.round(stepsTotal);
    entry.stepsByType = {};
    PHASE_ORDER.forEach(function (t) {
      var v = null;
      if (isExport) {
        var pf = x.pasos.por_fase && typeof x.pasos.por_fase === "object" ? x.pasos.por_fase[PHASE_TYPE_NAMES[t]] : null;
        v = pf && typeof pf === "object" ? numOrNull(pf.pasos) : null;
      } else if (x.stepsByType && typeof x.stepsByType === "object") {
        v = numOrNull(x.stepsByType[t]);
      }
      if (v !== null && v >= 0) entry.stepsByType[t] = Math.round(v);
    });
  }
  var editedAt = isExport ? (editada ? strOrNull(editada.fecha, 40) : null) : strOrNull(x.editadoEn, 40);
  if (editedAt) entry.editadoEn = editedAt;
  var origDist = isExport ? (editada ? numOrNull(editada.distancia_original_m) : null) : numOrNull(x.distanciaOriginalM);
  if (origDist !== null) entry.distanciaOriginalM = origDist;
  if (entry.waterMlConsumidos === null) delete entry.waterMlConsumidos;
  if (JSON.stringify(entry).length > IMPORT_MAX_ENTRY_CHARS) return null;
  return entry;
}

// Texto del archivo -> lista de sesiones. Si el .txt trae texto antes del JSON
// (compartir sin adjunto pega el resumen y luego el JSON), se toma del primer "{" o "[".
function parseImportText(text) {
  var d = parseImportData(text);
  return d ? d.items : null;
}

// Igual que parseImportText, pero además devuelve progreso.registro si el archivo lo trae.
function parseImportData(text) {
  var t = String(text || "").replace(/^﻿/, "");
  var data = null;
  try {
    data = JSON.parse(t);
  } catch (e) {
    var start = t.search(/[\[{]/);
    var end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (start < 0 || end <= start) return null;
    try { data = JSON.parse(t.slice(start, end + 1)); } catch (e2) { return null; }
  }
  if (Array.isArray(data)) return { items: data, registro: null };
  var reg = data && data.progreso && typeof data.progreso === "object" ? data.progreso.registro || null : null;
  if (data && Array.isArray(data.sesiones)) return { items: data.sesiones, registro: reg };
  if (data && typeof data === "object" && data.id !== undefined) return { items: [data], registro: null };
  return null;
}

// Agrega las sesiones nuevas al historial (por id). Devuelve el resumen.
function mergeImportedSessions(items) {
  var hist = getHistory();
  var known = {};
  hist.forEach(function (h) {
    known[String(h.id)] = true;
    known["local:" + String(h.id)] = true; // ya estaba antes de importar
  });
  var added = 0;
  var dup = 0;
  var invalid = 0;
  items.forEach(function (x) {
    var entry = importedSessionToEntry(x);
    if (!entry) { invalid += 1; return; }
    if (known[String(entry.id)]) { dup += 1; return; }
    known[String(entry.id)] = true;
    hist.push(entry);
    added += 1;
  });
  // Si no caben todas, quedan fuera las importadas más antiguas: importar nunca
  // borra sesiones que ya estaban en este equipo.
  var skipped = 0;
  if (added > 0) {
    // Antes de recortar, las sesiones que no caben dejan su día en el registro (como si rotaran).
    saveProgress(recomputeProgress(loadProgress(), hist));
    hist.sort(function (a, b) { return (numOrNull(b.id) || 0) - (numOrNull(a.id) || 0); });
    for (var i = hist.length - 1; i >= 0 && hist.length > HISTORY_MAX; i--) {
      if (hist[i].importadoEn && !known["local:" + String(hist[i].id)]) {
        hist.splice(i, 1);
        skipped += 1;
      }
    }
    var saved = saveHistoryList(hist);
    if (saved < hist.length) skipped += hist.length - saved;
  }
  return { added: Math.max(0, added - skipped), dup: dup, invalid: invalid, skipped: skipped };
}

function showImportMsg(text, isError) {
  el.importHistoryMsg.textContent = text || "";
  el.importHistoryMsg.classList.toggle("is-error", !!isError);
}

function importHistoryFile(file) {
  if (!file) return;
  if (file.size > IMPORT_MAX_BYTES) {
    showImportMsg("El archivo es demasiado grande (máximo 8 MB).", true);
    return;
  }
  try {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = parseImportData(reader.result);
        var items = parsed ? parsed.items : null;
        if (!items) {
          showImportMsg("No reconozco el formato. Usa un archivo exportado con Historial JSON, JSON o Compartir.", true);
          return;
        }
        // Orden: registro de progreso (solo días que faltan), sesiones y resincronización.
        if (parsed.registro) {
          var reg = loadProgress();
          mergeProgressRegistry(reg, parsed.registro);
          saveProgress(reg);
        }
        var r = mergeImportedSessions(items);
        syncProgressFromHistory();
        renderPresetGrid();
        var parts = [];
        parts.push(r.added === 1 ? "1 sesión importada" : r.added + " sesiones importadas");
        if (r.dup) parts.push(r.dup + " ya estaban");
        if (r.invalid) parts.push(r.invalid + " no válidas, en curso o demasiado grandes");
        if (r.skipped) parts.push(r.skipped + " no cupieron (límite de " + HISTORY_MAX + "; tus sesiones no se tocaron)");
        showImportMsg(parts.join(" · ") + ".", r.added === 0 && !r.dup);
        renderModalData();
      } catch (e) {
        showImportMsg("Error al importar el archivo.", true);
      }
    };
    reader.onerror = function () { showImportMsg("No se pudo leer el archivo.", true); };
    reader.readAsText(file);
  } catch (e) {
    showImportMsg("No se pudo leer el archivo.", true);
  }
}
