// Prueba de humo de la progresión de niveles: selector, modal "¿Cómo te sentiste?", cierre tardío y edición. Se corre con: node tests/smoke/correr.js
var port = process.argv[2];
var results = [], errors = [];
function ok(c, m) { results.push((c ? "OK   " : "FAIL ") + m); }
async function main() {
  var list = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  var page = list.find(function (t) { return t.type === "page"; });
  var ws = new WebSocket(page.webSocketDebuggerUrl), id = 0, pending = {};
  ws.onmessage = function (ev) {
    var m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; return; }
    if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) errors.push(JSON.stringify(m.params.args).slice(0, 300));
  };
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (r) { id += 1; pending[id] = r; ws.send(JSON.stringify({ id: id, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) { errors.push("eval: " + expr.slice(0, 80)); return undefined; } return r.result.result.value; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function shot(name) { var s = await send("Page.captureScreenshot", { format: "png" }); require("fs").writeFileSync(require("path").join(require("os").tmpdir(), "pasoactivo-smoke-" + name), Buffer.from(s.result.data, "base64")); }
  var noScroll = "(function(){var d=document.documentElement;return d.scrollHeight<=innerHeight+1 && d.scrollWidth<=innerWidth+1;})()";
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });
  var URL = "http://127.0.0.1:8765/index.html";
  await send("Page.navigate", { url: URL });
  await sleep(1200);

  // Historial: Nivel 1 válido en 3 días que abarcan 5 (bronce), Nivel 2 con 2 días, una A medida.
  var seed = function () {
    function D(dd) { var t = new Date(); t.setHours(10, 0, 0, 0); t.setDate(t.getDate() - dd); return t.getTime(); }
    function S(name, key, dd, run) { return { id: D(dd), date: "x", preset: name, durationSec: 1500, distanceM: 2000, waypointsCount: 0, waypoints: [], plan: { nivel: name, nivel_clave: key, trote_planificado_s: run }, analisis: { tiempo_activo_s: 1500, fases: [{ tipo: "trote", segundos: run }] } }; }
    var h = [S("Nivel 2", "lvl2", 0, 480), S("Nivel 2", "lvl2", 1, 480), S("Nivel 1", "lvl1", 2, 300), S("Nivel 1", "lvl1", 4, 300), S("Nivel 1", "lvl1", 6, 300)];
    localStorage.clear();
    localStorage.setItem("pasoactivo_v2_welcome_seen", "1");
    localStorage.setItem("pasoactivo_pwa_install_dismissed", "1");
    localStorage.setItem("pasoactivo_v2_history", JSON.stringify(h));
    return true;
  };
  await ev("(" + seed.toString() + ")()");
  await send("Page.navigate", { url: URL });
  await sleep(1800);

  // 1. Selector de niveles
  await ev("document.getElementById('btnOpenSettings').click(); true");
  await sleep(500);
  var grid = await ev("(function(){var r={};document.querySelectorAll('#presetGrid .preset-btn').forEach(function(b){r[b.getAttribute('data-preset')]={st:(b.querySelector('.preset-status')||{}).textContent||'',tag:!!b.querySelector('.preset-tag'),medal:!!b.querySelector('.medal-bronce')};});r.heads=[].map.call(document.querySelectorAll('.preset-stage-head'),function(h){return h.textContent;});return r;})()");
  ok(grid.lvl1 && grid.lvl1.medal && /bronce/.test(grid.lvl1.st), "Nivel 1 con insignia de bronce: " + JSON.stringify(grid.lvl1));
  ok(grid.lvl2 && grid.lvl2.st === "2/3Sugerido" && grid.lvl2.tag, "Nivel 2: 2/3 y Sugerido");
  ok(grid.int6 && grid.custom, "Intermedio 6 y A medida presentes");
  ok(grid.heads[0] === "Principiante1 de 6 superados" && /Intermedio/.test(grid.heads[1]), "encabezados de etapa: " + JSON.stringify(grid.heads));
  ok(await ev(noScroll), "drawer sin scroll global");
  await shot("niv-grid.png");
  await ev("document.querySelector('#presetGrid').scrollIntoView({block:'start'}); document.querySelector('[data-preset=int1]').scrollIntoView({block:'center'}); true");
  await sleep(300);
  await shot("niv-grid-intermedio.png");

  // 2. Intermedio 3 (continuo): plan sin caminata
  await ev("document.querySelector('[data-preset=int3]').click(); true");
  await sleep(300);
  ok(await ev("document.querySelector('[data-preset=int3]').classList.contains('active')"), "Intermedio 3 seleccionado");
  await ev("document.getElementById('btnCloseSettings').click(); true");
  await sleep(400);
  await ev("document.getElementById('btnPlanGuide').click(); true");
  await sleep(300);
  var guide = await ev("({steps:[].map.call(document.querySelectorAll('#planSteps .plan-step'),function(li){return li.className.replace('plan-step ','');}),note:document.getElementById('planModalNote').textContent,sum:document.getElementById('planModalSummary').textContent})");
  ok(guide.steps.join(",") === "is-warmup,is-run,is-cooldown" && /Un solo bloque/.test(guide.note), "guía del continuo: " + JSON.stringify(guide));
  await ev("document.getElementById('btnClosePlanModal').click(); true");

  // 3. Iniciar y saltar al trote: "Trote continuo"
  await ev("document.getElementById('btnStartPause').click(); true");
  await sleep(700);
  await ev("document.getElementById('btnNext').click(); true");
  await sleep(500);
  ok(await ev("document.getElementById('roundIndicator').textContent") === "Trote continuo", "indicador: " + await ev("document.getElementById('roundIndicator').textContent"));
  await shot("niv-continuo.png");

  // 4. Terminar: modal "¿Cómo te sentiste?" a los 2,5 s
  await ev("document.getElementById('btnFinish').click(); document.getElementById('btnFinish').click(); true");
  await sleep(1000);
  ok(!(await ev("document.getElementById('finishModal').classList.contains('open')")), "el modal espera antes de abrirse");
  await sleep(2200);
  ok(await ev("document.getElementById('finishModal').classList.contains('open')"), "modal Sesión terminada abierto");
  ok(await ev(noScroll), "sin scroll con el modal");
  await shot("niv-feel.png");
  await ev("document.querySelector('[data-feel=justo]').click(); true");
  await sleep(300);
  var res = await ev("document.getElementById('finishResult').textContent");
  ok(/hiciste el \d+ % del trote/.test(res), "resultado (trote saltado < 90 %): " + res);
  var hs = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_history'))[0]");
  ok(hs.sensacion === "justo" && hs.plan.nivel_clave === "int3", "sensación y clave guardadas");
  await shot("niv-resultado.png");
  await ev("document.getElementById('btnFinishDone').click(); true");
  await sleep(200);
  ok(!(await ev("document.getElementById('finishModal').classList.contains('open')")), "Listo cierra el modal");
  ok(await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_state')).feelingPendingId") === null, "sin sensación pendiente");

  // 5. Sesión válida que da bronce: Nivel 2 tercer día (lapso 5) -> simulamos con historial
  var seed2 = function () {
    var h = JSON.parse(localStorage.getItem("pasoactivo_v2_history"));
    var t = new Date(); t.setHours(10, 0, 0, 0); t.setDate(t.getDate() - 4);
    h.push({ id: t.getTime(), date: "x", preset: "Nivel 2", durationSec: 1500, distanceM: 2000, waypointsCount: 0, waypoints: [], plan: { nivel: "Nivel 2", nivel_clave: "lvl2", trote_planificado_s: 480 }, analisis: { tiempo_activo_s: 1500, fases: [{ tipo: "trote", segundos: 480 }] } });
    h.sort(function (a, b) { return b.id - a.id; });
    localStorage.setItem("pasoactivo_v2_history", JSON.stringify(h));
    return true;
  };
  await ev("(" + seed2.toString() + ")()");
  await send("Page.navigate", { url: URL });
  await sleep(1800);
  await ev("document.getElementById('btnOpenSettings').click(); true");
  await sleep(400);
  var l2 = await ev("document.querySelector('[data-preset=lvl2] .preset-status').textContent");
  ok(/bronce/.test(l2) && await ev("!!document.querySelector('[data-preset=lvl3] .preset-tag')"), "tras sincronizar: Nivel 2 bronce y Nivel 3 sugerido (" + l2 + ")");
  await ev("document.getElementById('btnCloseSettings').click(); true");

  // 6. Cierre tardío: sesión 'running' que terminó hace 30 min
  var seed3 = function () {
    var st = JSON.parse(localStorage.getItem("pasoactivo_v2_state"));
    st.preset = "lvl1"; st.runMin = 1; st.walkMin = 2; st.rounds = 5; st.skipWarmup = false;
    st.status = "running"; st.startTimestamp = Date.now() - (25 * 60 + 30 * 60) * 1000; st.totalPausedMs = 0; st.pausedAt = null;
    st.waypoints = [{ idx: 1, event: "INICIO", phase: "CALENTAMIENTO", round: 0, elapsedSec: 0, timestamp: new Date(st.startTimestamp).toISOString(), lat: null, lng: null, accuracyM: null, splitDistM: 0, cumDistM: 0 }];
    st.feelingPendingId = null;
    localStorage.setItem("pasoactivo_v2_state", JSON.stringify(st));
    return true;
  };
  await ev("(" + seed3.toString() + ")()");
  await send("Page.navigate", { url: URL });
  await sleep(4000);
  ok(await ev("document.getElementById('finishModal').classList.contains('open') && !document.getElementById('finishLateBox').hidden"), "cierre tardío: modal con la pregunta de confirmación");
  await shot("niv-tardio.png");
  await ev("document.querySelector('[data-feel=facil]').click(); true");
  await sleep(300);
  ok(/se cerró sola/.test(await ev("document.getElementById('finishResult').textContent")), "sin confirmar no cuenta: " + await ev("document.getElementById('finishResult').textContent"));
  await ev("document.getElementById('btnFinishDone').click(); true");

  // 7. Editar: confirmar "La hice completa" la vuelve válida
  await ev("document.getElementById('btnGpsModal').click(); true");
  await sleep(400);
  await ev("document.querySelector('.hist-head').click(); document.querySelector('[data-hist-action=edit]').click(); true");
  await sleep(300);
  ok(await ev("!document.getElementById('editCompletedRow').hidden && document.querySelector('[data-edit-feel=facil]').getAttribute('aria-pressed')==='true'"), "Editar muestra la sensación y la confirmación");
  await shot("niv-editar.png");
  await ev("document.getElementById('chkEditCompleted').checked = true; document.getElementById('btnHistEditSave').click(); true");
  await sleep(300);
  var h0 = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_history'))[0]");
  ok(h0.cerradaAlReabrir === undefined && !h0.editadoEn, "confirmada sin marcar 'editada'");
  var reg = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_progress'))");
  ok(reg && reg.niveles.lvl1 && Object.keys(reg.niveles.lvl1).length === 4, "registro de Nivel 1 con 4 días");

  results.forEach(function (r) { console.log(r); });
  console.log("ERRORES/ADVERTENCIAS DE CONSOLA: " + errors.length);
  errors.forEach(function (e) { console.log("  " + e); });
  ws.close();
  var falla = errors.length > 0 || results.some(function (r) { return /^FAIL/.test(r); });
  process.exit(falla ? 1 : 0);
}
main().catch(function (e) { console.log("SCRIPT ERROR", e); process.exit(1); });
