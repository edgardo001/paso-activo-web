/* ==========================================================================
   PasoActivo — 19-eventos.js
   Listeners de la interfaz: todo lo que reacciona a toques y teclas.
   Usa: 01-datos.js, 02-dom.js, 03-dispositivo.js, 05-voz.js, 06-plan.js,
   07-gps.js, 08-almacen.js, 09-calorias.js, 10-analisis.js, 11-analytics.js,
   14-render.js, 15-edicion.js, 16-exportar.js, 17-importar.js, 18-modales.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   EVENT LISTENERS
   ======================================================================== */
el.btnQuickTheme.addEventListener("click", function () {
  state.lightTheme = !state.lightTheme;
  applyTheme();
  saveState();
});

el.chkLightTheme.addEventListener("change", function () {
  state.lightTheme = el.chkLightTheme.checked;
  applyTheme();
  saveState();
});

el.btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", updateFullscreenUi);
document.addEventListener("webkitfullscreenchange", updateFullscreenUi);
window.addEventListener("orientationchange", function () {
  if (isFullscreen()) lockPortrait();
});

el.btnStageLock.addEventListener("click", function () {
  vibrate([80]);
  setLocked(true);
});
el.btnUnlock.addEventListener("pointerdown", startUnlockPress);
el.btnUnlock.addEventListener("pointerup", stopUnlockPress);
el.btnUnlock.addEventListener("pointercancel", stopUnlockPress);
el.btnUnlock.addEventListener("pointerleave", stopUnlockPress);
el.btnUnlock.addEventListener("contextmenu", function (e) {
  e.preventDefault();
});
el.btnUnlock.addEventListener("keydown", function (e) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    startUnlockPress(e);
  }
});
el.btnUnlock.addEventListener("keyup", stopUnlockPress);
window.addEventListener("blur", stopUnlockPress);

el.btnOpenSettings.addEventListener("click", openDrawer);
el.btnCloseSettings.addEventListener("click", closeDrawer);
el.drawerBackdrop.addEventListener("click", closeDrawer);
el.settingsDrawer.addEventListener("scroll", updateDrawerScrollHint);
window.addEventListener("resize", updateDrawerScrollHint);

el.btnStartPause.addEventListener("click", toggleStartPause);
el.btnPrev.addEventListener("click", function () { jumpSegment(-1); });
el.btnNext.addEventListener("click", function () { jumpSegment(1); });
el.btnFinish.addEventListener("click", finishWorkout);
el.btnReset.addEventListener("click", resetWorkout);

el.presetGrid.addEventListener("click", function (e) {
  if (sessionConfigLocked()) return;
  var btn = e.target.closest(".preset-btn");
  if (!btn) return;
  var key = btn.getAttribute("data-preset");
  if (!PRESETS[key]) return;
  state.preset = key;
  if (key !== "custom") {
    state.runMin = PRESETS[key].runMin;
    state.walkMin = PRESETS[key].walkMin;
    state.rounds = PRESETS[key].rounds;
  }
  syncConfigControls();
  saveState();
  render();
});

function onCustomInput() {
  if (sessionConfigLocked()) {
    syncConfigControls();
    return;
  }
  state.preset = "custom";
  var rVal = parseFloat(el.inpRun.value);
  var wVal = parseFloat(el.inpWalk.value);
  var rndVal = parseInt(el.inpRounds.value, 10);

  state.runMin = !isNaN(rVal) && rVal > 0 ? Math.min(120, rVal) : 0.1;
  state.walkMin = !isNaN(wVal) && wVal > 0 ? Math.min(120, wVal) : 0.1;
  state.rounds = !isNaN(rndVal) && rndVal >= 1 ? Math.min(50, rndVal) : 1;

  var btns = el.presetGrid.querySelectorAll(".preset-btn");
  btns.forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-preset") === "custom");
  });

  saveState();
  render();
}

el.inpRun.addEventListener("input", onCustomInput);
el.inpRun.addEventListener("change", function () {
  onCustomInput();
  el.inpRun.value = state.runMin;
});

el.inpWalk.addEventListener("input", onCustomInput);
el.inpWalk.addEventListener("change", function () {
  onCustomInput();
  el.inpWalk.value = state.walkMin;
});

