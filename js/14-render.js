/* ==========================================================================
   PasoActivo — 14-render.js
   Render (cada 250 ms), anillos del reloj, autocierre y controles de la
   sesión.
   Usa: 01-datos.js, 02-dom.js, 03-dispositivo.js, 04-pasos.js, 05-voz.js,
   06-plan.js, 07-gps.js, 08-almacen.js, 09-calorias.js, 10-analisis.js,
   11-analytics.js, 12-progreso.js, 13-progreso-ui.js. Dentro de funciones
   también llama a 15-edicion.js, 18-modales.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   RENDERING & CONTROLS
   ======================================================================== */
function syncConfigControls() {
  var btns = el.presetGrid.querySelectorAll(".preset-btn");
  btns.forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-preset") === state.preset);
  });
  el.inpRun.value = state.runMin;
  el.inpWalk.value = state.walkMin;
  el.inpRounds.value = state.rounds;
  el.inpWeight.value = state.weightKg === null ? "" : String(state.weightKg).replace(".", ",");
  el.chkLightTheme.checked = !!state.lightTheme;
  el.chkSkipWarmup.checked = !!state.skipWarmup;
  el.chkRoundTrip.checked = !!state.roundTrip;
  el.chkOledLock.checked = !!state.oledLock;
  el.chkKeepBg.checked = !!state.keepBg;
  el.chkAnalytics.checked = state.analyticsConsent === true;
  el.chkSound.checked = !!state.sound;
  el.chkHaptics.checked = !!state.haptics;
  el.chkVoiceTips.checked = state.voiceTips !== false;
  if (!vibrateSupported()) {
    el.chkHaptics.checked = false;
    el.chkHaptics.disabled = true;
    el.hapticsRow.classList.add("toggle-disabled");
    el.hapticsSub.textContent = "No disponible en este navegador";
    el.btnTestHaptics.disabled = true;
    el.btnTestHaptics.classList.add("toggle-disabled");
  }
}

el.chkOledLock.addEventListener("change", function () {
  state.oledLock = el.chkOledLock.checked;
  saveState();
  if (el.lockScreen) {
    el.lockScreen.classList.toggle("oled-lock", state.oledLock);
  }
});

function sessionConfigLocked() {
  return state.status === "running" || state.status === "paused";
}

function updateConfigLock() {
  var locked = sessionConfigLocked();
  var btns = el.presetGrid.querySelectorAll(".preset-btn");
  btns.forEach(function (b) {
    b.disabled = locked;
  });
  el.inpRun.disabled = locked;
  el.inpWalk.disabled = locked;
  el.inpRounds.disabled = locked;
  el.chkSkipWarmup.disabled = locked;
  el.configLockNote.classList.toggle("is-visible", locked);
}

// Con 0 % se oculta el trazo: con extremos redondeados quedaría un punto visible.
// La app está viva: se guarda cada 15 s para que sobreviva a un cierre forzado.
var ALIVE_GAP_MS = 90 * 1000; // con la pantalla apagada, Chrome puede espaciar los timers hasta 1 min
var aliveSavedAt = 0;
function markAlive() {
  var now = Date.now();
  state.lastAliveTs = now;
  if (now - aliveSavedAt > 15000) {
    aliveSavedAt = now;
    saveState();
  }
}

// Segundos de trote del plan que transcurrieron sin la app activa (cerrada o congelada).
function unobservedRunSec() {
  var alive = Number(state.lastAliveTs);
  if (!state.startTimestamp || !isFinite(alive) || alive <= 0) return 0;
  if (Date.now() - alive <= ALIVE_GAP_MS) return 0;
  // lastAliveTs es posterior a la última pausa (en pausa no se actualiza), así que
  // restar todo totalPausedMs da el segundo del plan en que la app dejó de verse.
  var fromSec = (alive - state.startTimestamp - (state.totalPausedMs || 0)) / 1000;
  var total = 0;
  segments.forEach(function (s) {
    if (s.type !== "run") return;
    total += Math.max(0, s.endSec - Math.max(s.startSec, fromSec));
  });
  return total;
}

