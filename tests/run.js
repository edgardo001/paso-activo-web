/* ==========================================================================
   Corre todas las pruebas unitarias (tests/unit/*.js), cada una en su propio
   proceso, y antes unas comprobaciones de texto que no necesitan DOM:
     - cada getElementById("x") de js/ existe como id="x" en index.html
       (el DOM de las pruebas es un comodín y no lo detectaría);
     - los <script> de index.html, APP_CODE_FILES (js/01-datos.js) y PRECACHE
       (sw.js) listan los mismos archivos en el mismo orden (AGENTS.md §6).
   Uso: node tests/run.js
   Sale con código 1 si algo falla. Node puro, sin dependencias.
   ========================================================================== */
"use strict";

var fs = require("fs");
var path = require("path");
var spawnSync = require("child_process").spawnSync;

var RAIZ = path.join(__dirname, "..");
var fallidas = [];
var totalOk = 0;

function leer(rel) { return fs.readFileSync(path.join(RAIZ, rel), "utf8"); }

// --- Comprobaciones estáticas --------------------------------------------------
(function () {
  var html = leer("index.html");
  var ids = {};
  html.replace(/\bid="([^"]+)"/g, function (m, i) { ids[i] = true; });
  var scripts = [];
  html.replace(/<script[^>]*\bsrc="\.\/([^"?#]+)"/g, function (m, s) { scripts.push(s); });

  var faltan = [];
  scripts.forEach(function (s) {
    if (!fs.existsSync(path.join(RAIZ, s))) { faltan.push("(archivo) " + s); return; }
    leer(s).replace(/getElementById\("([^"]+)"\)/g, function (m, i) { if (!ids[i]) faltan.push(s + ": #" + i); });
  });
  var errores = [];
  if (faltan.length) errores.push("ids o archivos que no existen: " + faltan.join(", "));

  var datos = scripts.length > 1 ? leer("js/01-datos.js") : "";
  var appCode = [];
  var bloque = /var APP_CODE_FILES = \[([\s\S]*?)\];/.exec(datos);
  if (bloque) bloque[1].replace(/"\.\/([^"]+)"/g, function (m, s) { appCode.push(s); });
  var pre = [];
  var precache = /var PRECACHE = \[([\s\S]*?)\];/.exec(leer("sw.js"));
  if (precache) precache[1].replace(/"\.\/(js\/[^"]+|app\.js)"/g, function (m, s) { pre.push(s); });
  if (scripts.length > 1) {
    if (appCode.join() !== scripts.join()) errores.push("APP_CODE_FILES no coincide con los <script> de index.html");
    if (pre.join() !== scripts.join()) errores.push("PRECACHE (sw.js) no coincide con los <script> de index.html");
  }

  if (errores.length) {
    fallidas.push("comprobaciones estáticas");
    console.log("FALLA  comprobaciones estáticas");
    errores.forEach(function (e) { console.log("       FAIL " + e); });
  } else {
    totalOk += 2;
    console.log("ok     comprobaciones estáticas (ids del DOM y listas de archivos)");
  }
})();

// --- Pruebas unitarias ---------------------------------------------------------
var dir = path.join(__dirname, "unit");
var pruebas = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f); }).sort();

pruebas.forEach(function (f) {
  var r = spawnSync(process.execPath, [path.join(__dirname, "ejecutar.js"), path.join(dir, f)], { encoding: "utf8" });
  var salida = (r.stdout || "") + (r.stderr || "");
  var oks = (salida.match(/^OK/gm) || []).length;
  totalOk += oks;
  if (r.status !== 0) {
    fallidas.push(f);
    console.log("FALLA  " + f);
    salida.split("\n").filter(function (l) { return !/^OK/.test(l) && l.trim(); }).forEach(function (l) { console.log("       " + l); });
  } else {
    console.log("ok     " + f + " (" + oks + ")");
  }
});

console.log("\n" + (fallidas.length ? "FALLAN: " + fallidas.join(", ") : "Todo bien") + ". " + totalOk + " comprobaciones OK.");
process.exit(fallidas.length ? 1 : 0);