el.inpRounds.addEventListener("input", onCustomInput);
el.inpRounds.addEventListener("change", function () {
  onCustomInput();
  el.inpRounds.value = state.rounds;
});

el.chkSkipWarmup.addEventListener("change", function () {
  if (sessionConfigLocked()) {
    el.chkSkipWarmup.checked = !!state.skipWarmup;
    return;
  }
  state.skipWarmup = el.chkSkipWarmup.checked;
  saveState();
  render();
});

el.chkRoundTrip.addEventListener("change", function () {
  state.roundTrip = el.chkRoundTrip.checked;
  state.turnAnnounced = false;
  saveState();
  render();
});

el.chkAnalytics.addEventListener("change", function () {
  state.analyticsConsent = !!el.chkAnalytics.checked;
  saveState();
  if (state.analyticsConsent) {
    loadAnalytics();
  } else {
    disableAnalytics();
  }
});

el.chkKeepBg.addEventListener("change", function () {
  state.keepBg = el.chkKeepBg.checked;
  if (state.status === "running") {
    if (state.keepBg) startBgAudio();
    else stopBgAudio();
  }
  saveState();
});

el.chkVoiceTips.addEventListener("change", function () {
  state.voiceTips = el.chkVoiceTips.checked;
  saveState();
});

el.chkHaptics.addEventListener("change", function () {
  state.haptics = el.chkHaptics.checked;
  saveState();
  if (state.haptics) vibrate([60, 60, 60]);
});

el.chkSound.addEventListener("change", function () {
  state.sound = el.chkSound.checked;
  saveState();
  if (state.sound) playTone([523.25, 659.25], 0.1);
});

el.btnTestAudio.addEventListener("click", function () {
  playTone([523.25, 659.25], 0.12);
  speak("Audio de PasoActivo funcionando correctamente.");
});

el.btnTestHaptics.addEventListener("click", function () {
  // Se ignora el interruptor a propósito: la prueba debe funcionar
  // aunque la vibración esté apagada, para poder comprobarla.
  try {
    if (!vibrateSupported()) return;
    navigator.vibrate([80, 60, 80, 60, 160]);
  } catch (e) {}
});

el.btnPingGps.addEventListener("click", pingSingleGps);
el.btnModalFixGps.addEventListener("click", pingSingleGps);

el.btnGpsModal.addEventListener("click", openGpsModal);
el.btnPlanGuide.addEventListener("click", openPlanModal);
el.btnImportHistory.addEventListener("click", function () {
  showImportMsg("");
  el.inpImportHistory.value = "";
  el.inpImportHistory.click();
});
el.inpImportHistory.addEventListener("change", function () {
  var f = el.inpImportHistory.files && el.inpImportHistory.files[0];
  importHistoryFile(f);
});
el.btnClosePlanModal.addEventListener("click", closePlanModal);
var planOverlayPressed = false;
el.planModal.addEventListener("pointerdown", function (e) {
  planOverlayPressed = e.target === el.planModal;
});
el.planModal.addEventListener("click", function (e) {
  if (e.target === el.planModal && planOverlayPressed) closePlanModal();
  planOverlayPressed = false;
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && el.planModal.classList.contains("open")) closePlanModal();
});
el.historyList.addEventListener("click", function (e) {
  var actionBtn = e.target.closest("[data-hist-action]");
  if (actionBtn) {
    handleHistoryAction(
      actionBtn.getAttribute("data-hist-action"),
      actionBtn.getAttribute("data-hist-id"),
      actionBtn
    );
    return;
  }
  var head = e.target.closest(".hist-head");
  if (head) {
    var card = head.parentElement;
    var open = card.classList.toggle("is-open");
    head.setAttribute("aria-expanded", open ? "true" : "false");
  }
});
el.btnSessionToastOpen.addEventListener("click", function () {
  hideSessionToast();
  openGpsModal();
});
el.btnSessionToastClose.addEventListener("click", hideSessionToast);
el.btnCloseGpsModal.addEventListener("click", closeGpsModal);
el.gpsModal.addEventListener("click", function (e) {
  if (e.target === el.gpsModal) closeGpsModal();
});

