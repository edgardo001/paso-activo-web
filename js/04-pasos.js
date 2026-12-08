/* ==========================================================================
   PasoActivo — 04-pasos.js
   Contador de pasos con el acelerómetro (DeviceMotionEvent).
   Usa: 01-datos.js, 02-dom.js. Dentro de funciones también llama a 06-plan.js,
   08-almacen.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   CONTADOR DE PASOS (acelerómetro, DeviceMotionEvent)
   La web no tiene un podómetro del sistema: se detectan los picos del módulo
   de la aceleración. Solo cuenta con la sesión corriendo y la pantalla
   encendida (el navegador no entrega datos con la pantalla apagada), por eso
   conviene usar "Bloquear pantalla" de la app. Es una estimación.
   ======================================================================== */
var STEP_THRESHOLD = 1.1;      // m/s² sobre la media lenta para contar un pico
var STEP_MIN_INTERVAL_MS = 280; // máx. ~214 pasos/min: descarta rebotes del mismo paso
var STEP_CADENCE_WINDOW_MS = 30000;
var stepDet = { listening: false, sinceTs: 0, lpf: null, avg: null, above: false, lastStepTs: 0, recent: [], gotEvent: false, pending: false, denied: false, asked: false };

function countStep(now) {
  state.steps = (state.steps || 0) + 1;
  if (!state.stepsByType || typeof state.stepsByType !== "object") state.stepsByType = {};
  var type = "run";
  try { type = getSegmentAt(getElapsedSec()).seg.type; } catch (e) {}
  state.stepsByType[type] = (state.stepsByType[type] || 0) + 1;
  stepDet.recent.push(now);
  while (stepDet.recent.length && now - stepDet.recent[0] > STEP_CADENCE_WINDOW_MS) stepDet.recent.shift();
  if (state.steps % 25 === 0) saveState();
}

function onDeviceMotion(e) {
  try {
    var a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || typeof a.x !== "number" || typeof a.y !== "number" || typeof a.z !== "number") return;
    stepDet.gotEvent = true;
    if (state.status !== "running" || document.hidden) {
      // Al volver, el filtro parte de cero: con la media desfasada contaría un paso falso.
      stepDet.lpf = null;
      stepDet.avg = null;
      stepDet.above = false;
      return;
    }
    if (!state.stepsSensorOk) state.stepsSensorOk = true;
    var mag = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    // Paso bajo para suavizar y media lenta para quitar la gravedad y la postura del teléfono.
    stepDet.lpf = stepDet.lpf === null ? mag : stepDet.lpf + 0.25 * (mag - stepDet.lpf);
    stepDet.avg = stepDet.avg === null ? stepDet.lpf : stepDet.avg + 0.02 * (stepDet.lpf - stepDet.avg);
    var d = stepDet.lpf - stepDet.avg;
    var now = Date.now();
    if (!stepDet.above && d > STEP_THRESHOLD) {
      stepDet.above = true;
      if (now - stepDet.lastStepTs >= STEP_MIN_INTERVAL_MS) {
        stepDet.lastStepTs = now;
        countStep(now);
      }
    } else if (stepDet.above && d < STEP_THRESHOLD * 0.3) {
      stepDet.above = false;
    }
  } catch (err) {}
}

function startStepCounter() {
  if (stepDet.listening) return;
  try {
    if (!("DeviceMotionEvent" in window)) return;
    window.addEventListener("devicemotion", onDeviceMotion);
    stepDet.listening = true;
    stepDet.sinceTs = Date.now();
    stepDet.lpf = null;
    stepDet.avg = null;
    stepDet.above = false;
    stepDet.recent = [];
  } catch (e) {}
}

function stopStepCounter() {
  if (!stepDet.listening) return;
  try { window.removeEventListener("devicemotion", onDeviceMotion); } catch (e) {}
  stepDet.listening = false;
  stepDet.recent = [];
}

// iOS pide permiso para el acelerómetro y solo dentro de un toque (Iniciar/Reanudar).
function requestMotionPermission() {
  try {
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      stepDet.pending = true;
      stepDet.asked = true;
      DeviceMotionEvent.requestPermission().then(function (res) {
        stepDet.pending = false;
        stepDet.denied = res !== "granted";
        stepDet.sinceTs = Date.now();
        if (res === "granted") startStepCounter();
      }).catch(function () {
        stepDet.pending = false;
      });
    }
  } catch (e) {}
}

// Pasos por minuto de los últimos 30 s (null si aún no hay datos).
function currentCadence() {
  var now = Date.now();
  var n = 0;
  for (var i = 0; i < stepDet.recent.length; i++) if (now - stepDet.recent[i] <= STEP_CADENCE_WINDOW_MS) n += 1;
  if (n < 4 || now - stepDet.sinceTs < 10000) return null;
  var windowMs = Math.min(STEP_CADENCE_WINDOW_MS, now - stepDet.sinceTs);
  return Math.round(n * 60000 / windowMs);
}

function formatSteps(n) {
  return String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Escucha el acelerómetro solo con la sesión corriendo (ahorra batería) y pinta el contador.
function updateStepsUi() {
  if (state.status === "running") startStepCounter(); else stopStepCounter();
  var text;
  var noSensor = state.status === "running" && stepDet.listening && !stepDet.gotEvent && !stepDet.pending &&
    Date.now() - stepDet.sinceTs > 4000;
  // iOS sin permiso (p. ej. sesión restaurada tras recargar, sin toque): hay que pedirlo con un toque.
  var iosNeedsTap = false;
  try { iosNeedsTap = typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function"; } catch (e) {}
  if (!("DeviceMotionEvent" in window) || noSensor) {
    var why = stepDet.denied ? "sin permiso de movimiento"
      : (iosNeedsTap && !stepDet.asked ? "pausa y reanuda para activarlos" : "sin sensor de movimiento");
    text = "Pasos: " + (state.steps > 0 ? formatSteps(state.steps) + " · " : "") + why;
  } else {
    var cad = state.status === "running" ? currentCadence() : null;
    text = "Pasos: " + formatSteps(state.steps) + (cad ? " · " + cad + " por min" : "");
  }
  if (el.stageSteps.textContent !== text) el.stageSteps.textContent = text;
}
