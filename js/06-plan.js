/* ==========================================================================
   PasoActivo — 06-plan.js
   Construcción del plan (segmentos), fases, rondas y guía del plan
   (#planModal).
   Usa: 01-datos.js, 02-dom.js, 05-voz.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   INTERVAL PLAN BUILDER (EXACT CUSTOM & WARMUP/COOLDOWN LOGIC)
   ======================================================================== */
function formatMinLabel(minVal) {
  var rounded = Math.round(minVal * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatDurationSummary(totalSec) {
  if (totalSec < 60) return totalSec + " seg";
  var mins = Math.floor(totalSec / 60);
  var remSec = totalSec % 60;
  if (remSec === 0) return mins + " min";
  return mins + "m " + remSec + "s";
}

// Duración para la voz y la guía: "5 minutos", "1 minuto y 30 segundos", "45 segundos".
function durationWords(sec) {
  sec = Math.max(0, Math.round(sec));
  var m = Math.floor(sec / 60);
  var r = sec % 60;
  var mTxt = m === 1 ? "1 minuto" : m + " minutos";
  var rTxt = r === 1 ? "1 segundo" : r + " segundos";
  if (m === 0) return rTxt;
  return r === 0 ? mTxt : mTxt + " y " + rTxt;
}

// Anuncio hablado al empezar una fase: qué hacer y por cuánto tiempo.
// La ronda solo se nombra en trote y caminata (la vuelta a la calma no es otra ronda).
// Solo trote y caminata pertenecen a una ronda. El enfriamiento guarda round = totalRounds
// (lo usan los hitos), pero no es "otra ronda": no se muestra ni se anuncia como tal.
function isRoundPhase(seg) {
  return !!seg && (seg.type === "run" || seg.type === "walk") && seg.round > 0 && seg.totalRounds > 1;
}

var PHASE_SHORT_ANNOUNCE_SEC = 20;

function phaseAnnouncement(seg) {
  var g = PHASE_GUIDE[seg.type];
  var roundTxt = isRoundPhase(seg) ? "Ronda " + seg.round + " de " + seg.totalRounds + ". " : "";
  if (!g) return roundTxt + seg.label.toLowerCase();
  // En fases muy cortas (A medida) la frase completa no alcanza a decirse.
  if (seg.duration < PHASE_SHORT_ANNOUNCE_SEC) return roundTxt + g.name + ", " + durationWords(seg.duration) + ".";
  return roundTxt + g.name + ", " + durationWords(seg.duration) + ": " + g.say + ".";
}

function buildPlan() {
  segments = [];
  var runMinClean = Math.max(0.1, Number(state.runMin) || 1);
  var walkMinClean = Math.max(0.1, Number(state.walkMin) || 1);
  var roundsClean = Math.max(1, Math.round(Number(state.rounds) || 1));
  // Preset continuo: ninguna caminata, con o sin calentamiento (walkMin 0 no basta:
  // walkMinClean lo convertiría en 1 minuto).
  var continuous = isContinuousPreset(state.preset);

  var runSec = Math.max(5, Math.round(runMinClean * 60));
  var walkSec = Math.max(5, Math.round(walkMinClean * 60));

  // En modo "A medida", el primer intervalo es el trote configurado salvo que se desactive skipWarmup explícitamente
  if (!state.skipWarmup && state.preset !== "custom") {
    segments.push({
      type: "warmup",
      label: "CALENTAMIENTO",
      shortName: "Calentar",
      duration: 300,
      round: 0,
      totalRounds: roundsClean,
      color: "#d97706"
    });
  }

  for (var r = 1; r <= roundsClean; r++) {
    segments.push({
      type: "run",
      label: "TROTE SUAVE",
      shortName: "Trote " + formatMinLabel(runMinClean) + "m",
      duration: runSec,
      round: r,
      totalRounds: roundsClean,
      color: "#10b981"
    });

    if (!continuous && (r < roundsClean || (!state.skipWarmup && state.preset !== "custom"))) {
      segments.push({
        type: "walk",
        label: "CAMINATA RÁPIDA",
        shortName: "Caminar " + formatMinLabel(walkMinClean) + "m",
        duration: walkSec,
        round: r,
        totalRounds: roundsClean,
        color: "#0ea5e9"
      });
    }
  }

  if (!state.skipWarmup && state.preset !== "custom") {
    segments.push({
      type: "cooldown",
      label: "VUELTA A LA CALMA",
      shortName: "Enfriar",
      duration: 300,
      round: roundsClean,
      totalRounds: roundsClean,
      color: "#d97706"
    });
  }

  var acc = 0;
  for (var i = 0; i < segments.length; i++) {
    segments[i].startSec = acc;
    acc += segments[i].duration;
    segments[i].endSec = acc;
  }
  totalDurationSec = acc;
}

function formatTime(sec) {
  var s = Math.max(0, Math.floor(sec));
  var m = Math.floor(s / 60);
  var rem = s % 60;
  return (m < 10 ? "0" : "") + m + ":" + (rem < 10 ? "0" : "") + rem;
}

function getElapsedSec() {
  if (state.status === "idle") return 0;
  if (state.status === "finished") {
    return typeof state.finishedElapsedSec === "number" ? state.finishedElapsedSec : totalDurationSec;
  }
  var refNow = state.status === "paused" && state.pausedAt ? state.pausedAt : Date.now();
  var ms = refNow - state.startTimestamp - state.totalPausedMs;
  return Math.max(0, Math.floor(ms / 1000));
}

function getSegmentAt(elapsedSec) {
  for (var i = 0; i < segments.length; i++) {
    if (elapsedSec < segments[i].endSec) {
      return { index: i, seg: segments[i] };
    }
  }
  return { index: segments.length - 1, seg: segments[segments.length - 1] };
}

var lastVoiceTipSegIdx = -1;
function maybeSpeakVoiceTip(info, elapsedSec) {
  if (state.voiceTips === false || !state.sound) return;
  if (lastVoiceTipSegIdx === info.index) return;
  var seg = info.seg;
  var tips = VOICE_TIPS[seg.type];
  if (!tips || tips.length === 0) return;
  var inPhaseSec = elapsedSec - seg.startSec;
  if (inPhaseSec < VOICE_TIP_AT_SEC || inPhaseSec > VOICE_TIP_AT_SEC + VOICE_TIP_WINDOW_SEC) return;
  if (seg.endSec - elapsedSec <= VOICE_TIP_MIN_REMAINING_SEC) return;
  // Si se acaba de pedir otro aviso (p. ej. "Reanudando"), se espera:
  // speak() anularía su temporizador. Se reintenta dentro de la ventana.
  if (Date.now() - lastSpeakRequestTs < 2500) return;
  lastVoiceTipSegIdx = info.index;
  // Rota por ronda para no repetir el mismo consejo en bloques seguidos.
  var idx = (seg.round > 0 ? seg.round - 1 : 0) % tips.length;
  speak(tips[idx]);
}

function getDynamicTip(seg, elapsedSec) {
  var tips = PHASE_TIPS[seg.type] || PHASE_TIPS.warmup;
  var inPhaseSec = Math.max(0, elapsedSec - seg.startSec);
  var idx = Math.floor(inPhaseSec / 25) % tips.length;
  return tips[idx];
}

/* Guía de etapas del plan elegido: calentamiento, rondas y vuelta a la calma,
   con qué hacer en cada una. Resalta la etapa en curso. */
function renderPlanGuide() {
  var list = el.planSteps;
  list.innerHTML = "";
  var preset = PRESETS[state.preset] ? PRESETS[state.preset].name : "A medida";
  el.planModalSummary.textContent = preset + " • " + formatDurationSummary(totalDurationSec) + " en total";
  var cur = (state.status === "running" || state.status === "paused") ? getSegmentAt(getElapsedSec()).seg : null;

  var run = null;
  var walk = null;
  var rounds = 0;
  var lastRoundHasWalk = false;
  segments.forEach(function (sg) {
    if (sg.type === "run") { run = run || sg; rounds = Math.max(rounds, sg.round); }
    if (sg.type === "walk") { walk = walk || sg; if (sg.round === sg.totalRounds) lastRoundHasWalk = true; }
  });

  var addStep = function (type, title, timeText, isCurrent) {
    var g = PHASE_GUIDE[type];
    var li = document.createElement("li");
    li.className = "plan-step is-" + type + (isCurrent ? " is-current" : "");
    var head = document.createElement("div");
    head.className = "plan-step-head";
    var t = document.createElement("span");
    t.textContent = title + (isCurrent ? " (ahora)" : "");
    var d = document.createElement("span");
    d.className = "plan-step-time";
    d.textContent = timeText;
    head.appendChild(t);
    head.appendChild(d);
    var doP = document.createElement("p");
    doP.className = "plan-step-do";
    var say = g.say.charAt(0).toUpperCase() + g.say.slice(1) + ".";
    doP.textContent = say;
    var why = document.createElement("p");
    why.className = "plan-step-why";
    why.textContent = g.why;
    li.appendChild(head);
    li.appendChild(doP);
    li.appendChild(why);
    list.appendChild(li);
  };

  segments.forEach(function (sg) {
    if (sg.type === "warmup") addStep("warmup", PHASE_GUIDE.warmup.name, durationWords(sg.duration), cur === sg);
  });
  if (run) {
    addStep("run", PHASE_GUIDE.run.name, durationWords(run.duration) + (rounds > 1 ? " por ronda" : ""), !!cur && cur.type === "run");
  }
  if (walk) {
    addStep("walk", PHASE_GUIDE.walk.name, durationWords(walk.duration) + " por ronda", !!cur && cur.type === "walk");
  }
  segments.forEach(function (sg) {
    if (sg.type === "cooldown") addStep("cooldown", PHASE_GUIDE.cooldown.name, durationWords(sg.duration), cur === sg);
  });

  var note = rounds > 1
    ? "Trote y caminata se alternan " + rounds + " veces."
    : (rounds === 1 ? "Un solo bloque de trote, sin pausas." : "");
  if (run && !lastRoundHasWalk && rounds > 1) note += " La última ronda termina con el trote.";
  if (!segments.some(function (sg) { return sg.type === "warmup"; })) {
    note += " Este plan no tiene calentamiento ni vuelta a la calma: camina unos minutos antes y después por tu cuenta.";
  }
  el.planModalNote.textContent = note.trim();
}

function openPlanModal() {
  var wasOpen = el.planModal.classList.contains("open");
  renderPlanGuide();
  el.planModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
  try { el.btnClosePlanModal.focus({ preventScroll: true }); } catch (e) {}
}

function closePlanModal() {
  var wasOpen = el.planModal.classList.contains("open");
  el.planModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  try { el.btnPlanGuide.focus({ preventScroll: true }); } catch (e) {}
}