el.btnPwaInstallClose.addEventListener("click", function () {
  el.pwaInstallBanner.classList.remove("is-visible");
  try { localStorage.setItem("pasoactivo_pwa_install_dismissed", "1"); } catch (e) {}
});
el.btnPwaUpdateClose.addEventListener("click", function () {
  el.pwaUpdateBanner.classList.remove("is-visible");
});
el.btnPwaUpdate.addEventListener("click", function () {
  swUpdatePending = true;
  try {
    if (swRegistration && swRegistration.waiting) {
      swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
  } catch (e) {}
  try { window.location.reload(); } catch (e) {}
});
el.btnCloseIosInstall.addEventListener("click", closeIosInstallModal);
el.iosInstallModal.addEventListener("click", function (e) {
  if (e.target === el.iosInstallModal) closeIosInstallModal();
});

el.btnWelcomeClose.addEventListener("click", closeWelcomeModal);
el.welcomeModal.addEventListener("click", function (e) {
  if (e.target === el.welcomeModal) closeWelcomeModal();
});

// Botella de agua: modal propio (sin prompt()/alert() del navegador).
var waterMsgTimer = null;

function showWaterMsg(text) {
  clearTimeout(waterMsgTimer);
  el.waterModalMsg.textContent = text || "";
  if (text) waterMsgTimer = setTimeout(function () { el.waterModalMsg.textContent = ""; }, 3500);
}

function openWaterModal() {
  var wasOpen = el.waterModal.classList.contains("open");
  el.inpWaterCustom.value = "";
  el.inpWaterTotal.value = String(state.waterMlTotal);
  el.inpWaterTap.value = String(state.waterMlPorToque);
  showWaterMsg("");
  updateWaterUi();
  el.waterModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  // Sin autofocus en el campo: abriría el teclado en móvil y lo habitual es un toque rápido.
  try { el.btnCloseWaterModal.focus({ preventScroll: true }); } catch (e) {}
}

function closeWaterModal() {
  var wasOpen = el.waterModal.classList.contains("open");
  el.waterModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  clearTimeout(waterMsgTimer);
  try { el.btnWater.focus({ preventScroll: true }); } catch (e) {}
}

function applyCustomWater(sign) {
  var ml = parseMl(el.inpWaterCustom.value);
  if (ml === null || ml <= 0) {
    showWaterMsg("Escribe una cantidad mayor que 0.");
    return;
  }
  if (sign < 0 && state.waterMlConsumidos === 0) {
    showWaterMsg("No hay agua registrada para restar.");
    return;
  }
  if (sign > 0 && getWaterRemaining() === 0) {
    showWaterMsg("La botella está vacía. Rellénala para seguir sumando.");
    return;
  }
  var applied = registrarAgua(sign * ml);
  vibrate(30);
  if (sign > 0 && applied < ml) {
    showWaterMsg("Se sumaron " + applied + " ml: la botella quedó vacía.");
    return;
  }
  closeWaterModal();
}

// Toque corto = suma state.waterMlPorToque. Pulsación larga = abre el modal.
// Mientras el modal está abierto, el botón ignora clicks: así el click de la suelta
// tras una pulsación larga (o tras el menú contextual de Android) nunca suma agua,
// dure lo que dure la pulsación. Sin temporizadores de bandera.
var WATER_LONG_PRESS_MS = 500;
var waterPressTimer = null;
var waterPulseTimer = null;
var waterOverlayPressed = false;

function cancelWaterPress() {
  clearTimeout(waterPressTimer);
  waterPressTimer = null;
}

function quickAddWater() {
  if (getWaterRemaining() === 0) {
    // Botella vacía: abrir el modal con "Rellenar botella" destacado.
    vibrate([30, 60, 30]);
    openWaterModal();
    showWaterMsg("La botella está vacía. Rellénala para seguir sumando.");
    return;
  }
  var requested = state.waterMlPorToque;
  var applied = registrarAgua(requested);
  vibrate(30);
  if (applied < requested) {
    // Solo quedaba una parte: avisar y ofrecer el relleno.
    openWaterModal();
    showWaterMsg("Se sumaron " + applied + " ml: la botella quedó vacía.");
    return;
  }
  el.btnWater.classList.remove("water-pulse");
  void el.btnWater.offsetWidth;
  el.btnWater.classList.add("water-pulse");
  clearTimeout(waterPulseTimer);
  waterPulseTimer = setTimeout(function () { el.btnWater.classList.remove("water-pulse"); }, 450);
}

el.btnWater.addEventListener("pointerdown", function (e) {
  if (e.button !== undefined && e.button !== 0) return;
  cancelWaterPress();
  waterPressTimer = setTimeout(function () {
    waterPressTimer = null;
    vibrate(40);
    openWaterModal();
  }, WATER_LONG_PRESS_MS);
});
el.btnWater.addEventListener("pointerup", cancelWaterPress);
el.btnWater.addEventListener("pointerleave", cancelWaterPress);
el.btnWater.addEventListener("pointercancel", cancelWaterPress);
// Clic derecho / menú contextual (también la pulsación larga en algunos móviles): abre el modal.
el.btnWater.addEventListener("contextmenu", function (e) {
  e.preventDefault();
  cancelWaterPress();
  if (!el.waterModal.classList.contains("open")) openWaterModal();
});
el.btnWater.addEventListener("click", function (e) {
  e.stopPropagation();
  cancelWaterPress();
  // Click de la suelta tras la pulsación larga: el modal ya está abierto.
  if (el.waterModal.classList.contains("open")) return;
  quickAddWater();
});
// Teclado: Enter/Espacio = toque (suma); Shift+Enter abre el modal.
el.btnWater.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && e.shiftKey) {
    e.preventDefault();
    openWaterModal();
  }
});
Array.prototype.forEach.call(el.waterModal.querySelectorAll(".water-quick"), function (btn) {
  btn.addEventListener("click", function () {
    var ml = parseMl(btn.getAttribute("data-ml"));
    if (ml === null) return;
    if (getWaterRemaining() === 0) {
      showWaterMsg("La botella está vacía. Rellénala para seguir sumando.");
      return;
    }
    var applied = registrarAgua(ml);
    vibrate(30);
    if (applied < ml) {
      showWaterMsg("Se sumaron " + applied + " ml: la botella quedó vacía.");
      return;
    }
    closeWaterModal();
  });
});
el.btnWaterRefill.addEventListener("click", function () {
  if (rellenarBotella()) {
    vibrate([40, 40, 40]);
    showWaterMsg("");
  }
});
el.btnWaterAdd.addEventListener("click", function () { applyCustomWater(1); });
el.btnWaterSub.addEventListener("click", function () { applyCustomWater(-1); });
el.inpWaterCustom.addEventListener("keydown", function (e) {
  if (e.key === "Enter") { e.preventDefault(); applyCustomWater(1); }
});
function saveWaterTotalFromInput() {
  var total = parseMl(el.inpWaterTotal.value);
  var tap = parseMl(el.inpWaterTap.value);
  if (total === null || total < WATER_MIN_TOTAL_ML || total > WATER_MAX_TOTAL_ML) {
    showWaterMsg("La capacidad debe estar entre " + WATER_MIN_TOTAL_ML + " y " + WATER_MAX_TOTAL_ML + " ml.");
    return;
  }
  if (tap === null || tap < WATER_MIN_TAP_ML || tap > WATER_MAX_TAP_ML) {
    showWaterMsg("La cantidad por toque debe estar entre " + WATER_MIN_TAP_ML + " y " + WATER_MAX_TAP_ML + " ml.");
    return;
  }
  state.waterMlPorToque = tap;
  setWaterTotal(total);
  el.inpWaterTotal.value = String(state.waterMlTotal);
  el.inpWaterTap.value = String(state.waterMlPorToque);
  el.inpWaterTotal.blur();
  el.inpWaterTap.blur();
  showWaterMsg("");
  vibrate(20);
}
el.btnWaterSaveTotal.addEventListener("click", saveWaterTotalFromInput);
el.inpWaterTotal.addEventListener("keydown", function (e) {
  if (e.key === "Enter") { e.preventDefault(); saveWaterTotalFromInput(); }
});
el.inpWaterTap.addEventListener("keydown", function (e) {
  if (e.key === "Enter") { e.preventDefault(); saveWaterTotalFromInput(); }
});
el.btnCloseWaterModal.addEventListener("click", closeWaterModal);
// Cerrar por el fondo solo si la pulsación empezó en el fondo: en iOS, la suelta de la
// pulsación larga que abrió el modal llega como click sobre el overlay recién mostrado.
el.waterModal.addEventListener("pointerdown", function (e) {
  waterOverlayPressed = e.target === el.waterModal;
});
el.waterModal.addEventListener("click", function (e) {
  if (e.target === el.waterModal && waterOverlayPressed) closeWaterModal();
  waterOverlayPressed = false;
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && el.waterModal.classList.contains("open")) closeWaterModal();
});
el.inpWeight.addEventListener("change", applyWeightInput);
el.inpWeight.addEventListener("keydown", function (e) {
  // Solo blur: dispara "change" una vez. Llamar también a applyWeightInput aquí hacía
  // que el segundo "change" borrara el mensaje de error recién mostrado.
  if (e.key === "Enter") { e.preventDefault(); el.inpWeight.blur(); }
});
el.teleKcalBtn.addEventListener("click", function () {
  openDrawer();
  setTimeout(function () {
    try { el.inpWeight.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
    // Solo se enfoca si falta el peso: con peso, abrir el teclado en plena sesión molesta.
    if (state.weightKg === null) {
      try { el.inpWeight.focus({ preventScroll: true }); } catch (e) {}
    }
    try { updateDrawerScrollHint(); } catch (e) {}
  }, 280);
});
el.btnShowWelcome.addEventListener("click", function () {
  replaceOverlayHistory(closeDrawer, openWelcomeModal);
});

el.btnExportCsv.addEventListener("click", function () {
  var lines = ["idx,evento,fase,ronda,segundos_transcurridos,timestamp,latitud,longitud,precision_m,tramo_m,acumulado_m"];
  state.waypoints.forEach(function (w) {
    lines.push([
      w.idx,
      w.event,
      '"' + w.phase + '"',
      w.round,
      w.elapsedSec,
      w.timestamp,
      w.lat !== null ? w.lat : "",
      w.lng !== null ? w.lng : "",
      w.accuracyM !== null ? w.accuracyM : "",
      w.splitDistM,
      w.cumDistM
    ].join(","));
  });
  var dStr = new Date().toISOString().slice(0, 10);
  triggerDownload("pasoactivo_" + dStr + ".csv", lines.join("\n"), "text/csv;charset=utf-8;");
});

// Ambos botones preguntan primero qué período enviar (todo, hoy, 7 o 30 días, o un rango).
el.btnShareAll.addEventListener("click", function () {
  if (!getSessionsForExport().length) { flashButtonLabel(el.shareAllLabel, "Sin sesiones", "Compartir IA"); return; }
  openExportRange("share");
});

// Descarga directa: en Android, compartir no ofrece "Guardar en Descargas" y enviar a
// Gemini abre siempre un chat nuevo. Con el archivo se puede adjuntar en un hilo existente.
el.btnDownloadHistory.addEventListener("click", function () {
  if (!getSessionsForExport().length) { flashButtonLabel(el.downloadHistoryLabel, "Sin sesiones", "Historial JSON"); return; }
  openExportRange("download");
});

el.exportRangeOptions.addEventListener("change", updateExportRangeSummary);
el.inpRangeFrom.addEventListener("change", updateExportRangeSummary);
el.inpRangeTo.addEventListener("change", updateExportRangeSummary);
el.btnExportRangeGo.addEventListener("click", runExportRange);
el.btnExportRangeCancel.addEventListener("click", closeExportRange);
el.btnCloseExportRange.addEventListener("click", closeExportRange);
el.exportRangeModal.addEventListener("pointerdown", function (e) {
  exportRangeOverlayPressed = e.target === el.exportRangeModal;
});
el.exportRangeModal.addEventListener("click", function (e) {
  if (e.target === el.exportRangeModal && exportRangeOverlayPressed) closeExportRange();
  exportRangeOverlayPressed = false;
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && el.exportRangeModal.classList.contains("open")) {
    e.stopPropagation();
    closeExportRange();
  }
});

