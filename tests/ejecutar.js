/* ==========================================================================
   Ejecuta una prueba de tests/unit/ dentro del contexto de la app.
   Uso: node tests/ejecutar.js tests/unit/progresion.js
   La prueba ve las funciones y variables de la app como globales, y escribe una
   línea "OK   ..." o "FAIL ..." por comprobación. Sale con código 1 si hay algún
   FAIL o una excepción. Zona horaria: America/Santiago (fijada aquí; dentro de la
   prueba no existe `process`).
   ========================================================================== */
"use strict";

// Zona horaria fija para que las fechas den lo mismo en cualquier equipo. Chile
// tiene cambio de hora a medianoche, el caso más exigente para el cálculo de días.
process.env.TZ = "America/Santiago";

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var cargarApp = require("./cargar.js").cargarApp;

var archivo = process.argv[2];
if (!archivo) {
  console.log("Uso: node tests/ejecutar.js tests/unit/<prueba>.js");
  process.exit(2);
}

var fallos = 0;
var logOriginal = console.log;
console.log = function () {
  var linea = Array.prototype.join.call(arguments, " ");
  if (/^FAIL/.test(linea)) fallos += 1;
  logOriginal.apply(console, arguments);
};

try {
  var app = cargarApp();
  vm.runInContext(fs.readFileSync(archivo, "utf8"), app, { filename: path.basename(archivo) });
} catch (e) {
  console.log("FAIL excepción: " + (e && e.stack ? e.stack.split("\n").slice(0, 4).join("\n     ") : e));
}

process.exit(fallos ? 1 : 0);