function setRing(circle, leftPct) {
  var off = (100 - leftPct).toFixed(2);
  if (circle.getAttribute("data-off") === off) return;
  circle.setAttribute("data-off", off);
  circle.style.strokeDashoffset = off;
  circle.style.visibility = leftPct <= 0.05 ? "hidden" : "visible";
}

function render() {
  buildPlan();
  var elapsed = getElapsedSec();

  if (state.status === "running" && elapsed >= totalDurationSec) {
    elapsed = totalDurationSec;
    state.finishedElapsedSec = totalDurationSec;
    state.status = "finished";
    stopBgAudio();
    releaseWakeLock();
    stopGeoWatch();
    state.distanceMeters = Math.max(state.distanceMeters, computeWaypointDistanceM(state.waypoints));
    recordWaypoint("FIN_SESION", segments[segments.length - 1], elapsed);
    // Fin teórico del plan: si el cierre llega mucho después (app reabierta),
    // nadie confirmó haber entrenado y la sesión no cuenta hasta que se confirme.
    var theoreticalEnd = (state.startTimestamp || 0) + (state.totalPausedMs || 0) + totalDurationSec * 1000;
    var lateMs = state.startTimestamp ? Date.now() - theoreticalEnd : 0;
    // Además: si la app estuvo cerrada o congelada durante más del 10 % del trote,
    // nadie vio ese trote en vivo (por ejemplo, dejó de correr y volvió al rato).
    var unobservedRun = unobservedRunSec();
    var planRun = plannedRunSec();
    var late = lateMs > LATE_CLOSE_MS || (planRun > 0 && unobservedRun > planRun * (1 - PROGRESS_MIN_RUN_RATIO));
    var savedId = saveSessionToHistory(late ? { late: true, lateMin: Math.max(0, Math.round(lateMs / 60000)) } : null);
    onSessionSaved(savedId);
    showSessionToast();
    playSuccess();
    triggerConfetti();
    vibrate([200, 100, 200, 100, 420]);
    speak("Entrenamiento completado. Excelente trabajo.");
    updateConfigLock();
    saveState();
  }

  if (state.status === "running") markAlive();

  var info = getSegmentAt(elapsed);
  var seg = info.seg;
  var nextSeg = segments[info.index + 1] || null;
  var segRemaining = Math.max(0, seg.endSec - elapsed);

  if (state.status === "running") {
    var phaseChanged = state.lastSegmentIndex !== info.index;
    var halfSec = Math.floor(totalDurationSec / 2);
    var turnNow = state.roundTrip && !state.turnAnnounced && elapsed >= halfSec && elapsed < totalDurationSec;
    var phaseTone = null;
    var phaseVib = null;
    if (phaseChanged) {
      var prevSegIdx = state.lastSegmentIndex;
      // Si el navegador suspendió la pestaña, pueden haberse cruzado varias
      // fases. Registrar las intermedias evita perder hitos y distancia.
      if (prevSegIdx >= 0 && info.index - prevSegIdx > 1) {
        for (var crossed = prevSegIdx + 1; crossed < info.index; crossed++) {
          recordWaypoint("CAMBIO_FASE", segments[crossed], segments[crossed].startSec);
        }
      }
      state.lastSegmentIndex = info.index;
      recordWaypoint("CAMBIO_FASE", seg, elapsed);
      phaseTone = seg.type === "run" ? [660, 880, 1046.5] : (seg.type === "cooldown" ? [587.33, 440, 349.23] : [520, 440]);
      phaseVib = seg.type === "run" ? [220, 90, 220] : (seg.type === "walk" ? [350] : [180, 80, 180]);
      if (el.planModal.classList.contains("open")) renderPlanGuide();
      updateMediaSession(seg.label + (isRoundPhase(seg) ? " (" + seg.round + "/" + seg.totalRounds + ")" : ""), "PasoActivo");
    }
    if (turnNow) {
      state.turnAnnounced = true;
      recordWaypoint("PUNTO_RETORNO", seg, elapsed);
    }
    // Si coinciden, una sola locución: dos speak() seguidos se anulan y se perdía
    // la indicación de la fase (p. ej. no se oía que había que volver a trotar).
    if (phaseChanged && turnNow) {
      playTone(TURN_TONE.concat([0], phaseTone), 0.14);
      vibrate(TURN_VIB.concat([200], phaseVib));
      speak(TURN_ANNOUNCEMENT + " " + phaseAnnouncement(seg));
    } else if (phaseChanged) {
      playTone(phaseTone, 0.14);
      vibrate(phaseVib);
      speak(phaseAnnouncement(seg));
    } else if (turnNow) {
      playTone(TURN_TONE, 0.14);
      vibrate(TURN_VIB);
      // queue: no corta la indicación de fase recién dada (ver speak).
      speak(TURN_ANNOUNCEMENT, { queue: true });
    }

    if (elapsed !== state.lastAnnouncedSec && segRemaining <= 3 && segRemaining > 0) {
      state.lastAnnouncedSec = elapsed;
      playTone([740], 0.09);
      vibrate([70]);
    } else if (elapsed !== state.lastAnnouncedSec && segRemaining === 10) {
      state.lastAnnouncedSec = elapsed;
      playTone([620, 620], 0.08);
      vibrate([100, 80, 100]);
      // No cortar el anuncio de fase, que en fases cortas aún puede estar sonando.
      if (Date.now() - lastSpeakRequestTs > 7000) speak("Diez segundos");
    }

    maybeSpeakVoiceTip(info, elapsed);
  }

  var activeColor = state.status === "finished" ? "#10b981" : seg.color;
  // En modo claro los acentos originales pierden contraste sobre blanco.
  if (state.lightTheme) {
    var lightMap = { "#d97706": "#b45309", "#f59e0b": "#b45309", "#10b981": "#047857", "#0ea5e9": "#0369a1", "#a855f7": "#7e22ce" };
    activeColor = lightMap[activeColor] || activeColor;
  }
  document.documentElement.style.setProperty("--phase-color", activeColor);

  var pName = PRESETS[state.preset] ? PRESETS[state.preset].name : "A medida";
  el.sessionSummaryLabel.textContent = pName + " • " + formatDurationSummary(totalDurationSec);

  el.teleDist.textContent = (state.distanceMeters / 1000).toFixed(2) + " km";
  var paceSec = state.distanceMeters > 30 && elapsed > 0 ? elapsed / (state.distanceMeters / 1000) : null;
  el.telePace.textContent = paceSec && isFinite(paceSec) ? formatTime(paceSec) : "--:--";
  el.teleNext.textContent = state.status === "finished" ? "Listo" : (nextSeg ? nextSeg.shortName : "Meta final");
  updateKcalUi();
  updateStepsUi();

  if (state.roundTrip) {
    var halfTarget = Math.floor(totalDurationSec / 2);
    if (elapsed < halfTarget) {
      el.teleTurnTitle.textContent = "Gira en";
      el.teleTurnVal.textContent = formatTime(halfTarget - elapsed);
      el.teleTurnVal.classList.remove("turn-active");
    } else {
      el.teleTurnTitle.textContent = "Estado";
      el.teleTurnVal.textContent = "Regresando";
      el.teleTurnVal.classList.add("turn-active");
    }
  } else {
    el.teleTurnTitle.textContent = "Duración";
    el.teleTurnVal.textContent = formatTime(totalDurationSec);
    el.teleTurnVal.classList.remove("turn-active");
  }

  if (state.status === "finished") {
    el.phaseBadge.textContent = "COMPLETADO";
    el.roundIndicator.textContent =
      elapsed < totalDurationSec
        ? "Finalizada en " + formatTime(elapsed)
        : (state.rounds > 1 ? state.rounds + " rondas finalizadas" : "Sesión finalizada");
    el.clockDigits.textContent = "00:00";
    el.phaseTip.textContent = "Sesión terminada. Hidrátate y estira suavemente pantorrillas y cuádriceps.";
  } else {
    el.phaseBadge.textContent = seg.label;
    el.roundIndicator.textContent =
      isRoundPhase(seg) ? "Ronda " + seg.round + " de " + seg.totalRounds
        : (seg.type === "run" ? "Trote continuo" : (seg.type === "warmup" ? "Fase inicial" : "Fase final"));
    el.clockDigits.textContent = formatTime(segRemaining);
    el.phaseTip.textContent = state.status === "idle" ? PRE_SESSION_TIP : getDynamicTip(seg, elapsed);
  }

  // Anillos: la línea muestra lo que falta y se va vaciando (pathLength = 100).
  var totalLeftPct = state.status === "finished" ? 0
    : (totalDurationSec > 0 ? Math.max(0, Math.min(100, (totalDurationSec - elapsed) / totalDurationSec * 100)) : 100);
  var phaseLeftPct = state.status === "finished" ? 0
    : (seg.duration > 0 ? Math.max(0, Math.min(100, segRemaining / seg.duration * 100)) : 100);
  setRing(el.ringTotal, totalLeftPct);
  setRing(el.ringPhase, phaseLeftPct);
  if (state.status === "idle") {
    el.elapsedLabel.textContent = "Sesión total";
    el.remainingLabel.textContent = formatTime(totalDurationSec);
  } else {
    el.elapsedLabel.textContent = "Llevas " + formatTime(elapsed);
    el.remainingLabel.textContent = "Faltan " + formatTime(Math.max(0, totalDurationSec - elapsed));
  }

  var isActive = state.status === "running" || state.status === "paused";
  el.btnPrev.disabled = !isActive;
  el.btnNext.disabled = !isActive;
  el.btnFinish.disabled = !isActive;

  el.btnStartPause.classList.remove("is-running");
  if (state.status === "running") {
    el.btnStartPause.textContent = "PAUSAR";
    el.btnStartPause.classList.add("is-running");
  } else if (state.status === "paused") {
    el.btnStartPause.textContent = "REANUDAR";
  } else if (state.status === "finished") {
    el.btnStartPause.textContent = "NUEVA SESIÓN";
  } else {
    el.btnStartPause.textContent = "INICIAR";
  }

  if (uiLocked) {
    el.lockPhase.textContent = state.status === "finished" ? "Completado" : seg.label;
    el.lockTime.textContent =
      state.status === "finished" ? "00:00" : (state.status === "paused" ? "PAUSA" : formatTime(segRemaining));
    el.lockTip.textContent =
      state.status === "finished"
        ? "Sesión terminada. Hidrátate y estira suavemente pantorrillas y cuádriceps."
        : getDynamicTip(seg, elapsed);
    el.lockMeta.textContent =
      (isRoundPhase(seg) ? "Ronda " + seg.round + "/" + seg.totalRounds + " • " : "") +
      (state.distanceMeters / 1000).toFixed(2) + " km" +
      (state.stepsSensorOk || state.steps > 0 ? " • " + formatSteps(state.steps) + " pasos" : "");
  }
}

