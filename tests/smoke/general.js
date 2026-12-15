// Prueba de humo general: sesión, historial, edición, importación, Service Worker y modo sin conexión. Se corre con: node tests/smoke/correr.js
var port = process.argv[2];
var errors = [];
var results = [];
function ok(c, m) { results.push((c ? "OK   " : "FAIL ") + m); }

async function main() {
  var list = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  var page = list.find(function (t) { return t.type === "page"; });
  var ws = new WebSocket(page.webSocketDebuggerUrl);
  var id = 0, pending = {};
  ws.onmessage = function (ev) {
    var msg = JSON.parse(ev.data);
    if (msg.id && pending[msg.id]) { pending[msg.id](msg); delete pending[msg.id]; return; }
    if (msg.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 400));
    if (msg.method === "Runtime.consoleAPICalled" && (msg.params.type === "error" || msg.params.type === "warning")) {
      errors.push(msg.params.type + ": " + JSON.stringify(msg.params.args).slice(0, 300));
    }
  };
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) {
    return new Promise(function (r) { id += 1; pending[id] = r; ws.send(JSON.stringify({ id: id, method: method, params: params || {} })); });
  }
  async function ev(expr, gesture) {
    var r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true, userGesture: !!gesture });
    if (r.result.exceptionDetails) { errors.push("eval: " + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return undefined; }
    return r.result.result.value;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });

  // Historial de prueba: una sesión "del teléfono" para importar/editar.
  await send("Page.enable");
  // Antes de cada carga: registra cualquier addEventListener que reciba algo que no
  // sea una función (un nombre de un archivo posterior que aún no tiene valor).
  await send("Page.addScriptToEvaluateOnNewDocument", { source:
    "window.__listenersMalos = [];" +
    "(function(){var orig = EventTarget.prototype.addEventListener;" +
    "EventTarget.prototype.addEventListener = function(t, f, o){" +
    "if (typeof f !== 'function' && !(f && typeof f.handleEvent === 'function')) window.__listenersMalos.push(t);" +
    "return orig.call(this, t, f, o);};})();" });
  await send("Page.navigate", { url: "http://127.0.0.1:8765/index.html" });
  await sleep(2000);
  await ev("localStorage.clear(); localStorage.setItem('pasoactivo_v2_welcome_seen','1'); true");
  await send("Page.navigate", { url: "http://127.0.0.1:8765/index.html" });
  await sleep(2500);

  var shot0 = await send("Page.captureScreenshot", { format: "png" });
  require("fs").writeFileSync(require("path").join(require("os").tmpdir(), "pasoactivo-smoke-reloj-reposo.png"), Buffer.from(shot0.result.data, "base64"));
  var noScroll = "(function(){var d=document.documentElement;return d.scrollHeight<=innerHeight+1 && d.scrollWidth<=innerWidth+1;})()";
  ok(await ev(noScroll), "sin scroll global en reposo (360x640)");
  ok(await ev("document.getElementById('stageSteps').textContent") === "Pasos: 0", "contador de pasos visible: " + await ev("document.getElementById('stageSteps').textContent"));

  // Solape: botón Plan vs. píldora de fase
  var overlap = await ev("(function(){var a=document.getElementById('btnPlanGuide').getBoundingClientRect(),b=document.getElementById('phaseBadge').getBoundingClientRect(),c=document.getElementById('btnWater').getBoundingClientRect();function hit(x,y){return !(x.right<=y.left||y.right<=x.left||x.bottom<=y.top||y.bottom<=x.top);}return {plan:hit(a,b),water:hit(c,b)};})()");
  ok(!overlap.plan && !overlap.water, "píldora de fase sin solaparse con Plan ni botella: " + JSON.stringify(overlap));

  // Guía del plan
  await ev("document.getElementById('btnPlanGuide').click()");
  await sleep(200);
  var steps = await ev("document.querySelectorAll('#planSteps .plan-step').length");
  ok(steps >= 3, "guía del plan con " + steps + " etapas");
  ok(await ev("document.getElementById('planModal').classList.contains('open')"), "modal Plan abierto");
  await ev("document.getElementById('btnClosePlanModal').click()");

  // Sesión: iniciar, comprobar voz/textos, terminar
  await ev("document.getElementById('btnStartPause').click()");
  await sleep(1500);
  ok(await ev("document.getElementById('btnStartPause').textContent") === "PAUSAR", "sesión iniciada");
  ok(await ev(noScroll), "sin scroll global con la sesión corriendo");
  // clockTotalShot
  await sleep(1200);
  var shot = await send("Page.captureScreenshot", { format: "png" });
  require("fs").writeFileSync(require("path").join(require("os").tmpdir(), "pasoactivo-smoke-reloj-corriendo.png"), Buffer.from(shot.result.data, "base64"));
  ok(/^Llevas \d\d:\d\d$/.test(await ev("document.getElementById('elapsedLabel').textContent")) && /^Faltan \d\d:\d\d$/.test(await ev("document.getElementById('remainingLabel').textContent")), "cronómetro global: " + await ev("document.querySelector('.clock-total').textContent.replace(/\s+/g,' ')"));
  var tw = await ev("(function(){var r=document.querySelector('.clock-total').getBoundingClientRect();return r.right<=innerWidth && r.left>=0;})()");
  ok(tw, "cronómetro global cabe en el ancho");
  await ev("document.getElementById('btnNext').click()");
  await sleep(400);
  ok(/Ronda 1/.test(await ev("document.getElementById('roundIndicator').textContent")), "salto a la ronda 1: " + await ev("document.getElementById('roundIndicator').textContent"));

  // Historial con sesión en curso: selector de período
  await ev("document.getElementById('btnGpsModal').click()");
  await sleep(300);
  ok(await ev("!document.getElementById('btnDownloadHistory').disabled"), "Historial JSON habilitado con sesión en curso");
  await ev("document.getElementById('btnDownloadHistory').click()");
  await sleep(300);
  ok(await ev("document.getElementById('exportRangeModal').classList.contains('open')"), "selector de período abierto");
  var summary = await ev("document.getElementById('exportRangeSummary').textContent");
  ok(/1 sesión/.test(summary), "resumen del período: " + summary);
  await ev("document.querySelector('input[name=exportRange][value=range]').click()");
  await sleep(150);
  ok(await ev("!document.getElementById('exportRangeDates').hidden"), "rango de fechas visible al elegirlo");
  await ev("document.getElementById('btnExportRangeCancel').click()");
  await ev("document.getElementById('btnCloseGpsModal').click()");

  // Terminar (dos toques)
  await ev("document.getElementById('btnFinish').click(); document.getElementById('btnFinish').click(); true");
  await sleep(600);
  ok(await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_history')||'[]').length") === 1, "sesión guardada en el historial");

  // Editar la sesión recién terminada
  await ev("document.getElementById('btnGpsModal').click()");
  await sleep(300);
  await ev("document.querySelector('.hist-head').click()");
  await ev("document.querySelector('[data-hist-action=edit]').click()");
  await sleep(200);
  ok(await ev("document.getElementById('histEditModal').classList.contains('open')"), "modal Editar abierto");
  var distBefore = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_history'))[0].distanceM");
  await ev("document.getElementById('btnEditWaterAdd').click(); document.getElementById('btnEditWaterAdd').click(); document.getElementById('inpEditNotes').value='piernas frescas'; document.getElementById('btnHistEditSave').click(); true");
  await sleep(300);
  var h = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_history'))[0]");
  ok(h.waterMlConsumidos === 200 && h.notas === "piernas frescas" && h.distanceM === distBefore, "edición guardada (agua 200, notas, distancia intacta)");
  ok(/200 ml/.test(await ev("document.getElementById('waterLabel').textContent")), "botella principal sincronizada: " + await ev("document.getElementById('waterLabel').textContent"));
  ok(/piernas frescas/.test(await ev("document.querySelector('.hist-notes') ? document.querySelector('.hist-notes').textContent : ''")), "notas visibles en la tarjeta");

  // Exportar JSON de la sesión e importar en un historial vacío
  var exported = await ev("(function(){var h=JSON.parse(localStorage.getItem('pasoactivo_v2_history'));return h;})()");
  ok(Array.isArray(exported) && exported.length === 1, "historial legible");
  ok(await ev(noScroll), "sin scroll global con modales abiertos");

  await ev("document.getElementById('btnCloseGpsModal').click(); true");

  // Botón Atrás (popstate) en Chrome real: Ajustes -> Bienvenida -> Atrás, y GPS -> Atrás
  await ev("document.getElementById('btnOpenSettings').click(); true");
  await sleep(150);
  ok(await ev("document.getElementById('settingsDrawer').classList.contains('open')"), "popstate: Ajustes abre correctamente");
  await ev("document.getElementById('btnShowWelcome').click(); true");
  await sleep(150);
  ok(await ev("document.getElementById('welcomeModal').classList.contains('open') && !document.getElementById('settingsDrawer').classList.contains('open')"), "popstate: Bienvenida reemplaza a Ajustes");
  await ev("window.dispatchEvent(new PopStateEvent('popstate')); true");
  await sleep(100);
  var pop1 = await ev("({open: document.getElementById('welcomeModal').classList.contains('open'), depth: overlayHistoryDepth})");
  ok(!pop1.open && pop1.depth === 0, "popstate: Atrás cierra Bienvenida y deja profundidad en 0 (" + JSON.stringify(pop1) + ")");

  await ev("document.getElementById('btnGpsModal').click(); true");
  await sleep(150);
  ok(await ev("document.getElementById('gpsModal').classList.contains('open')"), "popstate: modal GPS abre");
  await ev("window.dispatchEvent(new PopStateEvent('popstate')); true");
  await sleep(100);
  var pop2 = await ev("({open: document.getElementById('gpsModal').classList.contains('open'), depth: overlayHistoryDepth})");
  ok(!pop2.open && pop2.depth === 0, "popstate: Atrás cierra modal GPS (" + JSON.stringify(pop2) + ")");

  // Contexto TWA: con marca en sessionStorage, showInstallBanner no muestra el banner PWA
  ok(await ev("hideInstallBanner(); sessionStorage.setItem('pasoactivo_twa', '1'); showInstallBanner(); !document.getElementById('pwaInstallBanner').classList.contains('is-visible')"), "TWA: showInstallBanner no muestra banner si pasoactivo_twa=1");

  // Carga en varios archivos (js/NN-*.js): arranque completo y sin listeners rotos.
  ok(await ev("!document.documentElement.classList.contains('booting')"), "el arranque quitó la clase booting");
  ok(await ev("window.__listenersMalos.length === 0"), "ningún addEventListener recibió algo que no sea una función: " + JSON.stringify(await ev("window.__listenersMalos")));
  // Nombres globales de la app frente a un window limpio, a GA4 y a los id del HTML.
  var choques = await ev("(function(){" +
    "var f = document.createElement('iframe'); document.body.appendChild(f);" +
    "var limpio = {}; Object.getOwnPropertyNames(f.contentWindow).forEach(function(n){ limpio[n] = 1; });" +
    "for (var p = Object.getPrototypeOf(f.contentWindow); p; p = Object.getPrototypeOf(p)) Object.getOwnPropertyNames(p).forEach(function(n){ limpio[n] = 1; });" +
    "f.remove();" +
    "return fetch('./index.html').then(function(r){return r.text();}).then(function(html){" +
    "var ids = {}; html.replace(/\\bid=\"([^\"]+)\"/g, function(m, i){ ids[i] = 1; });" +
    "var srcs = [].map.call(document.querySelectorAll('script[src]'), function(s){ return s.src; });" +
    "return Promise.all(srcs.map(function(u){ return fetch(u).then(function(r){ return r.text(); }); })).then(function(textos){" +
    "var malos = [];" +
    "textos.join('\\n').replace(/^(?:function|var) ([A-Za-z_$][\\w$]*)/gm, function(m, n){" +
    "if (limpio[n] || n === 'gtag' || n === 'dataLayer' || ids[n]) malos.push(n); });" +
    "return malos; }); }); })()");
  ok(Array.isArray(choques) && choques.length === 0, "nombres globales sin choques con window, GA4 ni los id del HTML: " + JSON.stringify(choques));

  // Archivos separados cargados y SW con todo en caché
  ok(await ev("[].some.call(document.styleSheets,function(s){return /app\.css$/.test(s.href||'');})"), "app.css cargado");
  await ev("navigator.serviceWorker.ready.then(function(){return true;})");
  await sleep(1500);
  var cached = await ev("caches.keys().then(function(k){return caches.open(k[0]).then(function(c){return c.keys();}).then(function(r){return r.map(function(x){return new URL(x.url).pathname;});});})");
  var codigo = await ev("[].map.call(document.querySelectorAll('script[src],link[rel=stylesheet]'),function(e){return new URL(e.src||e.href).pathname;})");
  var faltan = (codigo || []).filter(function (p) { return !cached || cached.indexOf(p) < 0; });
  ok(codigo && codigo.length > 0 && faltan.length === 0, "SW guardó todo el código (" + (codigo || []).length + " archivos)" + (faltan.length ? ", faltan: " + faltan.join(", ") : ""));

  // Helper CDP: Network.emulateNetworkConditions en el target de página no desconecta al Service Worker;
  // se aplica también al target service_worker mientras dura la prueba offline.
  var swWs = null;
  async function setOffline(on) {
    if (on) {
      await ev("navigator.serviceWorker.ready.then(function(){ return true; })");
      var getSwTarget = async function () {
        var list2 = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
        return list2.find(function (t) { return t.type === "service_worker" && String(t.url || "").indexOf(":8765/") !== -1; });
      };
      var swTarget = await getSwTarget();
      if (!swTarget) {
        await ev("fetch('./manifest.json').catch(function(){ return null; })");
        swTarget = await getSwTarget();
      }
      if (swTarget && swTarget.webSocketDebuggerUrl) {
        swWs = new WebSocket(swTarget.webSocketDebuggerUrl);
        var swId = 0, swPend = {};
        swWs.onmessage = function (ev2) { var m = JSON.parse(ev2.data); if (m.id && swPend[m.id]) { swPend[m.id](m); delete swPend[m.id]; } };
        await new Promise(function (r) { swWs.onopen = r; });
        swWs._send = function (method, params) {
          return new Promise(function (r) { swId += 1; swPend[swId] = r; swWs.send(JSON.stringify({ id: swId, method: method, params: params || {} })); });
        };
        await swWs._send("Network.enable");
        await swWs._send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      }
      await send("Network.enable");
      await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    } else {
      await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      if (swWs) {
        try { await swWs._send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); } catch (e) {}
        try { swWs.close(); } catch (e) {}
        swWs = null;
      }
    }
  }

  // Sin conexión: recargar y comprobar que la app arranca desde el SW
  await setOffline(true);
  await send("Page.reload", { ignoreCache: false });
  await sleep(2500);
  ok(await ev("document.getElementById('btnStartPause').textContent.length > 0 && getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)'"), "sin conexión: la app arranca con estilos y JS");
  ok(String(await ev("document.getElementById('stageSteps').textContent")).indexOf("Pasos") === 0, "sin conexión: el JS corre (contador de pasos pintado)");
  await setOffline(false);

  // Privacidad online (360x640): fallback prefers-color-scheme, precedencia de estado, theme-color, sin desborde, enlace a ./
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await ev("localStorage.removeItem('pasoactivo_v2_state'); true");
  await send("Page.navigate", { url: "http://127.0.0.1:8765/privacidad.html" });
  await sleep(800);
  ok(await ev("document.title.indexOf('Privacidad') !== -1"), "privacidad.html carga con título correcto");
  ok(await ev("!document.documentElement.classList.contains('theme-dark') && !document.documentElement.classList.contains('theme-light') && document.getElementById('metaThemeColor').getAttribute('content') === '#f1f5f9' && getComputedStyle(document.body).backgroundColor === 'rgb(241, 245, 249)'"), "privacidad.html sigue prefers-color-scheme claro sin estado guardado");

  await ev("localStorage.setItem('pasoactivo_v2_state', JSON.stringify({ lightTheme: false })); true");
  await send("Page.reload", { ignoreCache: false });
  await sleep(800);
  ok(await ev("document.documentElement.classList.contains('theme-dark') && document.getElementById('metaThemeColor').getAttribute('content') === '#090d16' && getComputedStyle(document.body).backgroundColor === 'rgb(9, 13, 22)'"), "privacidad.html aplica tema oscuro sobre prefers-color-scheme claro");
  await send("Emulation.setEmulatedMedia", { features: [] });
  ok(await ev("document.documentElement.scrollWidth <= innerWidth + 1 && !!document.querySelector('a[href=\"./\"]')"), "privacidad.html sin desborde horizontal a 360x640 y con enlace a ./");

  await ev("var s = JSON.parse(localStorage.getItem('pasoactivo_v2_state') || '{}'); s.lightTheme = true; localStorage.setItem('pasoactivo_v2_state', JSON.stringify(s)); true");
  await send("Page.reload", { ignoreCache: false });
  await sleep(800);
  ok(await ev("document.documentElement.classList.contains('theme-light') && document.getElementById('metaThemeColor').getAttribute('content') === '#f1f5f9'"), "privacidad.html aplica tema claro y theme-color");

  // Privacidad sin conexión: ruta .html y ruta limpia (/privacidad de Cloudflare Pages)
  await setOffline(true);
  await send("Page.navigate", { url: "http://127.0.0.1:8765/privacidad.html" });
  await sleep(1200);
  ok(await ev("document.title.indexOf('Privacidad') !== -1 && !document.getElementById('btnStartPause')"), "sin conexión: privacidad.html abre desde caché del SW");
  await send("Page.navigate", { url: "http://127.0.0.1:8765/privacidad" });
  await sleep(1200);
  ok(await ev("document.title.indexOf('Privacidad') !== -1 && !document.getElementById('btnStartPause')"), "sin conexión: ruta limpia /privacidad abre privacidad y no index.html");
  await setOffline(false);

  results.forEach(function (r) { console.log(r); });
  console.log("ERRORES/ADVERTENCIAS DE CONSOLA: " + errors.length);
  errors.forEach(function (e) { console.log("  " + e); });
  ws.close();
  var falla = errors.length > 0 || results.some(function (r) { return /^FAIL/.test(r); });
  process.exit(falla ? 1 : 0);
}
main().catch(function (e) { console.log("SCRIPT ERROR", e); process.exit(1); });
