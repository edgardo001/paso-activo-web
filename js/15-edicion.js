/* ==========================================================================
   PasoActivo — 15-edicion.js
   Editar una sesión del historial (#histEditModal).
   Usa: 01-datos.js, 02-dom.js, 08-almacen.js, 09-calorias.js, 10-analisis.js,
   12-progreso.js, 13-progreso-ui.js, 14-render.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   EDICIÓN POST-ENTRENAMIENTO DE UNA SESIÓN DEL HISTORIAL
   Agua, notas y distancia. Guardar relee el historial y busca por id, así
   no pisa una sesión que haya terminado mientras el modal estaba abierto.
   ======================================================================== */
var HIST_EDIT_WATER_MAX_ML = 20000;
var HIST_EDIT_NOTES_MAX = 500;
var HIST_EDIT_DIST_MAX_KM = 100;
var histEditId = null;
var histEditRefillCount = 0;
var histEditDistInitial = ""; // texto mostrado al abrir: si no cambia, la distancia no se toca
var histEditOverlayPressed = false;
var histEditMsgTimer = null;

function findHistoryIndex(list, id) {
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].id) === String(id)) return i;
  }
  return -1;
}

function formatKmInput(m) {
  return typeof m === "number" && isFinite(m) ? (m / 1000).toFixed(2).replace(".", ",") : "";
}

// "1,89", "1.89" o "2" -> metros; "" -> "vacío"; otra cosa -> null.
function parseKmInput(text) {
  var t = String(text === null || text === undefined ? "" : text).trim();
  if (t === "") return "vacío";
  if (!/^\d{1,3}(?:[.,]\d{1,3})?$/.test(t)) return null;
  var km = Number(t.replace(",", "."));
  if (!isFinite(km) || km < 0 || km > HIST_EDIT_DIST_MAX_KM) return null;
  return Math.round(km * 1000);
}

function showHistEditMsg(text) {
  clearTimeout(histEditMsgTimer);
  el.histEditMsg.textContent = text || "";
  if (text) histEditMsgTimer = setTimeout(function () { el.histEditMsg.textContent = ""; }, 4000);
}

function updateHistEditRefills() {
  el.histEditRefills.textContent = "Rellenos: " + histEditRefillCount;
}

function openHistEdit(id) {
  var list = getHistory();
  var idx = findHistoryIndex(list, id);
  if (idx < 0) return;
  var h = list[idx];
  histEditId = h.id;
  histEditRefillCount = typeof h.waterRellenos === "number" ? h.waterRellenos : 0;
  el.histEditMeta.textContent = (h.preset || "Sesión") + " • " + (h.date || "");
  el.inpEditWater.value = String(typeof h.waterMlConsumidos === "number" ? h.waterMlConsumidos : 0);
  el.inpEditNotes.value = typeof h.notas === "string" ? h.notas : "";
  setEditFeel(isFeel(h.sensacion) ? h.sensacion : "");
  el.editCompletedRow.hidden = h.cerradaAlReabrir !== true;
  el.chkEditCompleted.checked = false;
  el.inpEditDist.value = formatKmInput(h.distanceM);
  histEditDistInitial = el.inpEditDist.value;
  var original = typeof h.distanciaOriginalM === "number" ? h.distanciaOriginalM : h.distanceM;
  el.histEditDistNote.textContent = "Original del GPS: " + formatKmInput(original || 0) + " km. " +
    "Corrígela solo si el GPS falló; recalcula ritmo, velocidad y calorías.";
  updateHistEditRefills();
  showHistEditMsg("");
  var wasOpen = el.histEditModal.classList.contains("open");
  el.histEditModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  try { el.btnCloseHistEdit.focus({ preventScroll: true }); } catch (e) {}
}

var histEditFeel = "";

function setEditFeel(v) {
  histEditFeel = v;
  el.editFeelRow.querySelectorAll("[data-edit-feel]").forEach(function (b) {
    b.setAttribute("aria-pressed", b.getAttribute("data-edit-feel") === v ? "true" : "false");
  });
}

el.editFeelRow.addEventListener("click", function (e) {
  var b = e.target.closest("[data-edit-feel]");
  if (b) setEditFeel(b.getAttribute("data-edit-feel"));
});

function closeHistEdit() {
  var wasOpen = el.histEditModal.classList.contains("open");
  el.histEditModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  clearTimeout(histEditMsgTimer);
  var id = histEditId;
  histEditId = null;
  if (id !== null) focusHistoryCard(id);
}

