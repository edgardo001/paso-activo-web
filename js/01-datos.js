/* ==========================================================================
   PasoActivo — 01-datos.js
   Constantes, claves de almacenamiento, APP_VERSION, PRESETS, STAGES, consejos
   y guías de fase, `state` por defecto y variables de módulo. Sin DOM.
   Usa: ningún otro archivo. Dentro de funciones también llama a 06-plan.js
   (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

var STORAGE_KEY = "pasoactivo_v2_state";
var HISTORY_KEY = "pasoactivo_v2_history";
var WELCOME_KEY = "pasoactivo_v2_welcome_seen";

// Archivos de código de la app, en orden de carga. Mantener igual que los <script>
// de index.html y que PRECACHE en sw.js (AGENTS.md §6). La usa forceAppUpdate().
var APP_CODE_FILES = [
  "./js/01-datos.js",
  "./js/02-dom.js",
  "./js/03-dispositivo.js",
  "./js/04-pasos.js",
  "./js/05-voz.js",
  "./js/06-plan.js",
  "./js/07-gps.js",
  "./js/08-almacen.js",
  "./js/09-calorias.js",
  "./js/10-analisis.js",
  "./js/11-analytics.js",
  "./js/12-progreso.js",
  "./js/13-progreso-ui.js",
  "./js/14-render.js",
  "./js/15-edicion.js",
  "./js/16-exportar.js",
  "./js/17-importar.js",
  "./js/18-modales.js",
  "./js/19-eventos.js",
  "./js/20-arranque.js",
  "./js/21-pwa.js"
];

// Sincronizar con el archivo VERSION al publicar (ver AGENTS.md §10).
var APP_VERSION = "1.10.2";

var PRESETS = {
  lvl1: { name: "Nivel 1", runMin: 1, walkMin: 2, rounds: 5 },
  lvl2: { name: "Nivel 2", runMin: 2, walkMin: 2, rounds: 4 },
  lvl3: { name: "Nivel 3", runMin: 3, walkMin: 1.5, rounds: 4 },
  lvl4: { name: "Nivel 4", runMin: 4, walkMin: 1.5, rounds: 4 },
  lvl5: { name: "Nivel 5", runMin: 5, walkMin: 1, rounds: 4 },
  lvl6: { name: "Nivel 6", runMin: 8, walkMin: 1, rounds: 3 },
  int1: { name: "Intermedio 1", runMin: 12, walkMin: 1, rounds: 2 },
  int2: { name: "Intermedio 2", runMin: 15, walkMin: 1, rounds: 2 },
  // Continuos: un solo bloque de trote, sin caminata (ver buildPlan).
  int3: { name: "Intermedio 3", runMin: 20, walkMin: 0, rounds: 1, continuous: true },
  int4: { name: "Intermedio 4", runMin: 25, walkMin: 0, rounds: 1, continuous: true },
  int5: { name: "Intermedio 5", runMin: 30, walkMin: 0, rounds: 1, continuous: true },
  int6: { name: "Intermedio 6", runMin: 35, walkMin: 0, rounds: 1, continuous: true },
  custom: { name: "A medida", runMin: 1, walkMin: 2, rounds: 5 }
};

// Etapas de progresión, en orden global. Única tabla con los números de la regla:
// "sessions" días con sesión válida y al menos "minDays" días de calendario entre
// el primero y el último para el bronce; plata = 2×, oro = 3× (con bronce).
var STAGES = [
  { key: "principiante", name: "Principiante", levels: ["lvl1", "lvl2", "lvl3", "lvl4", "lvl5", "lvl6"], sessions: 3, minDays: 5 },
  { key: "intermedio", name: "Intermedio", levels: ["int1", "int2", "int3", "int4", "int5", "int6"], sessions: 4, minDays: 10 }
];

function isContinuousPreset(key) {
  return !!(PRESETS[key] && PRESETS[key].continuous);
}

// Texto corto del plan de un preset: "3m trote / 1.5m cam. ×4" o "20m trote continuo".
function presetDescText(p) {
  if (p.continuous) return formatMinLabel(p.runMin) + "m trote continuo";
  return formatMinLabel(p.runMin) + "m trote / " + formatMinLabel(p.walkMin) + "m cam. ×" + p.rounds;
}

var PHASE_TIPS = {
  warmup: [
    "Paso firme y decidido, balanceando los brazos de forma natural.",
    "Mantén la postura erguida, mirando al frente y no al suelo.",
    "Respira profundo por la nariz y suelta el aire lento por la boca.",
    "En el último minuto, acelera un poco el paso para activar piernas."
  ],
  run: [
    "Ritmo conversacional: si no puedes decir una frase corta, baja el ritmo.",
    "Zancada corta y ligera; aterriza con el pie debajo de tu cadera.",
    "Relaja los hombros y mantén los codos doblados cerca de 90 grados.",
    "Busca una pisada suave y silenciosa sin golpear fuerte el talón.",
    "Inhala por la nariz y suelta el aire por la boca: se seca menos la garganta.",
    "Si tomas aire por la boca, apoya la lengua detrás de los dientes de arriba."
  ],
  walk: [
    "No te detengas en seco; mantén un paso enérgico y continuo.",
    "Aprovecha para bajar pulsaciones: inhala en 3 pasos, exhala en 4.",
    "Suelta la tensión de los brazos y sacude ligeramente las manos.",
    "Prepárate con calma para retomar el siguiente bloque de trote.",
    "Cierra la boca y respira por la nariz: calienta y humedece el aire."
  ],
  cooldown: [
    "Reduce la velocidad de forma progresiva hasta llegar a un paseo suave.",
    "Respira largo y profundo para ayudar a bajar las pulsaciones.",
    "Al terminar, dedica 3 minutos a estirar pantorrillas y cuádriceps.",
    "Al llegar, toma uno o dos vasos de agua a sorbos y regístralos en la botella."
  ]
};

// Qué hacer en cada tipo de fase: lo dice la voz al empezar la fase y lo muestra la guía
// del plan (#planModal). "say" va después del nombre de la fase; "why" solo en pantalla.
var PHASE_GUIDE = {
  warmup: {
    name: "Calentamiento",
    say: "camina a paso firme y ve acelerando de a poco. Todavía no trotes",
    why: "Prepara músculos y articulaciones. Al final debes ir caminando rápido, listo para trotar."
  },
  run: {
    name: "Trote suave",
    say: "trota a un ritmo en el que puedas hablar",
    why: "Pasos cortos y suaves. Si no puedes decir una frase corta, baja el ritmo."
  },
  walk: {
    name: "Caminata rápida",
    say: "deja de trotar y camina rápido, sin detenerte",
    why: "Recuperas el aliento sin parar. Mantén un paso enérgico hasta el siguiente trote."
  },
  cooldown: {
    name: "Vuelta a la calma",
    say: "ya no se trota. Camina y ve bajando el ritmo hasta un paseo suave",
    why: "Bajas las pulsaciones de a poco en vez de parar en seco. Al terminar, estira pantorrillas y cuádriceps."
  }
};

// Consejo que se muestra antes de iniciar (estado idle).
var PRE_SESSION_TIP = "Antes de salir, toma un vaso de agua (250-300 ml) unos 30-45 minutos antes.";

// Consejos hablados: uno por fase, a los VOICE_TIP_AT_SEC segundos de empezar.
// Frases cortas para que no se pisen con los avisos de cambio de fase.
var VOICE_TIPS = {
  warmup: [
    "Postura erguida y mirada al frente. Respira por la nariz."
  ],
  run: [
    "Inhala por la nariz y suelta el aire por la boca.",
    "Si respiras por la boca, apoya la lengua detrás de los dientes de arriba.",
    "Hombros relajados y pisada suave.",
    "Si no puedes decir una frase corta, baja el ritmo."
  ],
  walk: [
    "Cierra la boca y respira por la nariz para humedecer la garganta.",
    "Inhala en tres pasos y exhala en cuatro.",
    "Suelta los hombros y sacude las manos."
  ],
  cooldown: [
    "Baja el ritmo poco a poco. Al llegar, toma agua a sorbos tranquilos."
  ]
};
var VOICE_TIP_AT_SEC = 40;
var VOICE_TIP_WINDOW_SEC = 5;
var VOICE_TIP_MIN_REMAINING_SEC = 15;

// Aviso de media ruta (modo Ida y Vuelta).
var TURN_ANNOUNCEMENT = "Mitad del camino. Date la vuelta hacia casa.";
var TURN_TONE = [440, 554.37, 659.25, 880];
var TURN_VIB = [160, 90, 160, 90, 220];

var SVG_SUN = '<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';
var SVG_MOON = '<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
var SVG_PENCIL_SM = '<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';
var SVG_PIN_SM = '<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>';
var SVG_EXPAND = '<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"></path><path d="M16 3h3a2 2 0 0 1 2 2v3"></path><path d="M16 21h3a2 2 0 0 0 2-2v-3"></path><path d="M8 21H5a2 2 0 0 1-2-2v-3"></path></svg>';
var SVG_COMPRESS = '<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3"></path><path d="M16 3v3a2 2 0 0 0 2 2h3"></path><path d="M16 21v-3a2 2 0 0 1 2-2h3"></path><path d="M8 21v-3a2 2 0 0 0-2-2H3"></path></svg>';

var state = {
  preset: "lvl1",
  runMin: 1,
  walkMin: 2,
  rounds: 5,
  lightTheme: false,
  skipWarmup: false,
  roundTrip: false,
  oledLock: false,
  keepBg: true,
  sound: true,
  haptics: true,
  voiceTips: true,
  status: "idle", // idle | running | paused | finished
  startTimestamp: null,
  pausedAt: null,
  totalPausedMs: 0,
  finishedElapsedSec: null,
  lastAnnouncedSec: -1,
  turnAnnounced: false,
  lastSegmentIndex: -1,
  distanceMeters: 0,
  lastCoords: null,
  gpsAccuracy: null,
  gpsStatus: "idle",
  waterMlTotal: 500,
  steps: 0,                // pasos de la sesión (acelerómetro)
  stepsByType: {},         // pasos por tipo de fase: { run, walk, warmup, cooldown }
  stepsSensorOk: false,    // true si el acelerómetro entregó datos en esta sesión
  waterMlConsumidos: 0,
  waterMlPorToque: 100,
  waterMlDesdeRelleno: null, // null = estado anterior a los rellenos; normalizeWater() lo deriva
  waterRellenos: 0,
  weightKg: null,          // kg; null = sin configurar (no se muestran calorías)
  finishedVo2Min: null,    // esfuerzo de la sesión terminada (ml/kg), congelado al terminar
  finishedKcalMethod: null,
  finishedSessionId: null, // id de la entrada de historial de la última sesión terminada
  feelingPendingId: null,  // sesión guardada que aún no responde "¿Cómo te sentiste?"
  feelingMedalBefore: null, // insignia de ese nivel antes de la sesión (para anunciarla tras recargar)
  feelingHadDayBefore: null, // ¿ese día ya contaba para el nivel ANTES de esta sesión? (null = desconocido)
  feelingStageDoneBefore: null, // ¿la etapa ya estaba completa antes de esta sesión?
  lastAliveTs: null,       // último instante en que la app estuvo activa durante la sesión
  analyticsConsent: false, // estadísticas de uso (GA4): solo si la persona lo activa
  waypoints: []
};

// false hasta que loadState() lee el estado guardado: mientras tanto, saveState()
// no escribe, para no pisar la sesión guardada con el estado por defecto.
var stateLoaded = false;

var segments = [];
var totalDurationSec = 0;
var tickTimer = null;
var geoWatchId = null;
var wakeLockObj = null;
var resetArmTimer = null;
var resetArmed = false;
var bgAudioEl = null;
var sharedAudioCtx = null;
var toneUntilTs = 0;
var speakTimer = null;
var lastSpeakRequestTs = 0; // para que un consejo no anule un aviso recién pedido
var finishArmTimer = null;
var finishArmed = false;
var sessionToastTimer = null;
var gpsOutlierStreak = 0;
var last10sSegIndex = -1;
var deferredInstallPrompt = null;
var swRegistration = null;
var swRefreshing = false;
var swUpdatePending = false;