el.btnEditWaterSub.addEventListener("click", function () { stepHistEditWater(-100); });
el.btnEditWaterAdd.addEventListener("click", function () { stepHistEditWater(100); });
el.btnEditRefill.addEventListener("click", function () {
  histEditRefillCount += 1;
  updateHistEditRefills();
});
el.btnHistEditSave.addEventListener("click", saveHistEdit);
el.btnHistEditCancel.addEventListener("click", closeHistEdit);
el.btnCloseHistEdit.addEventListener("click", closeHistEdit);
[el.inpEditWater, el.inpEditDist].forEach(function (inp) {
  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      saveHistEdit();
    }
  });
});
// Con el teclado en pantalla, el campo de notas puede quedar tapado.
el.inpEditNotes.addEventListener("focus", function () {
  setTimeout(function () {
    try { el.inpEditNotes.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
  }, 300);
});
el.histEditModal.addEventListener("pointerdown", function (e) {
  histEditOverlayPressed = e.target === el.histEditModal;
});
el.histEditModal.addEventListener("click", function (e) {
  if (e.target === el.histEditModal && histEditOverlayPressed) closeHistEdit();
  histEditOverlayPressed = false;
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && el.histEditModal.classList.contains("open")) {
    e.stopPropagation();
    closeHistEdit();
  }
});