function startLoop() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(render, 250);
}

function toggleStartPause() {
  buildPlan();
  getAudioContext();
  if (state.status === "idle" || state.status === "finished") {
    // Tras una sesión terminada, el agua se reinicia (ya quedó en el historial).
    // En "idle" se conserva lo registrado antes de pulsar INICIAR.
    if (state.status === "finished") resetWaterSession();
    cancelPendingFinishModal();
    state.status = "running";
    state.startTimestamp = Date.now();
    state.lastAliveTs = state.startTimestamp;
    state.pausedAt = null;
    state.totalPausedMs = 0;
    state.finishedElapsedSec = null;
    state.turnAnnounced = false;
    state.lastSegmentIndex = 0;
    state.distanceMeters = 0;
    state.waypoints = [];
    state.steps = 0;
    state.stepsByType = {};
    state.stepsSensorOk = false;
    state.finishedVo2Min = null;
    state.finishedKcalMethod = null;
    state.lastCoords = null;
    gpsOutlierStreak = 0;
    lastVoiceTipSegIdx = -1;
    requestMotionPermission();
    startGeoWatch();
    requestWakeLock();
    startBgAudio();
    hideSessionToast();
    var firstSeg = segments[0];
    recordWaypoint("INICIO", firstSeg, 0);
    trackEvent("entrenamiento_iniciado", { nivel: PRESETS[state.preset] ? PRESETS[state.preset].name : "A medida" });
    playTone([523.25, 659.25], 0.14);
    vibrate([150, 70, 150]);
    speak("Iniciando. " + phaseAnnouncement(firstSeg));
  } else if (state.status === "running") {
    state.status = "paused";
    state.pausedAt = Date.now();
    stopBgAudio();
    releaseWakeLock();
    stopGeoWatch();
    var elap = getElapsedSec();
    recordWaypoint("PAUSA", getSegmentAt(elap).seg, elap);
    vibrate([180]);
    speak("Pausado");
  } else if (state.status === "paused") {
    if (state.pausedAt) {
      state.totalPausedMs += Date.now() - state.pausedAt;
    }
    state.pausedAt = null;
    state.status = "running";
    state.lastAliveTs = Date.now();
    // Lo recorrido durante la pausa no es distancia de la sesión: el primer fix
    // tras reanudar arranca de cero en vez de sumar el trayecto de la pausa.
    state.lastCoords = null;
    requestMotionPermission();
    startGeoWatch();
    requestWakeLock();
    startBgAudio();
    var elap2 = getElapsedSec();
    recordWaypoint("REANUDAR", getSegmentAt(elap2).seg, elap2);
    vibrate([120, 60, 120]);
    speak("Reanudando");
  }
  updateConfigLock();
  saveState();
  render();
}

