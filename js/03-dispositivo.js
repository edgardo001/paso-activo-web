/* ==========================================================================
   PasoActivo — 03-dispositivo.js
   Tema, pantalla completa, alto real del viewport, bloqueo de pantalla, audio
   de fondo, MediaSession y Wake Lock.
   Usa: 01-datos.js, 02-dom.js. Dentro de funciones también llama a 05-voz.js,
   14-render.js, 18-modales.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   THEME MANAGEMENT
   ======================================================================== */
function applyTheme() {
  if (state.lightTheme) {
    document.body.classList.add("light-theme");
    el.quickThemeIconWrap.innerHTML = SVG_MOON;
    if (el.metaThemeColor) el.metaThemeColor.setAttribute("content", "#f1f5f9");
  } else {
    document.body.classList.remove("light-theme");
    el.quickThemeIconWrap.innerHTML = SVG_SUN;
    if (el.metaThemeColor) el.metaThemeColor.setAttribute("content", "#090d16");
  }
  el.chkLightTheme.checked = !!state.lightTheme;
}

/* ========================================================================
   FULLSCREEN & PORTRAIT LOCK
   ======================================================================== */
function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/* ========================================================================
   ALTURA REAL DEL VIEWPORT (Android: barras del sistema al arrancar)
   ======================================================================== */
var safeAreaProbe = null;
var safeAreaProbeFlip = false;

function syncViewportMetrics() {
  try {
    var root = document.documentElement;
    // innerHeight (viewport de layout) no cambia al abrir el teclado en Android,
    // a diferencia de visualViewport.height: el layout no salta al escribir.
    var h = window.innerHeight || root.clientHeight;
    if (h > 0) root.style.setProperty("--app-h", h + "px");
    if (!safeAreaProbe && document.body) {
      safeAreaProbe = document.createElement("div");
      safeAreaProbe.className = "safe-area-probe";
      safeAreaProbe.setAttribute("aria-hidden", "true");
      document.body.appendChild(safeAreaProbe);
    }
    if (safeAreaProbe) {
      // Alternar la expresión obliga a reevaluar env() en lugar de reutilizar un valor viejo.
      safeAreaProbeFlip = !safeAreaProbeFlip;
      safeAreaProbe.style.paddingBottom = safeAreaProbeFlip
        ? "env(safe-area-inset-bottom, 0px)"
        : "calc(env(safe-area-inset-bottom, 0px) + 0px)";
      var sb = parseFloat(window.getComputedStyle(safeAreaProbe).paddingBottom) || 0;
      root.style.setProperty("--safe-bottom", Math.max(0, Math.round(sb)) + "px");
    }
  } catch (e) {}
}

function initViewportMetrics() {
  syncViewportMetrics();
  // Las barras del sistema pueden asentarse después del primer render sin emitir
  // "resize": se vuelve a medir unas veces durante los primeros segundos.
  [150, 600, 1500, 3000].forEach(function (ms) { setTimeout(syncViewportMetrics, ms); });
  try {
    window.addEventListener("resize", syncViewportMetrics);
    window.addEventListener("orientationchange", function () { setTimeout(syncViewportMetrics, 250); });
    window.addEventListener("pageshow", syncViewportMetrics);
    window.addEventListener("load", syncViewportMetrics);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) setTimeout(syncViewportMetrics, 100);
    });
    document.addEventListener("fullscreenchange", function () { setTimeout(syncViewportMetrics, 100); });
    document.addEventListener("webkitfullscreenchange", function () { setTimeout(syncViewportMetrics, 100); });
    if (window.visualViewport) window.visualViewport.addEventListener("resize", syncViewportMetrics);
    // Primer toque: para entonces las barras ya están asentadas.
    var onFirstPointer = function () {
      document.removeEventListener("pointerdown", onFirstPointer, true);
      syncViewportMetrics();
    };
    document.addEventListener("pointerdown", onFirstPointer, true);
  } catch (e) {}
}

function lockPortrait() {
  try {
    if (screen.orientation && typeof screen.orientation.lock === "function") {
      var p = screen.orientation.lock("portrait");
      if (p && typeof p.catch === "function") p.catch(function () {});
    }
  } catch (e) {}
}

function updateFullscreenUi() {
  var active = isFullscreen();
  if (el.btnFullscreen) {
    el.btnFullscreen.setAttribute("aria-pressed", active ? "true" : "false");
    el.btnFullscreen.title = active ? "Salir de pantalla completa" : "Pantalla completa";
    el.btnFullscreen.setAttribute("aria-label", active ? "Salir de pantalla completa" : "Pantalla completa");
  }
  if (el.fsIconWrap) {
    el.fsIconWrap.innerHTML = active ? SVG_COMPRESS : SVG_EXPAND;
  }
  if (active) lockPortrait();
}