el.btnExportJson.addEventListener("click", function () {
  var dStr = new Date().toISOString().slice(0, 10);
  // Incluye el peso (weightKg): el usuario lo pidió para que la IA analice las calorías.
  var exportData = JSON.parse(JSON.stringify(state));
  exportData.kcalEstimadas = getCurrentKcal();
  if (state.status === "running" || state.status === "paused") {
    exportData.analisis = buildSessionAnalysis(computeSessionEffort(), state.weightKg);
  } else if (state.status === "finished") {
    var lastSaved = getHistory()[0];
    exportData.analisis = lastSaved && lastSaved.analisis ? lastSaved.analisis : null;
  }
  exportData.descripcion = AI_EXPORT_DESCRIPTION;
  triggerDownload("pasoactivo_" + dStr + ".json", JSON.stringify(exportData, null, 2), "application/json");
});

el.btnExportGpx.addEventListener("click", function () {
  var dStr = new Date().toISOString().slice(0, 10);
  triggerDownload("pasoactivo_" + dStr + ".gpx", buildGpx(state.waypoints, "PasoActivo"), "application/gpx+xml;charset=utf-8;");
});

el.btnCopySummary.addEventListener("click", function () {
  var txt =
    "PasoActivo (" +
    (PRESETS[state.preset] ? PRESETS[state.preset].name : "Sesión") +
    ") - Tiempo: " +
    formatTime(getElapsedSec()) +
    " | Distancia: " +
    (state.distanceMeters / 1000).toFixed(2) +
    " km | Hitos: " +
    state.waypoints.length +
    (getCurrentKcal() !== null ? " | Calorías: ~" + getCurrentKcal() + " kcal" : "");
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(txt).catch(function () {});
    } else {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    el.copyBtnLabel.textContent = "Copiado";
    setTimeout(function () { el.copyBtnLabel.textContent = "Copiar"; }, 1800);
  } catch (e) {}
});