function jumpSegment(delta) {
  if (state.status === "idle" || state.status === "finished") return;
  buildPlan();
  var elapsed = getElapsedSec();
  var curr = getSegmentAt(elapsed);
  var targetIdx = Math.max(0, Math.min(segments.length - 1, curr.index + delta));
  var targetSec = segments[targetIdx].startSec;

  var refNow = state.status === "paused" && state.pausedAt ? state.pausedAt : Date.now();
  state.startTimestamp = refNow - state.totalPausedMs - targetSec * 1000;
  state.lastAliveTs = Date.now();
  state.lastSegmentIndex = targetIdx;
  // fromSec = posición antes del salto: permite no contar como ejercicio el tramo saltado.
  recordWaypoint(delta > 0 ? "SALTAR_SIGUIENTE" : "VOLVER_ANTERIOR", segments[targetIdx], targetSec, { fromSec: elapsed });
  saveState();
  var turnBefore = state.turnAnnounced;
  render();
  // El salto fija lastSegmentIndex, así que render() no anuncia la fase: se dice aquí.
  if (state.status === "running") {
    // Si render() acaba de marcar la media ruta, se une al aviso de fase (un speak cancela al otro).
    var turnMsg = !turnBefore && state.turnAnnounced ? TURN_ANNOUNCEMENT + " " : "";
    speak(turnMsg + phaseAnnouncement(segments[targetIdx]));
  }
  if (el.planModal.classList.contains("open")) renderPlanGuide();
}