// Deja abierta la tarjeta de la sesión y devuelve el foco a su botón Editar.
function focusHistoryCard(id) {
  try {
    var heads = el.historyList.querySelectorAll(".hist-head");
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getAttribute("data-hist-id") !== String(id)) continue;
      heads[i].parentElement.classList.add("is-open");
      heads[i].setAttribute("aria-expanded", "true");
      var editBtn = heads[i].parentElement.querySelector('[data-hist-action="edit"]');
      if (editBtn) editBtn.focus({ preventScroll: true });
      break;
    }
  } catch (e) {}
}

function stepHistEditWater(delta) {
  var ml = parseMl(el.inpEditWater.value);
  if (ml === null || ml < 0) ml = 0;
  ml = Math.max(0, Math.min(HIST_EDIT_WATER_MAX_ML, ml + delta));
  el.inpEditWater.value = String(ml);
}

// kcal tras cambiar el esfuerzo: con el peso de la sesión; si no lo guardó
// (versiones anteriores a 1.7.0), en proporción al esfuerzo, sin borrar las kcal.
function rescaleKcal(oldKcal, oldVo2, newVo2, weightKg) {
  if (typeof weightKg === "number" && isFinite(weightKg)) return kcalFromVo2Min(newVo2, weightKg);
  if (typeof oldKcal === "number" && oldVo2 > 0) return Math.round(oldKcal * newVo2 / oldVo2);
  return typeof oldKcal === "number" ? oldKcal : null;
}

// Corrige la distancia de una sesión guardada (ver docs/spects/2026-12-08-*).
// ACSM por intervalo: VO2·min = a·d + 3,5·t, así que solo la parte con GPS válido
// cambia, en a·Δd. Las fases o intervalos por MET no dependen de la distancia.
function applyDistanceEdit(h, newM) {
  var oldM = typeof h.distanceM === "number" && isFinite(h.distanceM) ? h.distanceM : 0;
  if (newM === oldM) return false;
  if (typeof h.distanciaOriginalM !== "number") h.distanciaOriginalM = oldM;
  h.distanceM = newM;
  if (newM === h.distanciaOriginalM) delete h.distanciaOriginalM;

  var an = h.analisis;
  if (!an || !Array.isArray(an.fases)) return true;
  var weight = typeof h.weightKg === "number" ? h.weightKg : null;
  var dVo2 = 0;
  if (oldM > 0) {
    var f = newM / oldM;
    an.fases.forEach(function (ph) {
      var oldD = typeof ph.distancia_m === "number" ? ph.distancia_m : 0;
      var newD = Math.round(oldD * f);
      var gpsFrac = ph.segundos > 0 ? Math.min(1, Math.max(0, (ph.segundos_con_gps_valido || 0) / ph.segundos)) : 0;
      var a = ph.tipo === PHASE_TYPE_NAMES.run ? 0.2 : 0.1;
      var dv = a * (newD - oldD) * gpsFrac;
      ph.distancia_m = newD;
      var smPh = speedMetrics(ph.segundos, newD);
      ph.velocidad_kmh = smPh.velocidad_kmh;
      ph.ritmo_min_km = smPh.ritmo_min_km;
      if (dv !== 0 && typeof ph.esfuerzo_vo2_ml_kg === "number") {
        var oldPhVo2 = ph.esfuerzo_vo2_ml_kg;
        ph.esfuerzo_vo2_ml_kg = round1(Math.max(0, oldPhVo2 + dv));
        ph.kcal = rescaleKcal(ph.kcal, oldPhVo2, ph.esfuerzo_vo2_ml_kg, weight);
      }
      dVo2 += dv;
    });
  }
  an.distancia_m = newM;
  var sm = speedMetrics(an.tiempo_activo_s, newM);
  an.velocidad_media_kmh = sm.velocidad_kmh;
  an.ritmo_medio_min_km = sm.ritmo_min_km;
  if (dVo2 !== 0 && typeof an.esfuerzo_vo2_ml_kg === "number") {
    var oldVo2 = an.esfuerzo_vo2_ml_kg;
    an.esfuerzo_vo2_ml_kg = round1(Math.max(0, oldVo2 + dVo2));
    an.kcal_estimadas = rescaleKcal(an.kcal_estimadas, oldVo2, an.esfuerzo_vo2_ml_kg, weight);
    var oldEntryVo2 = typeof h.kcalVo2Min === "number" ? h.kcalVo2Min : oldVo2;
    h.kcalVo2Min = an.esfuerzo_vo2_ml_kg;
    h.kcal = rescaleKcal(h.kcal, oldEntryVo2, h.kcalVo2Min, weight);
  }
  return true;
}

