/* ==========================================================================
   Prueba de humo: paso desde una versión publicada (con su Service Worker
   instalado) al código actual del repositorio, como le ocurre a quien ya usa la
   app. Se corre con: node tests/smoke/correr.js
   Uso directo: node tests/smoke/transicion.js <puerto CDP> [etiqueta, por defecto v1.10.0]

   1. Sirve la versión anterior (leída de git con `git show`, sin tocar el árbol
      de trabajo) en http://127.0.0.1:8766, la carga y deja su SW controlando.
   2. Cambia el servidor al código actual y recarga SIN tocar "Recargar": el SW
      viejo sigue al mando. La app debe arrancar sin errores y conservar los datos.
   3. Toca "Recargar" en el aviso: se activa el SW nuevo y borra la caché vieja.
   4. Sin red: la app debe abrir desde la caché nueva.
   Node >= 22, sin dependencias (necesita git en el PATH).
   ========================================================================== */
"use strict";

var http = require("http");
var fs = require("fs");
var path = require("path");
var execFileSync = require("child_process").execFileSync;

var port = process.argv[2];
var ETIQUETA = process.argv[3] || "v1.10.0";
var RAIZ = path.join(__dirname, "..", "..");
var PUERTO_WEB = 8766;
var BASE = "http://127.0.0.1:" + PUERTO_WEB + "/";
var results = [], errors = [];
function ok(c, m) { results.push((c ? "OK   " : "FAIL ") + m); }

var TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

