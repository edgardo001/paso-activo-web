# Separar `app.js` en archivos por área

- **Fecha:** 2026-12-08
- **Estado:** Completado (v1.10.1), pendiente del commit del usuario.
- **Versión prevista:** 1.10.1 (`refactor`: PATCH, `AGENTS.md` §10). No cambia nada visible ni ningún formato de datos.
- **Objetivo:** que cualquier agente, no solo uno con búsqueda por grep, encuentre y edite una parte de la lógica sin leer 5334 líneas. Esto también reduce los choques cuando varios agentes trabajan a la vez, y las pruebas pasan a vivir en el repositorio para que cualquiera pueda comprobar que nada se rompió.

## Criterios de aceptación

1. La app se comporta igual que la v1.10.0. Las pruebas de `tests/` pasan con la v1.10.0 (antes) y con la versión separada (después), sin cambiar sus expectativas.
2. Ningún archivo de `js/` supera unas 700 líneas, y la tabla de `AGENTS.md` dice lo que cada archivo contiene **de verdad**.
3. Cada archivo empieza con el encabezado de la plantilla (ver abajo).
4. Ninguna excepción al cargar la página (prueba de humo con `pageerror`).
5. Sigue sin build, sin dependencias, en ES5 y funcionando offline.

## Diseño

### Mecánica: scripts clásicos que comparten el ámbito global

Hoy todo vive dentro de `document.addEventListener("DOMContentLoaded", function () { "use strict"; ... })` (`app.js:6–7` y `app.js:5334`).

