/* ==========================================================================
   Carga la lógica de PasoActivo en un contexto aislado de Node (módulo vm),
   sin navegador, para las pruebas unitarias.

   - Lee los <script src="./..."> de index.html, en orden, y los ejecuta uno por
     uno, como el navegador. Funciona con la v1.10.0 (todo en app.js, dentro de
     DOMContentLoaded) y con la versión separada en js/NN-*.js.
   - Omite la sección del arranque (banner "INITIAL BOOT"): las pruebas usan las
     funciones, no la app en marcha.
   - El DOM es un objeto comodín que acepta cualquier propiedad o llamada; solo
     sirve para que el código que se ejecuta al cargar (listeners) no falle.
   - Un ReferenceError al cargar un archivo indica que usa un nombre de un archivo
     posterior (regla de carga, AGENTS.md §4): se informa con el archivo.
   Sin dependencias: Node puro.
   ========================================================================== */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var RAIZ = path.join(__dirname, "..");

function archivosDeLaApp() {
  var html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
  var lista = [];
  var re = /<script[^>]*\bsrc="\.\/([^"?#]+)/g;
  var m;
  while ((m = re.exec(html))) lista.push(m[1]);
  if (!lista.length) throw new Error("index.html no tiene <script src>");
  return lista;
}

// Partes de código a ejecutar, en orden, sin la sección del arranque.
function partesSinArranque() {
  var partes = [];
  var encontrado = false;
  archivosDeLaApp().forEach(function (nombre) {
    var codigo = fs.readFileSync(path.join(RAIZ, nombre), "utf8");
    // v1.10.0: quitar el envoltorio DOMContentLoaded y su cierre final "});".
    var envuelto = /document\.addEventListener\("DOMContentLoaded", function \(\) \{\r?\n/;
    if (envuelto.test(codigo)) {
      codigo = codigo.replace(envuelto, "").replace(/\}\);\s*$/, "\n");
    }
    // Quitar la sección del arranque: desde su banner hasta el siguiente banner (o el final).
    var boot = codigo.indexOf("INITIAL BOOT");
    if (boot >= 0) {
      encontrado = true;
      var desde = codigo.lastIndexOf("/*", boot);
      var siguiente = codigo.indexOf("/* ====", boot);
      codigo = codigo.slice(0, desde) + (siguiente >= 0 ? codigo.slice(siguiente) : "");
    }
    if (codigo.trim()) partes.push({ nombre: nombre, codigo: codigo });
  });
  if (!encontrado) throw new Error("No se encontró el banner INITIAL BOOT en ningún archivo de la app");
  return partes;
}

// Objeto comodín: cualquier propiedad o llamada devuelve el mismo comodín.
function comodin() {
  var proxy;
  var fn = function () { return proxy; };
  proxy = new Proxy(fn, {
    get: function (t, k) {
      if (k === Symbol.toPrimitive) return function () { return ""; };
      if (k === Symbol.iterator) return function () { return [][Symbol.iterator](); };
      if (k === "then") return undefined;
      if (k === "length") return 0;
      return proxy;
    },
    set: function () { return true; },
    apply: function () { return proxy; },
    construct: function () { return proxy; }
  });
  return proxy;
}

function nada() {}

function crearContexto() {
  var S = comodin();
  var ctx = {
    console: console,
    store: {},
    setTimeout: function () { return 0; },
    clearTimeout: nada,
    setInterval: function () { return 0; },
    clearInterval: nada,
    requestAnimationFrame: function () { return 0; },
    cancelAnimationFrame: nada,
    navigator: { userAgent: "node", onLine: true, language: "es-CL", maxTouchPoints: 0 },
    location: { href: "http://localhost/", protocol: "http:", host: "localhost", pathname: "/", search: "", hash: "", reload: nada },
    screen: { width: 360, height: 640 },
    matchMedia: function () { return { matches: false, addEventListener: nada, removeEventListener: nada, addListener: nada }; },
    getComputedStyle: function () { return S; },
    addEventListener: nada,
    removeEventListener: nada,
    innerWidth: 360,
    innerHeight: 640,
    document: {
      getElementById: function () { return S; },
      querySelector: function () { return S; },
      querySelectorAll: function () { return []; },
      getElementsByTagName: function () { return []; },
      createElement: function () { return S; },
      createElementNS: function () { return S; },
      addEventListener: nada,
      removeEventListener: nada,
      body: S,
      documentElement: S,
      head: S,
      hidden: false,
      visibilityState: "visible",
      cookie: "",
      title: ""
    }
  };
  ctx.window = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  ctx.performance = { now: vm.runInContext("Date.now", ctx) };
  // localStorage en memoria, respaldado por la global `store` (las pruebas pueden
  // reiniciarlo con `store = {}`).
  vm.runInContext(
    "var localStorage = {" +
    " getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }," +
    " setItem: function (k, v) { store[k] = String(v); }," +
    " removeItem: function (k) { delete store[k]; }," +
    " clear: function () { store = {}; }" +
    "}; var sessionStorage = localStorage;",
    ctx
  );
  return ctx;
}

// Devuelve un contexto con toda la lógica de la app cargada (sin arrancar).
function cargarApp() {
  var ctx = crearContexto();
  partesSinArranque().forEach(function (p) {
    try {
      vm.runInContext(p.codigo, ctx, { filename: p.nombre });
    } catch (e) {
      e.message = "Al cargar " + p.nombre + ": " + e.message;
      throw e;
    }
  });
  return ctx;
}

module.exports = { cargarApp: cargarApp, archivosDeLaApp: archivosDeLaApp, RAIZ: RAIZ };
