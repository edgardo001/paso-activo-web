/* ==========================================================================
   PasoActivo — 13-progreso-ui.js
   Selector de niveles (#presetGrid) y modal "¿Cómo te sentiste?"
   (#finishModal).
   Usa: 01-datos.js, 02-dom.js, 06-plan.js, 08-almacen.js, 11-analytics.js,
   12-progreso.js. Dentro de funciones también llama a 14-render.js,
   15-edicion.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   PROGRESIÓN: selector de niveles y modal "Sesión terminada"
   ======================================================================== */
var MEDAL_SVG =
  '<path d="M8.5 2.5l2.3 6M15.5 2.5l-2.3 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>' +
  '<circle cx="12" cy="15" r="6.5" fill="currentColor"></circle>' +
  '<path d="M12 11.3l1.1 2.2 2.4.35-1.75 1.7.42 2.4L12 16.8l-2.17 1.15.42-2.4-1.75-1.7 2.4-.35z" fill="var(--bg-surface)" opacity="0.75"></path>';
var CHECK_SVG = '<polyline points="20 6 9 17 4 12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>';

function svgIcon(cls, inner) {
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = inner;
  return svg;
}

function medalIcon(kind) {
  return svgIcon("medal-icon medal-" + kind, MEDAL_SVG);
}

function presetButton(key, lv, isSuggested) {
  var p = PRESETS[key];
  var b = document.createElement("button");
  b.type = "button";
  b.className = "preset-btn" + (key === "custom" ? " preset-wide" : "");
  b.setAttribute("data-preset", key);
  var name = document.createElement("span");
  name.className = "preset-name";
  name.textContent = p.name;
  var desc = document.createElement("span");
  desc.className = "preset-desc";
  desc.textContent = key === "custom" ? "Personalizar tiempos" : presetDescText(p);
  b.appendChild(name);
  b.appendChild(desc);
  var label = p.name + ", " + desc.textContent;
  var st = null;
  if (lv) {
    var stText = levelStatusText(lv);
    st = document.createElement("span");
    st.className = "preset-status";
    if (lv.insignia) st.appendChild(medalIcon(lv.insignia));
    else if (lv.superadoPorSuperior) st.appendChild(svgIcon("check-icon", CHECK_SVG));
    if (stText) {
      var t = document.createElement("span");
      t.textContent = stText;
      st.appendChild(t);
      label += ". " + stText;
    }
    b.appendChild(st);
  }
  if (isSuggested && st) {
    var tag = document.createElement("span");
    tag.className = "preset-tag";
    tag.textContent = "Sugerido";
    st.appendChild(tag);
    label += ". Nivel sugerido";
  }
  b.setAttribute("aria-label", label);
  return b;
}

// Genera el selector desde STAGES y PRESETS; vuelve a aplicar activo y bloqueo.
function renderPresetGrid() {
  var prog = getProgress();
  var grid = el.presetGrid;
  grid.innerHTML = "";
  STAGES.forEach(function (st, i) {
    var head = document.createElement("div");
    head.className = "preset-stage-head";
    var n = document.createElement("span");
    n.textContent = st.name;
    var cnt = document.createElement("span");
    cnt.className = "preset-stage-count";
    cnt.textContent = prog.stages[i].superados + " de " + prog.stages[i].total + " superados";
    head.appendChild(n);
    head.appendChild(cnt);
    grid.appendChild(head);
    st.levels.forEach(function (k) {
      grid.appendChild(presetButton(k, prog.levels[k], prog.sugerido === k));
    });
  });
  var other = document.createElement("div");
  other.className = "preset-stage-head";
  other.textContent = "Libre";
  grid.appendChild(other);
  grid.appendChild(presetButton("custom", null, false));
  var locked = sessionConfigLocked();
  grid.querySelectorAll(".preset-btn").forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-preset") === state.preset);
    b.disabled = locked;
  });
}

var finishModalTimer = null;
var finishShowOnVisible = false;
var finishCtx = null; // { id, key, medalBefore } de la sesión recién guardada
var finishOverlayPressed = false;