function finishWorkout() {
  if (state.status !== "running" && state.status !== "paused") return;
  if (!finishArmed) {
    finishArmed = true;
    el.finishBtnLabel.textContent = "¿Guardar?";
    el.btnFinish.classList.add("finish-arm");
    clearTimeout(finishArmTimer);
    finishArmTimer = setTimeout(function () {
      finishArmed = false;
      el.finishBtnLabel.textContent = "Terminar";
      el.btnFinish.classList.remove("finish-arm");
    }, 3000);
    return;
  }
  finishArmed = false;
  clearTimeout(finishArmTimer);
  el.finishBtnLabel.textContent = "Terminar";
  el.btnFinish.classList.remove("finish-arm");

  buildPlan();
  var elapsed = getElapsedSec();
  state.finishedElapsedSec = elapsed;
  // Terminar estando en pausa: esa última pausa también cuenta como tiempo en pausa.
  if (state.status === "paused" && state.pausedAt) {
    state.totalPausedMs += Date.now() - state.pausedAt;
  }
  state.status = "finished";
  state.pausedAt = null;
  stopBgAudio();
  releaseWakeLock();
  stopGeoWatch();
  state.distanceMeters = Math.max(state.distanceMeters, computeWaypointDistanceM(state.waypoints));
  recordWaypoint("FIN_SESION", getSegmentAt(elapsed).seg, elapsed);
  onSessionSaved(saveSessionToHistory());
  showSessionToast();
  playSuccess();
  triggerConfetti();
  vibrate([200, 100, 200, 100, 420]);
  speak("Entrenamiento finalizado. Excelente trabajo.");
  updateConfigLock();
  saveState();
  render();
}

