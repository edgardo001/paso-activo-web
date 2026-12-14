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

  // Privacidad, manifiesto, precache y cabeceras TWA Fase 1.
  if (!fs.existsSync(path.join(RAIZ, "privacidad.html"))) {
    errores.push("falta privacidad.html");
  } else {
    var priv = leer("privacidad.html");
    if (/[\uD800-\uDFFF\u2600-\u27BF]/.test(priv)) errores.push("privacidad.html contiene emojis");
    if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(priv)) errores.push("privacidad.html contiene atributos inline on*=");
    if (/<(?:script|link|img)[^>]*\b(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(priv) ||
        /<script[^>]*\bsrc\s*=/i.test(priv) ||
        /googletagmanager\.com|fonts\.googleapis|fonts\.gstatic/i.test(priv)) {
      errores.push("privacidad.html contiene recursos o scripts externos");
    }
    if (/app\.css/i.test(priv)) errores.push("privacidad.html no debe enlazar app.css");
    if (/\bBlob\b|createObjectURL/i.test(priv)) errores.push("privacidad.html no debe usar Blob");
    if (/user-scalable\s*=\s*no|maximum-scale/i.test(priv)) errores.push("privacidad.html no debe bloquear el zoom");
    if (html.indexOf('href="./privacidad.html"') === -1) errores.push("index.html no enlaza ./privacidad.html");
  }

  try {
    var man = JSON.parse(leer("manifest.json"));
    if (man.id !== "./") errores.push("manifest.json: falta id === \"./\"");
    if (man.start_url !== "./") errores.push("manifest.json: start_url debe ser \"./\"");
    if (man.scope !== "./") errores.push("manifest.json: scope debe ser \"./\"");
    if (man.display !== "standalone") errores.push("manifest.json: display debe ser \"standalone\"");
    var icons = Array.isArray(man.icons) ? man.icons : [];
    var has192 = false, has512Any = false, has512Mask = false;
    icons.forEach(function (ic) {
      var relIcon = String((ic && ic.src) || "").replace(/^\.\//, "");
      if (!relIcon || !fs.existsSync(path.join(RAIZ, relIcon))) {
        errores.push("manifest.json: icono no encontrado (" + (ic && ic.src) + ")");
      }
      var purp = String((ic && ic.purpose) || "any");
      if (ic && ic.sizes === "192x192" && purp.indexOf("any") !== -1) has192 = true;
      if (ic && ic.sizes === "512x512" && purp.indexOf("any") !== -1) has512Any = true;
      if (ic && ic.sizes === "512x512" && purp.indexOf("maskable") !== -1) has512Mask = true;
    });
    if (!has192 || !has512Any || !has512Mask) {
      errores.push("manifest.json: faltan iconos requeridos (192 any, 512 any, 512 maskable)");
    }
  } catch (e) {
    errores.push("manifest.json inválido: " + e.message);
  }

  if (!precache || precache[1].indexOf('"./privacidad.html"') === -1) {
    errores.push("PRECACHE (sw.js) no incluye \"./privacidad.html\"");
  }
  var headersTxt = leer("_headers");
  if (!/^\/privacidad\.html$/m.test(headersTxt) || !/^\/privacidad$/m.test(headersTxt)) {
    errores.push("_headers debe incluir /privacidad.html y /privacidad");
  }
  if (!/^\/\.well-known\/assetlinks\.json\s*\n(?:[ \t]+.*\n)*?[ \t]+Content-Type:\s*application\/json\b/m.test(headersTxt)) {
    errores.push("_headers debe incluir /.well-known/assetlinks.json con Content-Type: application/json");
  }

  var assetLinksPath = path.join(RAIZ, ".well-known", "assetlinks.json");
  if (!fs.existsSync(assetLinksPath)) {
    errores.push("falta .well-known/assetlinks.json");
  } else {
    try {
      var al = JSON.parse(leer(".well-known/assetlinks.json"));
      if (!Array.isArray(al) || al.length < 1) {
        errores.push(".well-known/assetlinks.json debe ser un arreglo con al menos un elemento");
      } else {
        var entry = al[0] || {};
        var rels = Array.isArray(entry.relation) ? entry.relation : [];
        var tgt = entry.target || {};
        var fps = Array.isArray(tgt.sha256_cert_fingerprints) ? tgt.sha256_cert_fingerprints : [];
        if (rels.indexOf("delegate_permission/common.handle_all_urls") === -1) {
          errores.push("assetlinks.json: falta relation delegate_permission/common.handle_all_urls");
        }
        if (tgt.namespace !== "android_app") {
          errores.push("assetlinks.json: target.namespace debe ser android_app");
        }
        if (tgt.package_name !== "cl.edgardovasquez.pasoactivo") {
          errores.push("assetlinks.json: package_name inesperado");
        }
        var fpOk = fps.length > 0 && fps.every(function (fp) {
          return /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(String(fp || ""));
        });
        if (!fpOk) errores.push("assetlinks.json: sha256_cert_fingerprints inválido");
      }
    } catch (e) {
      errores.push(".well-known/assetlinks.json inválido: " + e.message);
    }
  }

  if (errores.length) {
    fallidas.push("comprobaciones estáticas");
    console.log("FALLA  comprobaciones estáticas");
    errores.forEach(function (e) { console.log("       FAIL " + e); });
  } else {
    totalOk += 6;
    console.log("ok     comprobaciones estáticas (ids del DOM, listas de archivos, privacidad, manifest, sw/_headers, assetlinks)");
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
