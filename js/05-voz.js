/* ==========================================================================
   PasoActivo — 05-voz.js
   Tonos y síntesis de voz en español; anuncios de fase y consejos hablados.
   Usa: 01-datos.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   TONES & SPANISH SPEECH SYNTHESIS
   ======================================================================== */
function getAudioContext() {
  try {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended" && typeof sharedAudioCtx.resume === "function") {
      sharedAudioCtx.resume().catch(function () {});
    }
    return sharedAudioCtx;
  } catch (e) {
    return null;
  }
}

function playTone(freqs, durationSec) {
  if (!state.sound) return;
  try {
    var ctx = getAudioContext();
    if (!ctx) return;
    var schedule = function () {
      var now = ctx.currentTime;
      toneUntilTs = Date.now() + Math.ceil(freqs.length * (durationSec + 0.045) * 1000);
      freqs.forEach(function (f, idx) {
        if (!f) return; // 0 = silencio entre dos secuencias
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var start = now + idx * (durationSec + 0.045);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.85, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + durationSec + 0.01);
      });
    };
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().then(schedule).catch(function () {});
    } else {
      schedule();
    }
  } catch (e) {}
}

/* Fanfarria de cierre: arpegio ascendente y nota final sostenida.
   Deliberadamente más larga y "brillante" que el pitido de cambio de fase,
   para que se distinga que la sesión terminó por completo. */
function playSuccess() {
  if (!state.sound) return;
  try {
    var ctx = getAudioContext();
    if (!ctx) return;
    var schedule = function () {
      var now = ctx.currentTime;
      var notes = [
        { f: 523.25, t: 0.0, d: 0.2 },
        { f: 659.25, t: 0.18, d: 0.2 },
        { f: 783.99, t: 0.36, d: 0.2 },
        { f: 1046.5, t: 0.54, d: 0.7 }
      ];
      notes.forEach(function (n) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var start = now + n.t;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.f, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.85, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + n.d + 0.02);
      });
    };
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().then(schedule).catch(function () {});
    } else {
      schedule();
    }
  } catch (e) {}
}

function triggerConfetti() {
  try {
    var colors = ["#10b981", "#f59e0b", "#38bdf8", "#f43f5e", "#8b5cf6", "#fbbf24"];
    var count = 120;
    for (var i = 0; i < count; i++) {
      (function (idx) {
        setTimeout(function () {
          var piece = document.createElement("div");
          piece.className = "confetti-piece";
          var size = 6 + Math.random() * 10;
          piece.style.width = size + "px";
          piece.style.height = (size * 0.6) + "px";
          piece.style.left = Math.random() * 100 + "vw";
          piece.style.background = colors[Math.floor(Math.random() * colors.length)];
          piece.style.setProperty("--rnd-x", Math.random().toString());
          var duration = 2.5 + Math.random() * 2.5;
          piece.style.animation = "confetti-fall " + duration + "s linear forwards";
          document.body.appendChild(piece);
          setTimeout(function () {
            if (piece && piece.parentNode) piece.parentNode.removeChild(piece);
          }, duration * 1000 + 100);
        }, Math.random() * 800);
      })(i);
    }
  } catch (e) {}
}

function speak(text, opts) {
  if (!state.sound) return;
  try {
    // Los navegadores móviles bloquean speechSynthesis con pantalla bloqueada/segundo plano;
    // evitamos encolar locuciones obsoletas y confiamos en los tonos diferenciados y la vibración.
    if (document.hidden) return;
    if (!("speechSynthesis" in window)) return;
    // cancel() + speak() en el mismo tick hace que algunos móviles se
    // traguen la locución. Se cancela solo si hay audio pendiente y se
    // deja pasar un instante antes de hablar.
    // opts.queue: si hubo otra locución hace menos de 8 s no se corta: se encola detrás.
    var keepRecent = !!(opts && opts.queue) && Date.now() - lastSpeakRequestTs < 8000;
    if (!keepRecent && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
    clearTimeout(speakTimer);
    lastSpeakRequestTs = Date.now();
    var waitMs = Math.max(0, toneUntilTs - Date.now()) + 90;
    speakTimer = setTimeout(function () {
      try {
        if (typeof window.speechSynthesis.resume === "function") {
          window.speechSynthesis.resume();
        }
        var u = new SpeechSynthesisUtterance(text);
        u.lang = "es-ES";
        u.rate = 1.05;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }, waitMs);
  } catch (e) {}
}

function vibrateSupported() {
  try {
    return !!(navigator && typeof navigator.vibrate === "function");
  } catch (e) {
    return false;
  }
}

function vibrate(pattern) {
  if (!state.haptics) return;
  try {
    if (!vibrateSupported()) return;
    navigator.vibrate(pattern);
  } catch (e) {}
}