// Punto único tras guardar una sesión (Terminar o autocierre al acabar el plan).
function isStageLevelDone(p, k) { return !!(p.levels[k].insignia || p.levels[k].superadoPorSuperior); }

function clearPendingFeeling() {
  state.feelingPendingId = null;
  state.feelingMedalBefore = null;
  state.feelingHadDayBefore = null;
  state.feelingStageDoneBefore = null;
}

function onSessionSaved(id) {
  if (id === null || id === undefined) return;
  var regBefore = loadProgress();
  var before = computeProgress(regBefore, Date.now());
  var entry = null;
  var hist = getHistory();
  var idx = findHistoryIndex(hist, id);
  if (idx >= 0) entry = hist[idx];
  var key = entry ? presetKeyOfEntry(entry) : null;
  var hadDay = !!(key && entry && regBefore.niveles && regBefore.niveles[key] &&
    Object.prototype.hasOwnProperty.call(regBefore.niveles[key], sessionDayKey(entry)));
  var stDone = false;
  if (key) stDone = stageOfLevel(key).levels.every(function (k) { return isStageLevelDone(before, k); });
  finishCtx = { id: id, key: key, medalBefore: key ? before.levels[key].insignia : null,
    hadDayBefore: hadDay, stageDoneBefore: stDone };
  syncProgressFromHistory();
  renderPresetGrid();
  state.feelingPendingId = id;
  state.feelingMedalBefore = finishCtx.medalBefore;
  state.feelingHadDayBefore = hadDay;
  state.feelingStageDoneBefore = stDone;
  saveState();
  scheduleFinishModal(2500);
}

function scheduleFinishModal(delayMs) {
  clearTimeout(finishModalTimer);
  finishModalTimer = setTimeout(function () {
    if (document.hidden) {
      finishShowOnVisible = true;
      return;
    }
    openFinishModal();
  }, delayMs);
}

document.addEventListener("visibilitychange", function () {
  if (!document.hidden && finishShowOnVisible) {
    finishShowOnVisible = false;
    scheduleFinishModal(600);
  }
});

function pendingFinishEntry() {
  if (state.feelingPendingId === null || state.feelingPendingId === undefined) return null;
  var hist = getHistory();
  var idx = findHistoryIndex(hist, state.feelingPendingId);
  return idx >= 0 ? hist[idx] : null;
}

function openFinishModal() {
  if (typeof uiLocked !== "undefined" && uiLocked) return;
  var h = pendingFinishEntry();
  if (!h) {
    state.feelingPendingId = null;
    saveState();
    return;
  }
  // Tras una recarga, finishCtx se perdió: se reconstruye con lo guardado en state.
  if (!finishCtx || String(finishCtx.id) !== String(h.id)) {
    var mb = state.feelingMedalBefore;
    finishCtx = { id: h.id, key: presetKeyOfEntry(h), medalBefore: MEDAL_NAMES[mb] ? mb : null,
      hadDayBefore: state.feelingHadDayBefore === true, stageDoneBefore: state.feelingStageDoneBefore === true };
  }
  el.finishAskView.hidden = false;
  el.finishResultView.hidden = true;
  var key = presetKeyOfEntry(h);
  el.finishSummary.textContent = (key ? PRESETS[key].name : (h.preset || "Sesión")) +
    " • " + formatTime(h.analisis ? h.analisis.tiempo_activo_s : h.durationSec) + " de ejercicio";
  var late = h.cerradaAlReabrir === true;
  el.finishLateBox.hidden = !late;
  el.chkFinishCompleted.checked = false;
  if (late) {
    el.finishLateText.textContent = "La app no estuvo abierta durante parte del plan y la sesión se cerró sola" +
      (h.cierreTardioMin ? ", " + h.cierreTardioMin + " minutos después del final" : "") +
      ". ¿Hiciste la sesión completa? Si no lo confirmas, no cuenta para subir de nivel.";
  }
  var wasOpen = el.finishModal.classList.contains("open");
  el.finishModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  try { el.finishAskView.querySelector(".feel-btn").focus({ preventScroll: true }); } catch (e) {}
}

