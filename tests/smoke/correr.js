/* ==========================================================================
   Pruebas de humo en Chrome sin ventana (CDP, Chrome DevTools Protocol).
   Uso: node tests/smoke/correr.js
   - Sirve el repositorio en http://127.0.0.1:8765 con un servidor Node propio
     (sin caché HTTP, para no probar archivos viejos).
   - Abre Chrome con un perfil temporal nuevo y corre general.js, niveles.js y transicion.js (paso desde la v1.10.0).
   - Chrome: variable de entorno CHROME_PATH o las rutas habituales.
   - Necesita Node >= 22 (WebSocket y fetch globales). Sin dependencias.
   Sale con código 1 si alguna comprobación falla o hay errores en la consola.
   ========================================================================== */
"use strict";

var http = require("http");
var fs = require("fs");
var os = require("os");
var path = require("path");
var spawn = require("child_process").spawn;

var RAIZ = path.join(__dirname, "..", "..");
var PUERTO_WEB = 8765;
var PUERTO_CDP = 9333;

var TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json"
};

function servidor() {
  return http.createServer(function (req, res) {
    var ruta = decodeURIComponent(req.url.split("?")[0]);
    if (ruta === "/") ruta = "/index.html";
    var archivo = path.normalize(path.join(RAIZ, ruta));
    if (archivo.indexOf(RAIZ) !== 0 || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      res.writeHead(404); res.end("404"); return;
    }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(archivo)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(archivo).pipe(res);
  }).listen(PUERTO_WEB, "127.0.0.1");
}

function buscarChrome() {
  var candidatos = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"
  ];
  for (var i = 0; i < candidatos.length; i++) if (candidatos[i] && fs.existsSync(candidatos[i])) return candidatos[i];
  return null;
}

function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function correrPrueba(archivo) {
  return new Promise(function (resolve) {
    var hijo = spawn(process.execPath, [archivo, String(PUERTO_CDP)], { stdio: "inherit" });
    var limite = setTimeout(function () { console.log("FAIL tiempo agotado (3 min)"); hijo.kill(); }, 180000);
    hijo.on("exit", function (code) { clearTimeout(limite); resolve(code === null ? 1 : code); });
  });
}

async function main() {
  var chromePath = buscarChrome();
  if (!chromePath) { console.log("No se encontró Chrome. Define CHROME_PATH."); process.exit(2); }
  var web = servidor();
  var perfil = fs.mkdtempSync(path.join(os.tmpdir(), "pasoactivo-smoke-"));
  var chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + perfil,
    "--remote-debugging-port=" + PUERTO_CDP, "about:blank"], { stdio: "ignore" });
  var listo = false;
  for (var i = 0; i < 40 && !listo; i++) {
    await esperar(250);
    try { listo = (await fetch("http://127.0.0.1:" + PUERTO_CDP + "/json/version")).ok; } catch (e) {}
  }
  var fallo = !listo;
  if (!listo) console.log("Chrome no respondió en el puerto " + PUERTO_CDP);
  else {
    // Asíncrono: el servidor web vive en este mismo proceso y debe seguir respondiendo.
    var pruebas = ["general.js", "niveles.js", "transicion.js"];
    for (var p = 0; p < pruebas.length; p++) {
      console.log("== " + pruebas[p]);
      var codigo = await correrPrueba(path.join(__dirname, pruebas[p]));
      if (codigo !== 0) fallo = true;
    }
  }
  try { chrome.kill(); } catch (e) {}
  web.close();
  await esperar(500);
  try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) {}
  console.log(fallo ? "\nPRUEBAS DE HUMO: FALLAN" : "\nPRUEBAS DE HUMO: OK");
  process.exit(fallo ? 1 : 0);
}

main();