- Se eliminan `app.js:6`, `app.js:7` y `app.js:5334`. El comentario `app.js:1–4` se reemplaza por el encabezado de `01-datos.js`.
- Se quita la sangría del envoltorio: exactamente dos espacios iniciales, solo si están; las líneas vacías quedan vacías. Ninguna línea termina en `\`, así que no hay cadenas partidas.
- Cada archivo empieza con `"use strict";`. Todo el código ya es estricto.
- Las funciones y los `var` de nivel superior pasan a ser globales compartidos.
- Los `<script>` van al final de `<body>`, sin `defer` ni `async`, en orden numérico, y no hay markup después de ellos (hoy `index.html:872` es el único script y solo le sigue `</body>`).
- **Por qué no IIFE más un espacio de nombres `PasoActivo`:** obligaría a prefijar cientos de referencias cruzadas. Es un diff enorme para un cambio que no debe alterar el comportamiento.

### Regla de carga (nueva regla dura en `AGENTS.md` §4)

Todo lo que se ejecuta al cargar (listeners que pasan una función por nombre, IIFE, llamadas, inicializadores) solo puede usar nombres declarados **en el mismo archivo o en uno anterior**.

- Una referencia a un nombre que aún no existe lanza **`ReferenceError`**. Solo un `var` ya declarado pero sin asignar da `undefined`.
- A diferencia de hoy, un error al cargar **ya no detiene todo**: los archivos siguientes se ejecutan igual, con la app a medias y sin que se note. Por eso la prueba de humo falla ante cualquier `pageerror`.
- **Excepción encontrada (bloqueante de la revisión):** `app.js:4673` registra `closeIosInstallModal`, que se declara en `app.js:5262` (sección PWA, posterior). Se resuelve moviendo las declaraciones de funciones de la sección PWA a un archivo anterior a los eventos (ver "Reagrupación").

### Reagrupación: mover solo declaraciones de función, solo hacia atrás

Cortar por banners deja contenido en archivos que no le corresponden. Por ejemplo, `requestWakeLock` cae en pasos, `loadState` y `getHistory` en analytics, `saveSessionToHistory` y el CSV en progresión, la guía del plan en exportar, y GPX, `triggerDownload` y `copyText` en importar. Para que la tabla diga la verdad:

- Se mueven **bloques que solo contienen declaraciones de `function`** a su archivo lógico, **siempre hacia un archivo anterior** (o al mismo). Mover una función hacia atrás nunca rompe una referencia al cargar; moverla hacia adelante sí puede.
- **No se mueven** `var` con inicializador ni sentencias que se ejecutan al cargar.
- Un bloque que tendría que ir hacia adelante se queda donde está, y la tabla lo dice.
- T2 lista cada bloque movido, con su rango de líneas en la v1.10.0 y su destino. Ese inventario queda en este spec.

### El arranque no debe aceptar toques antes de tiempo (mayor de la revisión)

Hoy ningún listener existe hasta `DOMContentLoaded`. Con 20 scripts, el navegador puede pintar y procesar toques entre uno y otro. Un toque en el tema o en el nivel antes del arranque llama a `saveState()`, que **escribe el `state` por defecto encima de la sesión guardada** (sesión en curso, peso y ajustes).

Dos protecciones (es el único cambio de lógica de este trabajo, justificado por la separación):

1. **Datos:** `var stateLoaded = false;` en `01-datos.js`. `loadState()` lo pone en `true`, y `saveState()` no escribe nada mientras sea `false`.
2. **Interacción:** `<html class="booting">` en `index.html` y, en `app.css`, `.booting body { pointer-events: none; }`. Al final de `19-arranque.js` se quita la clase. Todas las funciones que un listener puede llamar están declaradas en los archivos 01–19, gracias a la reagrupación. Si un archivo no carga, la página queda sin responder en vez de medio rota.

### Archivos

El orden sigue las secciones actuales. La columna de contenido se completa en T2 con lo que de verdad queda en cada archivo.

| Archivo | Contenido previsto |
|---|---|
| `js/01-datos.js` | Claves de almacenamiento, `APP_VERSION`, `PRESETS`, `STAGES`, consejos y guías, `state` por defecto, variables de módulo y `stateLoaded` (sin DOM) |
| `js/02-dom.js` | `el`: referencias del DOM |
| `js/03-dispositivo.js` | Tema, pantalla completa, alto real del viewport, bloqueo de pantalla, audio de fondo, MediaSession, Wake Lock |
| `js/04-pasos.js` | Contador de pasos |
| `js/05-voz.js` | Tonos y síntesis de voz |
| `js/06-plan.js` | Construcción del plan, fases y guía del plan |
| `js/07-gps.js` | GPS y Haversine |
| `js/08-almacen.js` | `localStorage`: estado, historial, agua y construcción de la entrada de historial |
| `js/09-calorias.js` | Calorías |
| `js/10-analisis.js` | Análisis, exportación para IA, CSV, GPX y descargas |
| `js/11-analytics.js` | Google Analytics con consentimiento |
| `js/12-progreso.js` | Reglas de progresión y registro de insignias |
| `js/13-progreso-ui.js` | Selector de niveles y modal "¿Cómo te sentiste?" |
| `js/14-render.js` | Render, anillos y controles |
| `js/15-edicion.js` | Editar sesión |
| `js/16-exportar.js` | Período a exportar |
| `js/17-importar.js` | Importar registros |
| `js/18-modales.js` | Modales de GPS, bienvenida, aviso de sesión, instalación y aviso de actualización (funciones) |
| `js/19-eventos.js` | Listeners |
| `js/20-arranque.js` | Arranque inicial; al final quita `booting` |
| `js/21-pwa.js` | Registro del Service Worker y Forzar actualización (lo que se ejecuta al cargar después del arranque) |

- **Corrección respecto de la tabla anterior:** los modales salen de importar y de PWA a `18-modales.js`, **antes** de los eventos. Así se resuelve el bloqueante y `closeWelcomeModal` deja de depender de un archivo posterior. El arranque y la PWA pasan a 20 y 21: la clase `booting` se quita en 20.
- **`app.js` se elimina.** Los números del nombre muestran el orden de carga.

### Plantilla del encabezado

```js
/* ==========================================================================
   PasoActivo — NN-nombre.js: <qué contiene, una línea>.
   Depende de: <archivos anteriores que usa>.
   Reglas: script clásico ES5 que comparte el ámbito global (AGENTS.md §4,
   regla de carga): al cargar, solo usa nombres de este archivo o de anteriores.
   ========================================================================== */