function resetWorkout() {
  finishArmed = false;
  clearTimeout(finishArmTimer);
  el.finishBtnLabel.textContent = "Terminar";
  el.btnFinish.classList.remove("finish-arm");
  if (!resetArmed && state.status !== "idle") {
    resetArmed = true;
    el.resetBtnLabel.textContent = "¿Descartar?";
    el.btnReset.classList.add("danger-arm");
    clearTimeout(resetArmTimer);
    resetArmTimer = setTimeout(function () {
      resetArmed = false;
      el.resetBtnLabel.textContent = "Reiniciar";
      el.btnReset.classList.remove("danger-arm");
    }, 3000);
    return;
  }
  resetArmed = false;
  clearTimeout(resetArmTimer);
  el.resetBtnLabel.textContent = "Reiniciar";
  el.btnReset.classList.remove("danger-arm");
  cancelPendingFinishModal();

  var wasActiveBeforeReset = state.status !== "idle";
  state.status = "idle";
  state.startTimestamp = null;
  state.pausedAt = null;
  state.totalPausedMs = 0;
  state.finishedElapsedSec = null;
  state.turnAnnounced = false;
  state.lastSegmentIndex = -1;
  state.distanceMeters = 0;
  state.waypoints = [];
  state.steps = 0;
  state.stepsByType = {};
  state.stepsSensorOk = false;
  state.lastCoords = null;
  state.finishedVo2Min = null;
  state.finishedKcalMethod = null;
  // En idle, Reiniciar no pide confirmación: no borrar el agua registrada antes de INICIAR.
  if (wasActiveBeforeReset) resetWaterSession();
  gpsOutlierStreak = 0;
  stopBgAudio();
  releaseWakeLock();
  stopGeoWatch();
  hideSessionToast();
  updateConfigLock();
  saveState();
  render();
}

function updateDrawerScrollHint() {
  var d = el.settingsDrawer;
  var h = el.drawerScrollHint;
  if (!d || !h) return;
  var canScroll = d.scrollHeight - d.scrollTop - d.clientHeight > 8;
  h.classList.toggle("is-visible", canScroll);
}

function openDrawer() {
  var wasOpen = el.settingsDrawer.classList.contains("open");
  el.drawerBackdrop.classList.add("open");
  el.settingsDrawer.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  setTimeout(updateDrawerScrollHint, 60);
}

function closeDrawer() {
  var wasOpen = el.settingsDrawer.classList.contains("open");
  el.drawerBackdrop.classList.remove("open");
  el.settingsDrawer.classList.remove("open");
  if (wasOpen) popOverlayHistory();
}