function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (!exit) return;
      var pExit = exit.call(document);
      if (pExit && typeof pExit.catch === "function") pExit.catch(function () {});
    } else {
      var root = document.documentElement;
      var request = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!request) return;
      var pReq = request.call(root);
      if (pReq && typeof pReq.catch === "function") pReq.catch(function () {});
    }
  } catch (e) {}
}

/* ========================================================================
   BLOQUEO DE PANTALLA
   ======================================================================== */
var LOCK_HOLD_MS = 1500;
var uiLocked = false;
var lockTimer = null;

function setLocked(on) {
  uiLocked = !!on;
  if (!el.lockScreen) return;
  if (uiLocked) {
    closeDrawer();
    closeGpsModal();
    stopUnlockPress();
    el.lockScreen.classList.add("is-visible");
    render();
    try {
      el.btnUnlock.focus({ preventScroll: true });
    } catch (e) {
      try { el.btnUnlock.focus(); } catch (e2) {}
    }
  } else {
    el.lockScreen.classList.remove("is-visible");
    el.lockFill.style.transition = "none";
    el.lockFill.style.width = "0%";
    try {
      el.btnStageLock.focus({ preventScroll: true });
    } catch (e) {
      try { el.btnStageLock.focus(); } catch (e2) {}
    }
  }
}

function stopUnlockPress() {
  if (lockTimer) {
    clearTimeout(lockTimer);
    lockTimer = null;
  }
  if (el.btnUnlock) el.btnUnlock.classList.remove("is-pressing");
  if (el.lockFill) {
    el.lockFill.style.transition = "none";
    el.lockFill.style.width = "0%";
  }
}

function startUnlockPress(evt) {
  if (!uiLocked || lockTimer || !el.lockFill) return;
  if (evt && evt.type === "pointerdown" && evt.button !== undefined && evt.button !== 0) return;
  el.btnUnlock.classList.add("is-pressing");
  el.lockFill.style.transition = "none";
  el.lockFill.style.width = "0%";
  void el.lockFill.offsetWidth;
  el.lockFill.style.transition = "width " + LOCK_HOLD_MS + "ms linear";
  el.lockFill.style.width = "100%";
  lockTimer = setTimeout(function () {
    lockTimer = null;
    setLocked(false);
    vibrate([80]);
    playTone([660, 880], 0.12);
    speak("Pantalla desbloqueada");
  }, LOCK_HOLD_MS);
}

/* ========================================================================
   BACKGROUND AUDIO, MEDIASESSION & WAKELOCK
   ======================================================================== */
var SILENT_WAV_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

function initBgAudio() {
  try {
    if (!bgAudioEl) {
      bgAudioEl = new Audio(SILENT_WAV_URI);
      bgAudioEl.loop = true;
      bgAudioEl.volume = 0.01;
    }
  } catch (e) {}
}

function startBgAudio() {
  if (!state.keepBg) return;
  try {
    initBgAudio();
    if (bgAudioEl) {
      var p = bgAudioEl.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    }
    updateMediaSession("Entrenamiento activo", "PasoActivo");
  } catch (e) {}
}

function stopBgAudio() {
  try {
    if (bgAudioEl) {
      bgAudioEl.pause();
    }
  } catch (e) {}
}

function updateMediaSession(title, artist) {
  try {
    if ("mediaSession" in navigator && typeof MediaMetadata === "function") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title,
        artist: artist || "PasoActivo",
        album: "Intervalos & GPS"
      });
      navigator.mediaSession.setActionHandler("play", function () {
        if (state.status !== "running") toggleStartPause();
      });
      navigator.mediaSession.setActionHandler("pause", function () {
        if (state.status === "running") toggleStartPause();
      });
    }
  } catch (e) {}
}

function requestWakeLock() {
  try {
    if ("wakeLock" in navigator && !wakeLockObj) {
      navigator.wakeLock.request("screen").then(function (lock) {
        wakeLockObj = lock;
        lock.addEventListener("release", function () {
          wakeLockObj = null;
        });
      }).catch(function () {});
    }
  } catch (e) {}
}

function releaseWakeLock() {
  try {
    if (wakeLockObj) {
      wakeLockObj.release();
      wakeLockObj = null;
    }
  } catch (e) {}
}