function onWakeSync() {
  if (state.status === "running") {
    requestWakeLock();
    startGeoWatch();
    render();
  }
}

document.addEventListener("visibilitychange", onWakeSync);
window.addEventListener("pageshow", onWakeSync);
window.addEventListener("focus", onWakeSync);

// Botón/gesto Atrás de Android: cierra el modal o drawer superior antes de salir.
// En finishModal llama a closeFinishModal() (y no a dismissFinishModal()) para no
// pasar a la vista de resultado ya sin entrada en el historial.
window.addEventListener("popstate", function () {
  if (ignoringPopstateCount > 0) {
    ignoringPopstateCount -= 1;
    return;
  }
  if (overlayHistoryDepth > 0) overlayHistoryDepth -= 1;
  if (uiLocked) return;
  closingFromPopstate = true;
  try {
    if (el.histEditModal.classList.contains("open")) closeHistEdit();
    else if (el.exportRangeModal.classList.contains("open")) closeExportRange();
    else if (el.finishModal.classList.contains("open")) closeFinishModal();
    else if (el.waterModal.classList.contains("open")) closeWaterModal();
    else if (el.planModal.classList.contains("open")) closePlanModal();
    else if (el.iosInstallModal.classList.contains("open")) closeIosInstallModal();
    else if (el.welcomeModal.classList.contains("open")) closeWelcomeModal();
    else if (el.gpsModal.classList.contains("open")) closeGpsModal();
    else if (el.settingsDrawer.classList.contains("open")) closeDrawer();
  } finally {
    closingFromPopstate = false;
  }
});