function closeFinishModal() {
  clearTimeout(finishModalTimer);
  finishShowOnVisible = false;
  var wasOpen = el.finishModal.classList.contains("open");
  el.finishModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  if (state.feelingPendingId !== null) {
    clearPendingFeeling();
    saveState();
  }
}

// Guarda la respuesta (feel null = Omitir) y muestra el resultado de la progresión.
function answerFeeling(feel) {
  var hist = getHistory();
  var idx = findHistoryIndex(hist, state.feelingPendingId);
  if (idx < 0) {
    closeFinishModal();
    return;
  }
  var h = hist[idx];
  if (!finishCtx || String(finishCtx.id) !== String(h.id)) {
    var mb = state.feelingMedalBefore;
    finishCtx = { id: h.id, key: presetKeyOfEntry(h), medalBefore: MEDAL_NAMES[mb] ? mb : null,
      hadDayBefore: state.feelingHadDayBefore === true, stageDoneBefore: state.feelingStageDoneBefore === true };
  }
  if (isFeel(feel)) h.sensacion = feel;
  // La casilla "Sí, la hice completa" basta para confirmar, aunque se omita la sensación.
  if (h.cerradaAlReabrir && el.chkFinishCompleted.checked) delete h.cerradaAlReabrir;
  setHistory(hist);
  clearPendingFeeling();
  saveState();
  var reg = syncProgressFromHistory();
  renderPresetGrid();
  renderModalData();
  showFinishResult(h, computeProgress(reg, Date.now()));
}

