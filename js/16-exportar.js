/* ==========================================================================
   PasoActivo — 16-exportar.js
   Período a exportar (#exportRangeModal), Historial JSON y Compartir IA.
   Usa: 02-dom.js, 08-almacen.js, 10-analisis.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   PERÍODO A EXPORTAR (Historial JSON / Compartir IA)
   Las entradas del historial usan como id el instante de término (ms), que
   sirve para filtrar por fecha. La sesión en curso cuenta como de hoy.
   ======================================================================== */
var exportRangeMode = null; // "download" | "share"
var exportRangeOverlayPressed = false;
var EXPORT_RANGE_TEXT = { all: "Todo el historial", "1": "Solo hoy", "7": "Últimos 7 días", "30": "Últimos 30 días" };

function startOfLocalDay(ts) {
  var d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

// 00:00 local de n días después (o antes). Con calendario, no con múltiplos de 24 h:
// en Chile el cambio de hora ocurre a medianoche y un día puede durar 23 o 25 h.
function addLocalDays(ts, n) {
  var d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

// "AAAA-MM-DD" (valor de <input type="date">) -> medianoche local; null si no es válida.
function parseDateInput(v) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return null;
  var t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return isFinite(t) ? t : null;
}

function toDateInputValue(ts) {
  var d = new Date(ts);
  var mm = d.getMonth() + 1;
  var dd = d.getDate();
  return d.getFullYear() + "-" + (mm < 10 ? "0" : "") + mm + "-" + (dd < 10 ? "0" : "") + dd;
}

function sessionEndTs(h, now) {
  if (h && h.en_curso) return now;
  return h && typeof h.id === "number" && isFinite(h.id) ? h.id : null;
}

// Devuelve { list, periodo, error }. range: "all" | "1" | "7" | "30" | "range".
function filterSessionsByRange(list, range, fromValue, toValue, now) {
  now = typeof now === "number" ? now : Date.now();
  if (range === "all") return { list: list, periodo: null, error: null };
  var from;
  var to;
  var desc;
  if (range === "range") {
    from = parseDateInput(fromValue);
    var toDay = parseDateInput(toValue);
    if (from === null || toDay === null) return { list: [], periodo: null, error: "Elige las dos fechas." };
    if (from > toDay) { var tmp = from; from = toDay; toDay = tmp; }
    to = addLocalDays(toDay, 1);
    desc = "Del " + toDateInputValue(from) + " al " + toDateInputValue(toDay);
  } else {
    var days = Number(range);
    if (!(days >= 1)) return { list: list, periodo: null, error: null };
    from = addLocalDays(now, -(days - 1));
    to = Infinity;
    desc = EXPORT_RANGE_TEXT[range] || ("Últimos " + days + " días");
  }
  var out = list.filter(function (h) {
    var ts = sessionEndTs(h, now);
    return ts !== null && ts >= from && ts < to;
  });
  return { list: out, periodo: desc, error: null };
}

function getSelectedExportRange() {
  var checked = el.exportRangeOptions.querySelector('input[name="exportRange"]:checked');
  return checked ? checked.value : "all";
}

function currentRangeSelection() {
  return filterSessionsByRange(getSessionsForExport(), getSelectedExportRange(), el.inpRangeFrom.value, el.inpRangeTo.value);
}

function updateExportRangeSummary() {
  var range = getSelectedExportRange();
  el.exportRangeDates.hidden = range !== "range";
  var sel = currentRangeSelection();
  var n = sel.list.length;
  if (sel.error) {
    el.exportRangeSummary.textContent = sel.error;
  } else if (n === 0) {
    el.exportRangeSummary.textContent = "No hay sesiones en ese período.";
  } else {
    var kb = 0;
    try { kb = Math.max(1, Math.round(JSON.stringify(buildAiExport(sel.list, null, sel.periodo), null, 2).length / 1024)); } catch (e) {}
    el.exportRangeSummary.textContent = n + (n === 1 ? " sesión" : " sesiones") + " · aprox. " + kb + " KB";
  }
  el.btnExportRangeGo.disabled = n === 0;
}

function openExportRange(mode) {
  exportRangeMode = mode;
  var now = Date.now();
  var radios = el.exportRangeOptions.querySelectorAll('input[name="exportRange"]');
  for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === "all";
  el.inpRangeTo.value = toDateInputValue(now);
  el.inpRangeFrom.value = toDateInputValue(addLocalDays(now, -29));
  el.btnExportRangeGo.textContent = mode === "share" ? "Compartir" : "Descargar";
  updateExportRangeSummary();
  var wasOpen = el.exportRangeModal.classList.contains("open");
  el.exportRangeModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  try { el.btnCloseExportRange.focus({ preventScroll: true }); } catch (e) {}
}

function closeExportRange() {
  var wasOpen = el.exportRangeModal.classList.contains("open");
  el.exportRangeModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  var mode = exportRangeMode;
  exportRangeMode = null;
  try {
    (mode === "share" ? el.btnShareAll : el.btnDownloadHistory).focus({ preventScroll: true });
  } catch (e) {}
}

function flashButtonLabel(labelEl, msg, restore) {
  labelEl.textContent = msg;
  setTimeout(function () { labelEl.textContent = restore; }, 2200);
}

// Se ejecuta dentro del toque en "Descargar"/"Compartir": navigator.share exige ese gesto.
function runExportRange() {
  var sel = currentRangeSelection();
  if (!sel.list.length) { updateExportRangeSummary(); return; }
  var mode = exportRangeMode;
  closeExportRange();
  var dStr = new Date().toISOString().slice(0, 10);
  var data = buildAiExport(sel.list, null, sel.periodo);
  if (mode === "share") {
    var text = buildCoachPrompt(sel.list.length) + "\n\n---\n" +
      (sel.periodo ? "Período: " + sel.periodo + "\n" : "") + historyReportText(sel.list);
    shareExport("pasoactivo_historial_" + dStr, text, data, function (msg) {
      flashButtonLabel(el.shareAllLabel, msg, "Compartir IA");
    });
  } else {
    triggerDownload("pasoactivo_historial_" + dStr + ".json", JSON.stringify(data, null, 2), "application/json");
    flashButtonLabel(el.downloadHistoryLabel, "Descargado", "Historial JSON");
  }
}