"use strict";
```

### Service Worker y transición desde la v1.10.0 (mayor de la revisión)

- **`isAppCode`:** `/\/(app\.(js|css)|js\/[^/]+\.js)$/`. Se mantiene `app.css`; `app.js` deja de existir, pero no estorba en la regex.
- **`PRECACHE`:** `./app.css` y los 21 archivos de `js/`, en orden.
- **`_headers`:**

  ```
  /js/*
    Cache-Control: public, max-age=0, must-revalidate
  ```

- **`forceAppUpdate()`:** su lista de archivos pasa a una constante única, `APP_CODE_FILES`, en `01-datos.js`. Hay que mantenerla igual que `PRECACHE` y que los `<script>` de `index.html`.
- **Lo que pasa con quien tiene la v1.10.0:** el SW viejo no llama a `skipWaiting` (`sw.js:33–35`) y trata `js/*.js` como cache-first. Hasta que la persona toque "Recargar" en el aviso, o cierre todas las pestañas, el SW viejo sirve el `index.html` nuevo desde la red y los `js/*.js` desde lo que haya guardado en su caché.
  - **Riesgo aceptado:** si se publica otra versión que toque `js/` antes de que esos clientes activen la 1.10.1, podrían mezclarse los archivos. Mitigación: **no publicar otro cambio de `js/` en al menos una semana** después de la 1.10.1, y probar la transición (T7).
  - **Riesgo aceptado:** sin red, tras una primera carga que falló a medias, la app puede no abrir hasta que se active el SW nuevo. La protección `booting` evita que quede medio rota.
  - Se descartó agregar `?v=1.10.1` a cada `src`: obligaría a cambiar 21 rutas en cada versión, y otro agente lo olvidaría.
- **Vuelta atrás:** siempre hacia adelante (una 1.10.2 que restaure lo necesario) y subiendo `CACHE_VERSION`. Nunca reutilizar `pasoactivo-v1.10.0`.

### Pruebas dentro del repositorio

Las pruebas viven hoy solo en el scratchpad de una sesión. Para que cualquier agente pueda comprobar el antes y el después:

- `tests/unit/`: las pruebas t5–t14, en Node puro y sin dependencias. Un cargador, `tests/cargar.js`, concatena `js/*.js` en orden y, si no existe `js/`, usa `app.js`. Así, las mismas pruebas corren contra la v1.10.0 y contra la versión separada.
- `tests/run.js`: ejecuta todas y termina con código distinto de 0 ante cualquier `FAIL`. Uso: `node tests/run.js`.
- `tests/smoke/`: las pruebas de humo en Chrome sin ventana, por CDP (Chrome DevTools Protocol), sin dependencias. Se les agrega:
  - fallar ante cualquier `pageerror` o excepción no capturada al cargar;
  - comprobar 360×640 sin scroll;
  - una carga offline después de la primera.
- `AGENTS.md` §3 y §7 explican cómo correrlas. Siguen siendo Node puro, como `scripts/commit-msg.js`.

### Comprobación estática (T4)

El script de corte verifica, antes de escribir los archivos:

1. Que concatenar los archivos sin sus encabezados reproduce el cuerpo de `app.js`, salvo la sangría, los bloques movidos y los banners nuevos. Los bloques movidos se comparan por contenido.
2. Que cada identificador usado al cargar (fuera de funciones) está declarado en el mismo archivo o en uno anterior.
3. Que ningún nombre de nivel superior coincide con una propiedad de `window` (lista obtenida en Chrome), con `gtag` o `dataLayer`, ni con un `id` de `index.html`.
   - En código estricto, declarar una propiedad no configurable de `window` (`top`, `location`) hace que **el archivo entero no cargue**.
   - Un `id` de elemento con el mismo nombre que una función se resolvería al elemento antes de que cargue su archivo.

### Fuera de alcance

- Cualquier cambio de comportamiento, de nombres o de estilo dentro de las secciones, salvo `stateLoaded`, `booting` y el renombre de la variable `histEditRefills` a `histEditRefillCount` (chocaba con el `id` del mismo nombre al pasar a ser global).
- El listener duplicado de `iosInstallModal` (`app.js:4674–4680`) es preexistente y se conserva tal cual.
- Separar `app.css` (2112 líneas): se puede hacer después con el mismo método, si hace falta.

## Checklist de tareas

- [x] T1: Revisión Goldfish de este spec (ciclo EGM). 1 bloqueante (ReferenceError de `closeIosInstallModal`), 5 mayores (toques antes del arranque, transición del SW, tabla que no coincidía, regla de carga en AGENTS, pruebas fuera del repositorio) y 7 menores, todos incorporados.
- [x] T2: Inventario: sentencias que se ejecutan al cargar y bloques de funciones que se mueven (rango en la v1.10.0 → destino). Completar la tabla de archivos.
- [x] T3: Pruebas al repositorio (`tests/`), que pasan con la v1.10.0 **antes** de separar.
- [x] T4: Script de corte con la comprobación estática; escribir `js/NN-*.js` con su encabezado.
- [x] T5: `index.html` (`<script>` y `booting`), `app.css`, `sw.js`, `_headers`, `APP_CODE_FILES` y `forceAppUpdate()`, `stateLoaded`.
- [x] T6: Pruebas después de separar: `node tests/run.js`, las pruebas de humo (`pageerror`, 360×640, offline) y la transición del SW desde la v1.10.0 sin tocar Recargar.
- [x] T7: Documentación (AGENTS §1–§7 y §10, arquitectura, despliegue, README, MEMORY y CHANGELOG) y versión 1.10.1 (`VERSION`, `APP_VERSION`, `CACHE_VERSION`).
- [x] T8: Auditoría Goldfish final. Corregido:
  - si el arranque lanzaba una excepción, la página quedaba sin toques para siempre, también Forzar actualización: ahora `booting` se quita en un `finally`;
  - prueba de `stateLoaded` (`tests/unit/arranque.js`);
  - `tests/run.js` comprueba como texto los `id` de `getElementById` y que las tres listas de archivos coincidan (se verificó que falla al romperlas);
  - comparación línea por línea con `git show HEAD:app.js`: solo difieren los cambios intencionales.

## Resultado de T2–T6 (2026-12-08)

- **Bloques movidos** (líneas de la v1.10.0 → destino): Wake Lock 741–762 → 03; agua, `loadState` e historial 2029–2150 → 08; `requestPersistentStorage` 2451–2461 → 08; CSV 2462–2501 → 10; entrada y guardado del historial 2502–2595 → 08; guía del plan 3991–4068 → 06; modales 4333–4364 → 18; GPX, descargas y portapapeles 4365–4423 → 10; PWA y Forzar actualización (funciones) 5115–5249 y 5262–5269 → 18. El resto sigue el orden de los banners.
- **Pruebas en el repositorio:** `node tests/run.js` (9 archivos, 81 comprobaciones, las mismas que antes) y `node tests/smoke/correr.js` (general, niveles y transición desde la v1.10.0). Todas pasan antes y después.
- **Comprobaciones nuevas:** ningún `ReferenceError` al cargar (el cargador de `tests/` ejecuta archivo por archivo), ningún `addEventListener` sin función, sin choques de nombres globales con `window`, GA4 ni los `id` del HTML, y la clase `booting` se quita.
- **Transición del SW:** con el SW de la v1.10.0 al mando, la app nueva arranca sin errores y conserva los datos; al tocar Recargar queda solo la caché nueva, con todo el código, y abre sin red.