function renderModalData() {
  el.hitoCount.textContent = state.waypoints.length;
  el.hitoList.innerHTML = "";
  if (state.waypoints.length === 0) {
    el.hitoList.innerHTML = '<div class="hito-meta">Aún no hay hitos registrados en esta sesión.</div>';
  } else {
    state.waypoints.slice().reverse().forEach(function (w) {
      var div = document.createElement("div");
      div.className = "hito-card";
      var mapLink =
        w.lat !== null && w.lng !== null
          ? '<a class="hito-link" href="https://maps.google.com/?q=' + w.lat + "," + w.lng + '" target="_blank" rel="noopener">' + SVG_PIN_SM + '<span>Ver en Google Maps (' + w.lat.toFixed(5) + ", " + w.lng.toFixed(5) + ")</span></a>"
          : '<span class="hito-meta">Sin coordenadas GPS</span>';
      div.innerHTML =
        '<div class="hito-top"><span>#' + w.idx + " • " + w.event + "</span><span>" + formatTime(w.elapsedSec) + "</span></div>" +
        '<div class="hito-meta">' + w.phase + " • Tramo: " + w.splitDistM + " m • Acum: " + w.cumDistM + " m</div>" +
        mapLink;
      el.hitoList.appendChild(div);
    });
  }

  el.historyList.innerHTML = "";
  var hist = getHistory();
  el.histCount.textContent = String(hist.length);
  el.histMax.textContent = String(HISTORY_MAX);
  el.histLimitNote.textContent = hist.length >= HISTORY_WARN_AT
    ? "Cerca del límite: al superar " + HISTORY_MAX + " sesiones se borran las más antiguas. Usa “Historial JSON” para guardarlas."
    : "";
  var canExport = hist.length > 0 || state.status === "running" || state.status === "paused";
  el.btnDownloadHistory.disabled = !canExport;
  el.btnShareAll.disabled = !canExport;
  if (hist.length === 0) {
    el.historyList.innerHTML = '<div class="hito-meta">Sin sesiones anteriores guardadas.</div>';
  } else {
    hist.forEach(function (h) {
      var card = document.createElement("div");
      card.className = "hito-card hist-card";

      var head = document.createElement("button");
      head.type = "button";
      head.className = "hist-head";
      head.setAttribute("data-hist-id", String(h.id));
      head.setAttribute("aria-expanded", "false");

      var top = document.createElement("span");
      top.className = "hito-top";
      var left = document.createElement("span");
      left.textContent = h.preset || "Sesión";
      var right = document.createElement("span");
      right.textContent = ((h.distanceM || 0) / 1000).toFixed(2) + " km";
      top.appendChild(left);
      top.appendChild(right);

      var meta = document.createElement("span");
      meta.className = "hito-meta";
      var timeRange = h.startTime && h.endTime ? " • " + h.startTime + "–" + h.endTime : "";
      meta.textContent =
        (h.date || "") + timeRange + " • Tiempo: " + formatTime(h.durationSec) +
        " • Hitos: " + (h.waypointsCount || 0) + (h.completedFull === false ? " • Parcial" : "") +
        (typeof h.steps === "number" ? " • " + formatSteps(h.steps) + " pasos" : "") +
        (isFeel(h.sensacion) ? " • " + SENSACIONES[h.sensacion] : "") +
        (h.cerradaAlReabrir === true ? " • Sin confirmar" : "") +
        (h.editadoEn ? " • Editada" : "") +
        (h.importadoEn ? " • Importada" : "") +
        (typeof h.kcal === "number" ? " • ~" + h.kcal + " kcal" : "") +
        (typeof h.waterMlConsumidos === "number" ? " • Agua: " + h.waterMlConsumidos + " ml" +
          (h.waterRellenos > 0 ? " (" + h.waterRellenos + (h.waterRellenos === 1 ? " relleno)" : " rellenos)") : "") : "");

      head.appendChild(top);
      head.appendChild(meta);

      var detail = document.createElement("div");
      detail.className = "hist-detail";

      var actions = document.createElement("div");
      actions.className = "hist-actions";
      [["share", "Compartir"], ["csv", "CSV"], ["json", "JSON"], ["gpx", "GPX"], ["copy", "Copiar"], ["delete", "Eliminar"]].forEach(function (a) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn-sec hist-action" + (a[0] === "delete" ? " hist-delete" : "");
        b.setAttribute("data-hist-action", a[0]);
        b.setAttribute("data-hist-id", String(h.id));
        b.textContent = a[1];
        actions.appendChild(b);
      });
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sec hist-action hist-edit";
      editBtn.setAttribute("data-hist-action", "edit");
      editBtn.setAttribute("data-hist-id", String(h.id));
      editBtn.innerHTML = SVG_PENCIL_SM + "<span>Editar sesión</span>";
      actions.appendChild(editBtn);

      var notesEl = null;
      if (typeof h.notas === "string" && h.notas) {
        notesEl = document.createElement("p");
        notesEl.className = "hist-notes";
        notesEl.textContent = "Notas: " + h.notas;
      }

      var wps = document.createElement("div");
      wps.className = "hist-wps";
      if (!h.waypoints || h.waypoints.length === 0) {
        wps.innerHTML = '<div class="hito-meta">Esta sesión no guardó hitos (versión anterior).</div>';
      } else {
        h.waypoints.forEach(function (w) {
          var row = document.createElement("div");
          row.className = "hist-wp";
          var label = document.createElement("span");
          label.textContent = formatTime(w.elapsedSec) + " • " + w.event + " • " + w.phase;
          row.appendChild(label);
          if (typeof w.lat === "number" && typeof w.lng === "number") {
            var link = document.createElement("a");
            link.className = "hito-link";
            link.href = "https://maps.google.com/?q=" + w.lat + "," + w.lng;
            link.target = "_blank";
            link.rel = "noopener";
            link.textContent = "Mapa";
            row.appendChild(link);
          }
          wps.appendChild(row);
        });
      }

      if (notesEl) detail.appendChild(notesEl);
      detail.appendChild(actions);
      detail.appendChild(wps);
      card.appendChild(head);
      card.appendChild(detail);
      el.historyList.appendChild(card);
    });
  }
}