// Archivos de la versión anterior, en memoria.
function leerVersion(etiqueta) {
  var nombres = execFileSync("git", ["ls-tree", "-r", "--name-only", etiqueta], { cwd: RAIZ, encoding: "utf8" }).split("\n").filter(Boolean);
  var mapa = {};
  nombres.forEach(function (n) {
    if (/^(docs|tests|scripts|\.githooks)\//.test(n)) return;
    mapa["/" + n] = execFileSync("git", ["show", etiqueta + ":" + n], { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 });
  });
  return mapa;
}

var anterior = null;   // mapa de la versión anterior, o null = servir el repositorio actual
function servidor() {
  return http.createServer(function (req, res) {
    var ruta = decodeURIComponent(req.url.split("?")[0]);
    if (ruta === "/") ruta = "/index.html";
    var cuerpo = null;
    if (anterior) cuerpo = anterior[ruta] || null;
    else {
      var archivo = path.normalize(path.join(RAIZ, ruta));
      if (archivo.indexOf(RAIZ) === 0 && fs.existsSync(archivo) && !fs.statSync(archivo).isDirectory()) cuerpo = fs.readFileSync(archivo);
    }
    if (!cuerpo) { res.writeHead(404); res.end("404"); return; }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(ruta)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(cuerpo);
  }).listen(PUERTO_WEB, "127.0.0.1");
}

async function main() {
  anterior = leerVersion(ETIQUETA);
  var web = servidor();
  var version = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  // Pestaña nueva propia (otra pestaña no debe mantener vivo el SW viejo).
  var tab = await (await fetch("http://127.0.0.1:" + port + "/json/new?about:blank", { method: "PUT" })).json();
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pending = {};
  ws.onmessage = function (ev) {
    var m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; return; }
    if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args).slice(0, 300));
  };
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (r) { id += 1; pending[id] = r; ws.send(JSON.stringify({ id: id, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) { errors.push("eval: " + expr.slice(0, 80)); return undefined; } return r.result.result.value; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function esperarA(expr, ms) { for (var t = 0; t < ms; t += 250) { if (await ev(expr)) return true; await sleep(250); } return false; }

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });

  // 1. Versión anterior instalada, con datos y su SW controlando.
  await send("Page.navigate", { url: BASE + "index.html" });
  await sleep(1500);
  await ev("localStorage.setItem('pasoactivo_v2_welcome_seen','1');" +
    "var s = JSON.parse(localStorage.getItem('pasoactivo_v2_state') || '{}'); s.weightKg = 77; s.preset = 'lvl3';" +
    "localStorage.setItem('pasoactivo_v2_state', JSON.stringify(s)); true");
  await ev("navigator.serviceWorker.ready.then(function(){ return true; })");
  await send("Page.reload");
  ok(await esperarA("!!navigator.serviceWorker.controller", 8000), ETIQUETA + ": su Service Worker controla la página");
  var verAnterior = await ev("(document.getElementById('appVersion')||{}).textContent");
  var errAntes = errors.length;

  // 2. Se publica el código actual. Recarga normal, sin tocar "Recargar".
  anterior = null;
  await send("Page.reload");
  await sleep(3000);
  var verNueva = await ev("(document.getElementById('appVersion')||{}).textContent");
  ok(verNueva && verNueva !== verAnterior, "con el SW viejo al mando, carga el HTML y el JS nuevos: " + verAnterior + " -> " + verNueva);
  ok(await ev("!document.documentElement.classList.contains('booting') && document.getElementById('btnStartPause').textContent.trim().length > 0"), "la app arranca completa (sin booting)");
  ok(errors.length === errAntes, "sin errores al cargar con el SW viejo");
  var st = await ev("JSON.parse(localStorage.getItem('pasoactivo_v2_state'))");
  ok(st && st.weightKg === 77 && st.preset === "lvl3", "los datos se conservan (peso y nivel)");
  ok(await esperarA("navigator.serviceWorker.getRegistration().then(function(r){ return !!(r && r.waiting); })", 10000), "el SW nuevo queda instalado y en espera");
  ok(await esperarA("document.getElementById('pwaUpdateBanner').classList.contains('is-visible')", 5000), "aparece el aviso de nueva versión");

  // 3. "Recargar": se activa el SW nuevo y se borra la caché vieja.
  await ev("document.getElementById('btnPwaUpdate').click(); true");
  await sleep(3500);
  var cachesNow = await ev("caches.keys()");
  ok(Array.isArray(cachesNow) && cachesNow.length === 1 && cachesNow[0] !== "pasoactivo-" + ETIQUETA, "solo queda la caché nueva: " + JSON.stringify(cachesNow));
  var faltan = await ev("caches.open(caches.keys ? '' : '').then(function(){ return caches.keys(); }).then(function(k){ return caches.open(k[0]); }).then(function(c){" +
    "var srcs = [].map.call(document.querySelectorAll('script[src],link[rel=stylesheet]'), function(e){ return e.src || e.href; });" +
    "return Promise.all(srcs.map(function(u){ return c.match(u).then(function(r){ return r ? null : new URL(u).pathname; }); })); })" +
    ".then(function(l){ return l.filter(Boolean); })");
  ok(Array.isArray(faltan) && faltan.length === 0, "la caché nueva tiene todo el código" + (faltan && faltan.length ? ": faltan " + faltan.join(", ") : ""));

  // 4. Sin red.
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  var errOffline = errors.length;
  await send("Page.reload");
  await sleep(3000);
  ok(await ev("(document.getElementById('appVersion')||{}).textContent") === verNueva && await ev("!document.documentElement.classList.contains('booting')"), "sin red: abre la versión nueva desde la caché");
  ok(errors.length === errOffline, "sin red: sin errores");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  results.forEach(function (r) { console.log(r); });
  console.log("ERRORES DE CONSOLA: " + errors.length);
  errors.forEach(function (e) { console.log("  " + e); });
  ws.close();
  try { await fetch("http://127.0.0.1:" + port + "/json/close/" + tab.id); } catch (e) {}
  web.close();
  void version;
  var falla = errors.length > 0 || results.some(function (r) { return /^FAIL/.test(r); });
  process.exit(falla ? 1 : 0);
}
main().catch(function (e) { console.log("SCRIPT ERROR", e); process.exit(1); });
