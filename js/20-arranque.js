/* ==========================================================================
   PasoActivo — 20-arranque.js
   Arranque: carga el estado, sincroniza y pinta la app. Al final (también si
   falla) quita la clase `booting`.
   Usa: 01-datos.js, 02-dom.js, 03-dispositivo.js, 06-plan.js, 07-gps.js,
   08-almacen.js, 09-calorias.js, 11-analytics.js, 12-progreso.js,
   13-progreso-ui.js, 14-render.js, 18-modales.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   INITIAL BOOT
   ======================================================================== */
// try/finally: aunque el arranque falle (por ejemplo, un dato guardado corrupto),
// la página vuelve a aceptar toques. Así sigue a mano Ajustes > Forzar
// actualización, la salida documentada (AGENTS.md §6). El error no se oculta:
// sigue su curso y aparece en la consola.
try {
  initViewportMetrics();
  loadState();
  normalizeWater();
  normalizeWeight();
  if (state.analyticsConsent !== true) state.analyticsConsent = false;
  updateWaterUi();
  applyTheme();
  if (el.appVersion) el.appVersion.textContent = "v" + APP_VERSION;
  updateFullscreenUi();
  lockPortrait();
  syncProgressFromHistory();
  renderPresetGrid();
  syncConfigControls();
  loadAnalytics();
  requestPersistentStorage();
  updateConfigLock();
  updateGpsUi();
  buildPlan();
  if (state.status === "running") {
    var sinceStartMs = state.startTimestamp ? Date.now() - state.startTimestamp - (state.totalPausedMs || 0) : 0;
    // Sesión abandonada: más de 6 h por encima de lo planificado. No se
    // autofinaliza con una hora de término falsa; se limpia el cronómetro.
    if (!state.startTimestamp || sinceStartMs > (totalDurationSec + 6 * 3600) * 1000) {
      state.status = "idle";
      state.startTimestamp = null;
      state.pausedAt = null;
      state.totalPausedMs = 0;
      state.finishedElapsedSec = null;
      state.distanceMeters = 0;
      state.waypoints = [];
      state.steps = 0;
      state.stepsByType = {};
      state.stepsSensorOk = false;
      state.lastCoords = null;
      state.finishedVo2Min = null;
      state.finishedKcalMethod = null;
      resetWaterSession();
      saveState();
    }
  }
  if (state.status === "running") {
    startGeoWatch();
    requestWakeLock();
    startBgAudio();
  }
  // "¿Cómo te sentiste?" quedó sin responder (recarga): se vuelve a preguntar si la
  // sesión sigue en el historial y terminó hace menos de 12 h.
  (function () {
    var h = pendingFinishEntry();
    if (h && Date.now() - Number(h.id) < 12 * 3600 * 1000) {
      scheduleFinishModal(1200);
    } else if (state.feelingPendingId !== null) {
      state.feelingPendingId = null;
      saveState();
    }
  })();
  render();
  startLoop();
  try {
    if (localStorage.getItem(WELCOME_KEY) !== "1") {
      openWelcomeModal();
    }
  } catch (e) {}
} finally {
  // index.html empieza con <html class="booting"> (sin toques) para que nada
  // llame a saveState() ni a funciones aún no cargadas. Aquí ya cargó todo.
  try { document.documentElement.classList.remove("booting"); } catch (e) {}
}