function handleHistoryAction(action, id, btn) {
  var hist = getHistory();
  var index = -1;
  for (var i = 0; i < hist.length; i++) {
    if (String(hist[i].id) === String(id)) {
      index = i;
      break;
    }
  }
  if (index < 0) return;
  var h = hist[index];

  if (action === "delete") {
    if (btn.getAttribute("data-armed") !== "1") {
      btn.setAttribute("data-armed", "1");
      btn.textContent = "¿Eliminar?";
      return;
    }
    removeSessionFromProgress(h.id);
    hist.splice(index, 1);
    setHistory(hist);
    syncProgressFromHistory();
    renderPresetGrid();
    renderModalData();
    return;
  }

  if (action === "edit") {
    openHistEdit(h.id, btn);
    return;
  }

  var dStr = new Date().toISOString().slice(0, 10);
  if (action === "csv") {
    triggerDownload("pasoactivo_" + dStr + ".csv", histCsv(h), "text/csv;charset=utf-8;");
  } else if (action === "json") {
    // Métricas procesadas + traza cruda, con la descripción de campos para agentes de IA
    // y el resumen de las sesiones anteriores para que pueda comparar.
    triggerDownload("pasoactivo_" + dStr + ".json", JSON.stringify(buildAiExport([h], previousSummaries(hist, index)), null, 2), "application/json");
  } else if (action === "share") {
    shareExport("pasoactivo_sesion_" + dStr, buildCoachPrompt(1) + "\n\n---\n" + sessionReportText(h), buildAiExport([h], previousSummaries(hist, index)), function (msg) {
      btn.textContent = msg;
      setTimeout(function () { btn.textContent = "Compartir"; }, 1800);
    });
  } else if (action === "gpx") {
    triggerDownload("pasoactivo_" + dStr + ".gpx", buildGpx(h.waypoints, h.preset), "application/gpx+xml;charset=utf-8;");
  } else if (action === "copy") {
    copyText(histSummary(h), function () {
      var prev = btn.textContent;
      btn.textContent = "Copiado";
      setTimeout(function () { btn.textContent = prev; }, 1500);
    });
  }
}