function saveHistEdit() {
  if (histEditId === null) return;
  var ml = parseMl(el.inpEditWater.value);
  if (ml === null || ml < 0 || ml > HIST_EDIT_WATER_MAX_ML) {
    showHistEditMsg("Agua: escribe un número entre 0 y 20000 ml.");
    return;
  }
  // El campo muestra la distancia redondeada a 10 m: si no se cambió el texto,
  // no es una edición (si no, 1894 m pasaría a 1890 al guardar solo el agua).
  var distText = String(el.inpEditDist.value || "").trim();
  var distM = distText === histEditDistInitial ? "vacío" : parseKmInput(distText);
  if (distM === null) {
    showHistEditMsg("Distancia: escribe los kilómetros, entre 0 y " + HIST_EDIT_DIST_MAX_KM + " (ej.: 1,89).");
    return;
  }
  var notes = String(el.inpEditNotes.value || "").trim().slice(0, HIST_EDIT_NOTES_MAX);

  // Se relee el historial: pudo terminar una sesión mientras el modal estaba abierto.
  var list = getHistory();
  var idx = findHistoryIndex(list, histEditId);
  if (idx < 0) {
    showHistEditMsg("Esta sesión ya no está en el historial.");
    return;
  }
  var h = list[idx];
  var changed = false;
  var oldMl = typeof h.waterMlConsumidos === "number" ? h.waterMlConsumidos : 0;
  var oldRefills = typeof h.waterRellenos === "number" ? h.waterRellenos : 0;
  if (ml !== h.waterMlConsumidos) { h.waterMlConsumidos = ml; changed = true; }
  if (histEditRefillCount !== oldRefills) { h.waterRellenos = histEditRefillCount; changed = true; }
  var oldNotes = typeof h.notas === "string" ? h.notas : "";
  if (notes !== oldNotes) {
    if (notes) h.notas = notes; else delete h.notas;
    changed = true;
  }
  if (distM !== "vacío" && applyDistanceEdit(h, distM)) changed = true;

  // La sensación y la confirmación no marcan "editada": esa marca significa que se
  // corrigieron agua, notas o distancia. Sí cambian la progresión.
  var progressChanged = false;
  var oldFeel = isFeel(h.sensacion) ? h.sensacion : "";
  if (histEditFeel !== oldFeel) {
    if (histEditFeel) h.sensacion = histEditFeel; else delete h.sensacion;
    progressChanged = true;
  }
  if (h.cerradaAlReabrir === true && el.chkEditCompleted.checked) {
    delete h.cerradaAlReabrir;
    progressChanged = true;
  }

  if (changed) {
    h.editadoEn = new Date().toISOString();
  }
  if (changed || progressChanged) {
    saveHistoryList(list);
  }
  if (changed) {
    syncEditedFinishedSession(h, ml - oldMl, histEditRefillCount > oldRefills);
  }
  if (progressChanged) {
    syncProgressFromHistory();
    renderPresetGrid();
  }
  var wasOpen = el.histEditModal.classList.contains("open");
  el.histEditModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  clearTimeout(histEditMsgTimer);
  var id = histEditId;
  histEditId = null;
  renderModalData();
  focusHistoryCard(id);
}

// Si se editó la sesión recién terminada, state debe coincidir: si no, la botella o un
// cambio de peso volverían a escribir en el historial los valores anteriores.
function syncEditedFinishedSession(h, mlDelta, refilled) {
  if (state.status !== "finished" || String(h.id) !== String(state.finishedSessionId)) return;
  try {
    if (typeof h.waterMlConsumidos === "number") state.waterMlConsumidos = h.waterMlConsumidos;
    if (typeof h.waterRellenos === "number") state.waterRellenos = h.waterRellenos;
    var desde = typeof state.waterMlDesdeRelleno === "number" ? state.waterMlDesdeRelleno : 0;
    desde = refilled ? Math.max(0, mlDelta) : desde + mlDelta;
    state.waterMlDesdeRelleno = Math.max(0, Math.min(desde, state.waterMlTotal, state.waterMlConsumidos));
    normalizeWater();
    if (typeof h.distanceM === "number") state.distanceMeters = h.distanceM;
    if (typeof h.kcalVo2Min === "number") state.finishedVo2Min = h.kcalVo2Min;
    saveState();
    updateWaterUi();
    updateKcalUi();
  } catch (e) {}
}
