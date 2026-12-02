#!/usr/bin/env node
/**
 * Validador de mensajes de commit según Conventional Commits 1.0.0.
 * https://www.conventionalcommits.org/en/v1.0.0/
 *
 * Sin dependencias: solo Node. Invocado desde .githooks/commit-msg.
 */

"use strict";

var fs = require("fs");

var TYPES = [
  "feat",     // nueva funcionalidad
  "fix",      // corrección de un bug
  "docs",     // solo documentación
  "style",    // formato, sin cambio de comportamiento
  "refactor", // cambio de código que no corrige ni añade
  "perf",     // mejora de rendimiento
  "test",     // tests
  "build",    // sistema de build o dependencias
  "ci",       // configuración de CI
  "chore",    // tareas varias (no src ni test)
  "revert"    // revierte un commit anterior
];

var MAX_HEADER = 100;

function fail(message) {
  console.error("\n  COMMIT RECHAZADO — Convención de mensajes\n");
  console.error("  " + message.replace(/\n/g, "\n  "));
  console.error("\n  Formato: <tipo>(<ámbito opcional>)!: <descripción>");
  console.error("  Tipos:   " + TYPES.join(", "));
  console.error("\n  Ejemplos:");
  console.error("    feat(pwa): añade service worker con caché offline");
  console.error("    fix(gps): descarta precisiones mayores a 55 m");
  console.error("    docs: corrige la tabla de niveles del README");
  console.error("    refactor!: cambia el esquema de waypoints\n");
  console.error("  Ver https://www.conventionalcommits.org/en/v1.0.0/\n");
  process.exit(1);
}

var file = process.argv[2];
if (!file) process.exit(0);

var raw = "";
try {
  raw = fs.readFileSync(file, "utf8");
} catch (err) {
  process.exit(0); // si no se puede leer, no bloqueamos
}

var lines = raw
  .replace(/^\uFEFF/, "")
  .split(/\r?\n/)
  .filter(function (line) {
    return line.charAt(0) !== "#";
  });

var header = (lines[0] || "").trim();

if (!header) fail("El mensaje está vacío.");

// Mensajes que no debe validar esta convención.
if (/^(Merge |Revert |fixup! |squash! )/.test(header)) process.exit(0);

if (header.length > MAX_HEADER) {
  fail("El encabezado tiene " + header.length + " caracteres (máximo " + MAX_HEADER + ").");
}

var pattern = new RegExp(
  "^(" + TYPES.join("|") + ")(\\([a-z0-9][a-z0-9._\\/-]*\\))?(!)?: .+$"
);

if (!pattern.test(header)) {
  fail('Encabezado inválido:\n    "' + header + '"');
}

// Si hay cuerpo/breaking change, debe haber una línea en blanco tras el encabezado.
if (lines.length > 1 && lines[1].trim() !== "") {
  fail("Deja una línea en blanco entre el encabezado y el cuerpo.");
}

process.exit(0);