// El contexto (finishCtx) se captura en onSessionSaved, antes de sincronizar el registro.
function showFinishResult(h, prog) {
  var v = sessionValidity(h);
  var key = v.key;
  var result = "";
  var next = "";
  el.finishMedal.innerHTML = "";
  if (!key) {
    result = h.sensacion ? "Sensación guardada." : "Sesión guardada.";
    next = "Las sesiones A medida no cuentan para subir de nivel.";
  } else if (!v.ok) {
    var name = PRESETS[key].name;
    if (v.reason === "trote_insuficiente") {
      result = "Esta sesión no cuenta para subir: hiciste el " + v.pct + " % del trote y se necesita el " + Math.round(PROGRESS_MIN_RUN_RATIO * 100) + " %.";
      next = "Para que cuente, completa los bloques de trote sin saltarlos.";
    } else if (v.reason === "muy_duro") {
      result = "Muy duro no cuenta para subir. Repite el " + name + " antes de avanzar.";
      next = "Si te equivocaste de botón, cámbialo en el historial con Editar sesión.";
    } else if (v.reason === "cerrada_al_reabrir") {
      result = "No cuenta para subir: la sesión se cerró sola y no confirmaste que la hiciste completa.";
      next = "Si la hiciste, confírmalo en el historial con Editar sesión.";
    } else {
      result = "Esta sesión no cuenta para subir: no hay datos del trote.";
    }
  } else {
    var lv = prog.levels[key];
    var nm = PRESETS[key].name;
    var before = finishCtx && String(finishCtx.id) === String(h.id) ? finishCtx.medalBefore : undefined;
    var gained = lv.insignia && before !== undefined && lv.insignia !== before;
    var ctxOk = finishCtx && String(finishCtx.id) === String(h.id);
    var sameDay = !gained && ctxOk && finishCtx.hadDayBefore === true;
    if (lv.insignia) el.finishMedal.appendChild(medalIcon(lv.insignia));
    if (gained && lv.insignia === "bronce") {
      result = nm + " superado: insignia de bronce.";
    } else if (gained) {
      result = "Insignia de " + MEDAL_NAMES[lv.insignia] + " en el " + nm + ".";
    } else if (sameDay) {
      result = "Sesión válida para el " + nm + ", pero ya habías entrenado este nivel " +
        (sessionDayKey(h) === toDateInputValue(Date.now()) ? "hoy" : "ese día") + ": cuenta un día por nivel.";
    } else if (lv.insignia) {
      result = "Sesión válida para el " + nm + ". Llevas " + lv.dias + " días con este nivel.";
      if (lv.insignia !== "oro") {
        var nm2 = lv.insignia === "bronce" ? "plata" : "oro";
        next = "Con " + (lv.requeridas * (nm2 === "plata" ? 2 : 3)) + " días llegas a la insignia de " + nm2 + ".";
      }
    } else if (lv.dias >= lv.requeridas) {
      result = "Sesión válida para el " + nm + ": " + lv.dias + " de " + lv.requeridas + ".";
      next = lv.faltanDias > 0
        ? "Faltan " + lv.faltanDias + (lv.faltanDias === 1 ? " día" : " días") + " para superar el nivel: el cuerpo necesita tiempo para adaptarse."
        : "Una sesión más para superar el nivel.";
    } else {
      result = "Sesión válida para el " + nm + ": " + lv.dias + " de " + lv.requeridas + ".";
    }
    if (gained) {
      if (lv.insignia !== "oro") {
        var nextMedal = lv.insignia === "bronce" ? "plata" : "oro";
        var need = lv.requeridas * (nextMedal === "plata" ? 2 : 3);
        next = "Con " + need + " días llegas a la insignia de " + nextMedal + ".";
      }
      if (lv.insignia === "bronce") {
        var st = stageOfLevel(key);
        var stageDone = st.levels.every(function (k) { return isStageLevelDone(prog, k); });
        // Solo se anuncia si la etapa se completa con esta sesión.
        if (stageDone && ctxOk && finishCtx.stageDoneBefore === true) stageDone = false;
        if (prog.completo) next = "Completaste todas las etapas. Sigue con cualquier nivel o con A medida.";
        else if (stageDone) next = "Etapa " + st.name + " completada. Siguiente nivel sugerido: " + PRESETS[prog.sugerido].name + ".";
        else if (prog.sugerido) next = "Siguiente nivel sugerido: " + PRESETS[prog.sugerido].name + ".";
      }
      trackEvent("nivel_superado", { nivel: nm, insignia: lv.insignia });
    }
  }
  el.finishResult.textContent = result;
  el.finishNext.textContent = next;
  el.finishAskView.hidden = true;
  el.finishResultView.hidden = false;
  try { el.btnFinishDone.focus({ preventScroll: true }); } catch (e) {}
}

el.finishAskView.addEventListener("click", function (e) {
  var b = e.target.closest(".feel-btn");
  if (b) answerFeeling(b.getAttribute("data-feel"));
});
// X, fondo o Escape: si aún se está preguntando, equivale a Omitir (muestra el
// resultado, que puede traer una insignia); en la vista de resultado, cierra.
function dismissFinishModal() {
  if (!el.finishAskView.hidden) answerFeeling(null);
  else closeFinishModal();
}

// Al empezar otra sesión o reiniciar, la pregunta de la anterior ya no tiene sentido.
function cancelPendingFinishModal() {
  clearTimeout(finishModalTimer);
  finishShowOnVisible = false;
  if (el.finishModal.classList.contains("open")) {
    el.finishModal.classList.remove("open");
    popOverlayHistory();
  }
  if (state.feelingPendingId !== null) {
    clearPendingFeeling();
    saveState();
  }
}

el.btnFinishSkip.addEventListener("click", function () { answerFeeling(null); });
el.btnFinishDone.addEventListener("click", closeFinishModal);
el.btnCloseFinishModal.addEventListener("click", dismissFinishModal);
el.finishModal.addEventListener("pointerdown", function (e) {
  finishOverlayPressed = e.target === el.finishModal;
});
el.finishModal.addEventListener("click", function (e) {
  if (e.target === el.finishModal && finishOverlayPressed) dismissFinishModal();
  finishOverlayPressed = false;
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && el.finishModal.classList.contains("open")) dismissFinishModal();
});
