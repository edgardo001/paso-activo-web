# AGENTS.md — Instrucciones para agentes de código

Contexto operativo para cualquier agente que modifique este repositorio. Léelo completo antes de tocar código.

---

## 1. Qué es este proyecto

**PasoActivo** es un entrenador de intervalos de running autocontenido. La aplicación no tiene dependencias ni compilación: **`index.html`** (markup), **`app.css`** (estilos) y la lógica en **`js/`**, 21 scripts clásicos numerados en orden de carga. Antes de la v1.8.0 todo estaba en `index.html`, y hasta la v1.10.0 la lógica estaba en un solo `app.js`. El resto de archivos es soporte de despliegue estático y PWA.

- Sin build, sin bundler, sin `npm install`, sin frameworks.
- Objetivo: desplegar tal cual en **Cloudflare Pages** (o GitHub Pages) como sitio estático.

## 2. Mapa de archivos

| Archivo | Rol |
|---|---|
| `index.html` | Markup: pantalla principal, drawer de ajustes y modales. Enlaza `app.css` en `<head>` y los `js/*.js` al final de `<body>`, en orden. Empieza con `<html class="booting">`. |
| `privacidad.html` | Política de privacidad estática (sin `app.css` ni dependencias), sincronizada con el tema claro/oscuro de la app y enlazada desde Ajustes. |
| `app.css` | Estilos: design tokens, layout y componentes. |
| `js/NN-*.js` | Lógica de la app, en 21 archivos (ver la tabla de abajo). |
| `tests/` | Pruebas en Node puro: unitarias (`tests/unit/`) y de humo en Chrome (`tests/smoke/`). |
| `sw.js` | Service Worker. |
| `manifest.json` | Manifiesto PWA. |
| `icon.svg` / `icon-*.png` / `apple-touch-icon.png` | Iconos. |
| `_headers` | Cabeceras de Cloudflare Pages. |
| `.well-known/assetlinks.json` | Digital Asset Links para verificar el dominio de la app Android TWA (`cl.edgardovasquez.pasoactivo`). |
| `README.md`, `MEMORY.md` | Documentación. |
| `LICENSE` | Licencia MIT (© 2026 Edgardo Vasquez). |
| `docs/` | Índice (`README.md`), `arquitectura.md` (interno), `despliegue.md` (publicación) y `spects/` (planes y checklists de tareas). |

### Dónde está cada cosa en `js/`

El número es el orden de carga. Cada archivo empieza con un encabezado que dice qué contiene y qué otros archivos usa.

| Archivo | Contenido |
|---|---|
| `01-datos.js` | `APP_VERSION`, `APP_CODE_FILES`, claves de almacenamiento, `PRESETS`, `STAGES`, `PHASE_TIPS`, `PHASE_GUIDE`, `VOICE_TIPS`, `state` por defecto, `stateLoaded` y variables de módulo. Sin DOM. |
| `02-dom.js` | `el`: referencias a los elementos del DOM. |
| `03-dispositivo.js` | Tema, pantalla completa, alto real del viewport (`syncViewportMetrics`), bloqueo de pantalla, audio de fondo, MediaSession y Wake Lock. |
| `04-pasos.js` | Contador de pasos (acelerómetro). |
| `05-voz.js` | Tonos, síntesis de voz, anuncios de fase y consejos hablados. |
| `06-plan.js` | `buildPlan`, segmentos, fases, rondas y guía del plan (`renderPlanGuide`). |
| `07-gps.js` | GPS, filtro de precisión, Haversine e hitos (`recordWaypoint`). |
| `08-almacen.js` | `saveState`/`loadState`, historial (`getHistory`, `saveHistoryList`, `HISTORY_MAX`), agua, `buildSessionEntry` y `saveSessionToHistory`. |
| `09-calorias.js` | Calorías (`computeSessionEffort`, `kcalFromVo2Min`). |
| `10-analisis.js` | Análisis (`buildSessionAnalysis`), exportación para IA (`buildAiExport`, `buildCoachPrompt`), CSV, GPX, `triggerDownload` y `copyText`. |
| `11-analytics.js` | Google Analytics con consentimiento (`loadAnalytics`, `trackEvent`). |
| `12-progreso.js` | Progresión: `sessionValidity`, registro de insignias y `computeProgress`. Sin DOM. |
| `13-progreso-ui.js` | `renderPresetGrid` y modal "¿Cómo te sentiste?" (`onSessionSaved`). |
| `14-render.js` | `render()`, anillos, autocierre, `toggleStartPause`, `finishWorkout`, `resetWorkout` y `jumpSegment`. |
| `15-edicion.js` | Editar sesión (`openHistEdit`, `saveHistEdit`). |
| `16-exportar.js` | Período a exportar, Historial JSON y Compartir IA. |
| `17-importar.js` | Importar registros (`parseImportData`, `importedSessionToEntry`, `mergeImportedSessions`). |
| `18-modales.js` | Modales de GPS y bienvenida, aviso de sesión, instalación PWA, aviso de actualización y `forceAppUpdate`. |
| `19-eventos.js` | Todos los listeners de la interfaz. |
| `20-arranque.js` | Arranque: `loadState`, sincroniza, pinta y quita `booting`. |
| `21-pwa.js` | Registro del Service Worker y banner de instalación (se ejecuta al cargar, después del arranque). |

## 3. Comandos

```bash
npx serve .                # servidor local en http://localhost:3000
python -m http.server 8080 # alternativa
```

Pruebas (Node puro, sin dependencias; ver `tests/`):

```bash
node tests/run.js           # unitarias: cargan js/ en un contexto vm de Node, sin navegador
node tests/smoke/correr.js  # de humo en Chrome sin ventana (Node >= 22; CHROME_PATH si no lo encuentra)
```

- Las unitarias corren en America/Santiago y ejecutan los archivos uno por uno: un `ReferenceError` al cargar indica que se rompió la regla de carga (§4, regla 10). Su DOM es un comodín, así que `run.js` comprueba aparte, como texto, que cada `getElementById` exista en `index.html` y que las tres listas de archivos coincidan.
- `tests/smoke/transicion.js` lee la versión anterior de la etiqueta git `v1.10.0` (`git show`): crea las etiquetas de cada versión (§10).
- Las de humo prueban a 360×640 una sesión, el historial, la progresión, el modo sin conexión y la transición del Service Worker desde la v1.10.0. Fallan ante cualquier error de consola.
- Si cambias el comportamiento, agrega o ajusta una prueba. No cambies las expectativas de una prueba solo para que pase.

## 4. Reglas duras (NO romper)

1. **Sin emojis en la UI.** Solo iconos **SVG** inline (`viewBox`, `stroke="currentColor"`, `aria-hidden="true"`).
2. **Sin atributos inline** (`onclick="..."`, `onchange="..."`). Todo se enlaza con `addEventListener`.
3. **Sin `Blob` ni `URL.createObjectURL` en el arranque.** Solo se permiten bajo demanda al exportar (CSV/JSON), y siempre con `URL.revokeObjectURL`.
4. **`try/catch` individual por API del navegador**: `localStorage`, `geolocation`, `speechSynthesis`, `AudioContext`, `wakeLock`, `mediaSession`, `serviceWorker`. Un permiso denegado **nunca** debe detener el cronómetro.
5. **Reloj absoluto**: el tiempo se calcula con `Date.now() - startTimestamp - totalPausedMs`. Nunca uses un contador incremental (`setInterval` solo refresca la UI, no mide).
6. **Layout a la altura real del viewport** sin scroll global ni desbordes horizontales en móvil. Usa `var(--app-h, 100dvh)` para alturas de pantalla completa y `max(…, env(safe-area-inset-bottom), var(--safe-bottom, 0px))` para el margen inferior. Ambas variables las mide `syncViewportMetrics()`. Respetar `env(safe-area-inset-*)`.
7. **Sin dependencias externas** (ni CDN, ni fuentes remotas, ni librerías). La app debe cargar 100 % offline.
   - **Única excepción, decidida por el usuario (2026-12-03):** Google Analytics 4 (`G-HQ7V2L86TR`, el mismo de edgardovasquez.cl), **solo con consentimiento**.
     - `state.analyticsConsent` es `false` por defecto y se activa con el interruptor de Ajustes.
     - `loadAnalytics()` inyecta el script solo si hay consentimiento y conexión. Ninguna función de la app puede depender de él.
     - `trackEvent()` no hace nada si no hay consentimiento.
     - **Nunca** envíes GPS, peso ni datos personales: solo eventos anónimos (nivel, duración, método).
     - Si quitas el consentimiento, `disableAnalytics()` activa el flag `ga-disable-*` y borra las cookies `_ga*`.
8. **Compatibilidad amplia**: el JS está escrito en estilo ES5 (`var`, funciones clásicas) dentro de `"use strict"`. Mantén ese estilo salvo que se acuerde lo contrario.
9. **Persistencia**: no renombres las claves `pasoactivo_v2_state`, `pasoactivo_v2_history` ni `pasoactivo_v2_progress` sin migración explícita desde la clave antigua.
10. **Regla de carga de `js/`**: los archivos son scripts clásicos que comparten el ámbito global, sin módulos ni envoltorio.
    - Lo que se ejecuta **al cargar** (listeners que pasan una función por nombre, llamadas, IIFE, inicializadores) solo puede usar nombres del **mismo archivo o de uno anterior**. Dentro de funciones se puede llamar a cualquier archivo.
    - Un nombre de un archivo posterior lanza `ReferenceError` y **los archivos siguientes se ejecutan igual**: la app queda a medias sin que se note.
    - Sin `defer` ni `async` en los `<script>`, y nada de markup después de ellos.
    - Un nombre global no puede coincidir con una propiedad de `window`, con `gtag` o `dataLayer`, ni con un `id` del HTML (la prueba de humo lo comprueba).
    - Una función nueva va en el archivo de su tema. Si la necesita un archivo anterior **al cargar**, va en el anterior.
    - Un archivo nuevo se suma a los `<script>` de `index.html`, a `APP_CODE_FILES` (`01-datos.js`) y a `PRECACHE` en `sw.js`, en el mismo orden.
    - `saveState()` no escribe hasta que `loadState()` corre (`stateLoaded`), y `<html class="booting">` bloquea los toques hasta el final del arranque. No los quites. `20-arranque.js` quita `booting` en un `finally`: si el arranque falla (por ejemplo, por un dato guardado corrupto), Ajustes > Forzar actualización sigue disponible.

## 5. Arquitectura interna (`index.html`, `app.css`, `js/`)

Bloques separados por comentarios de banner (`/* ===== ... ===== */`), en este orden:

Cada bloque está en su archivo: 1 y 2 en `app.css`, 3 en `index.html` y 4 en `js/` (ver la tabla de §2). Sin módulos ES ni compilación: son scripts clásicos (§4, regla 10).

1. **Design tokens** (`:root` y `body.light-theme`). Los colores de fase salen de `--accent-*`. No hardcodees colores nuevos sin token.
2. **Layout y componentes** (CSS).
3. **Markup** de pantalla principal, drawer de ajustes y modales.
4. **Script** (`js/`):
   - `PRESETS` (`lvl1`–`lvl6`, `int1`–`int6`, `custom`) — única fuente de verdad de los planes.
     - Las claves y los nombres de `lvl1`–`lvl6` no se cambian, porque el historial guarda el nombre.
     - `continuous: true` (Intermedio 3 a 6): `buildPlan()` no genera caminata. Con `totalRounds === 1`, `isRoundPhase()` es falso.
   - **Progresión** (ver `docs/arquitectura.md` §9c):
     - `STAGES`: la única tabla de etapas, sesiones y días mínimos.
     - `sessionValidity`: al menos 90 % del trote, sin `muy_duro` y sin `cerradaAlReabrir`. A medida nunca cuenta, y una sesión sin `analisis` no es válida.
     - `computeProgress` es una función pura.
     - El registro está en `pasoactivo_v2_progress` (`loadProgress`, `saveProgress`, `syncProgressFromHistory`, `removeSessionFromProgress`, `mergeProgressRegistry`).
     - Sincroniza al cargar, al guardar, al responder la sensación, al editar, al importar y al eliminar. Al eliminar, llama antes a `removeSessionFromProgress`.
     - Días con `toDateInputValue(id)` y `dayDiff` (`Date.UTC`), nunca sumando 86 400 000 ms a instantes locales.
     - Las claves `lvl*` e `int*` son claves del registro: no las renombres sin migración. El orden de `STAGES` define "superado por un nivel superior": una etapa nueva va al final.
     - Las insignias se recalculan desde los días. Cambiar los umbrales de `STAGES` o `PROGRESS_MIN_RUN_RATIO` cambia medallas ya ganadas: es un cambio visible y va al CHANGELOG.
     - El registro no se sobrescribe si su `version` es mayor que `PROGRESS_VERSION`, y conserva las claves de nivel que no conoce.
     - `#presetGrid` lo genera `renderPresetGrid()`. No pongas botones fijos en el HTML.
     - `onSessionSaved(id)` es el punto único tras guardar, en las dos rutas de cierre. Abre `#finishModal` a los 2,5 s; `state.feelingPendingId` (con `feelingMedalBefore`, `feelingHadDayBefore` y `feelingStageDoneBefore`) lo reabre tras una recarga si la sesión terminó hace menos de 12 h. La X, el fondo y Escape equivalen a Omitir. Antes de `syncProgressFromHistory()` captura el estado previo (medalla, día ya contado, etapa completa): comparar contra el registro ya sincronizado dice "ya entrenaste hoy" en falso. Limpia con `clearPendingFeeling()`.
     - Audio: dos `speak()` seguidos se cancelan. Si el giro de ida y vuelta (`TURN_ANNOUNCEMENT`) coincide con un cambio de fase, `render()` dice ambos en una sola locución; `speak(texto, {queue:true})` no cancela una locución reciente; `playTone` con frecuencia 0 es silencio.
     - Un autocierre más de 15 min después del fin teórico, o con más del 10 % del trote sin la app activa (`state.lastAliveTs`, `unobservedRunSec`), marca `cerradaAlReabrir`. Se confirma con la casilla del modal (vale también al Omitir) o en Editar sesión.
     - `trackEvent("nivel_superado")` solo se dispara cuando la insignia sube por esa sesión.
     - Editar la sensación no marca `editadoEn`.
   - `PHASE_TIPS` — consejos por tipo de fase; rotan cada **25 s** vía `getDynamicTip()`. En idle se muestra `PRE_SESSION_TIP`.
   - `PHASE_GUIDE` — qué hacer en cada tipo de fase (`name`, `say`, `why`). `phaseAnnouncement(seg)` arma la locución del cambio de fase. Solo trote y caminata nombran la ronda (`isRoundPhase(seg)`), en la voz, la pantalla, el bloqueo y MediaSession: la vuelta a la calma no es otra ronda, aunque su segmento guarde `round = totalRounds` para los hitos. `renderPlanGuide()` llena `#planModal`, que se abre con `#btnPlanGuide`.
   - `VOICE_TIPS` — un consejo hablado por fase vía `maybeSpeakVoiceTip()`, a los `VOICE_TIP_AT_SEC` (40 s) de la fase, solo si quedan más de 15 s. Rota por ronda. Se desactiva con `state.voiceTips = false` o con el sonido apagado.
   - `state` — objeto único de estado (ver `MEMORY.md` para el esquema).
   - Construcción de plan (`buildPlan`) → array `segments` + `totalDurationSec`.
   - Telemetría GPS + Haversine.
   - Persistencia (`saveState`, `loadState`, `saveSessionToHistory`).
   - Render (`render` cada 250 ms) y controles. Los anillos del reloj (`#ringTotal`, `#ringPhase`) se pintan con `setRing(circle, pctQueFalta)`. Su tamaño (`--ring-size` en `.clock-ring`) depende de `--app-h`: si agregas algo al escenario, revisa que no haya scroll a 360×640.
   - Audio, voz, Wake Lock y MediaSession.
   - Exportación CSV / JSON / portapapeles.
   - Calorías (`computeSessionEffort`, `getCurrentEffort`, `kcalFromVo2Min`, `updateKcalUi`). Es un cálculo **derivado** de los hitos y los `segments`, sin contador.
     - Los saltos guardan `fromSec`. Al reanudar, `lastCoords = null`.
     - `state.weightKg` vale `null` si no está configurado; nunca inventes un peso.
     - `state.finishedVo2Min` congela el esfuerzo al terminar.
   - Análisis y exportación para IA (`buildSessionAnalysis`, `buildAiExport`, `sessionReportText`, `shareExport`).
     - Cada entrada del historial guarda `plan` y `analisis`, con `version_esquema`. Si cambias los campos, sube `ANALYSIS_SCHEMA_VERSION` y actualiza `AI_EXPORT_DESCRIPTION`.
     - Para compartir se adjunta `.txt`, no `.json`: Chrome Android rechaza `.json` en la Web Share API.
     - Las exportaciones incluyen el peso (`weightKg`, `peso_kg`, `peso_actual_kg`) por decisión del usuario (2026-12-04). Sigue sin enviarse a Analytics.
     - Cada exportación para IA lleva un prompt de entrenador (`buildCoachPrompt()`), en el texto compartido y en `instrucciones_para_ia`. Los niveles salen de `PRESETS`.
       - Pide una respuesta apta para lector de voz: números en palabras, sin formato de reloj ni abreviaturas, sin tablas. Tiene 4 secciones: evaluación, comparativa, proyección y mejoras.
       - Al exportar **una** sesión, `previousSummaries(hist, index)` agrega `sesiones_anteriores_resumen`, con hasta 10 sesiones más antiguas, para que pueda comparar.
     - **Historial JSON** (`#btnDownloadHistory`) descarga y **Compartir IA** (`#btnShareAll`) comparte. Ambos usan `getSessionsForExport()`: el historial más la sesión en curso como entrada provisional (`buildCurrentSessionEntry()`, `id: "en_curso"`, sin mutar `state`). `buildSessionEntry()` es la constructora pura que también usa `saveSessionToHistory`.
       - Ambos abren antes `#exportRangeModal` para elegir el período. `filterSessionsByRange()` filtra por `id`, que es el instante de término en ms; la sesión en curso cuenta como de hoy. `runExportRange()` se ejecuta en el mismo toque, porque `navigator.share` exige un gesto del usuario. El JSON lleva `periodo`.
     - **Importar** (`#btnImportHistory` y el input oculto `#inpImportHistory`):
       - `parseImportText`: lee el JSON aunque el `.txt` traiga texto antes. Acepta `{ sesiones: [...] }`, un arreglo o una sola sesión.
       - `importedSessionToEntry`: convierte del formato de exportación (o del historial en bruto) al de historial. Los hitos pasan por `sanitizeWaypoint`, que conserva solo campos conocidos con su tipo.
       - `mergeImportedSessions`: deduplica por `id`, ignora `en_curso` y ordena por `id`. Al aplicar `HISTORY_MAX` **solo quita importadas**, nunca sesiones locales.
       - `sanitizeAnalysis` y `sanitizePlan` reconstruyen el análisis y el plan con campos tipados. Hay un tope de 2000 hitos y 200 KB por sesión.
       - `syncFinishedSessionWater` y `syncFinishedSessionKcal` buscan la sesión terminada por `id` (`findHistoryIndex`), porque una importada más reciente puede quedar en `list[0]`.
       - Solo agrega: nunca modifica una sesión existente. Marca: `importadoEn`.
       - **Si agregas un campo a `sessionForExport`, añádelo también a `importedSessionToEntry`**, o se perderá al importar.
     - **Edición post-entrenamiento** (`#histEditModal`, `openHistEdit`, `saveHistEdit`): agua, rellenos, `notas` (máximo 500) y distancia.
       - Guardar **relee** el historial y busca por `id`.
       - `applyDistanceEdit` solo ajusta la parte de las kcal con GPS válido (`a·Δd`). Con distancia original 0 no reparte nada.
       - Si es la sesión recién terminada, `syncEditedFinishedSession` alinea `state`. Si no, la botella o el peso volverían a escribir los valores viejos.
       - Marcas: `editadoEn` y `distanciaOriginalM`. Los hitos nunca se editan.
       - El campo de distancia muestra el valor redondeado a 10 m. Si el texto no cambió (`histEditDistInitial`), no es una edición.
     - Agua en 0 ml (`registrada: false`) significa solo que no hay registro; el prompt prohíbe tomarlo como prueba de que no hubo hidratación.
   - Contador de pasos (`#stageSteps`; también en `#lockMeta`):
     - `onDeviceMotion` detecta picos del módulo de `accelerationIncludingGravity`, con paso bajo α=0,25, media lenta α=0,02, umbral 1,1 m/s² e intervalo mínimo de 280 ms.
     - Solo cuenta con `status === "running"` y la pestaña visible.
     - `updateStepsUi()` (desde `render`) agrega el listener mientras corre y lo quita en pausa, idle o finished.
     - En iOS, `requestMotionPermission()` se llama en el toque de Iniciar o Reanudar.
     - Estado: `state.steps`, `state.stepsByType` y `state.stepsSensorOk`, que se reinician junto con `waypoints`. Historial: `steps` y `stepsByType` (`null` sin sensor). Exportación: `pasos` (`stepsForExport`, con cadencia). El importador también los lee.
     - Es una estimación: nunca inventes pasos sin sensor.
   - Botella de agua (`#btnWater` y modal `#waterModal`). No uses `prompt()`/`alert()`: toda entrada va en modales propios.
     - Un toque llama a `quickAddWater()`, que suma `waterMlPorToque`. Con la botella vacía, o si solo quedaba una parte, abre el modal con un aviso.
     - Una pulsación larga de 500 ms, el menú contextual o Shift+Enter llaman a `openWaterModal()`.
     - Mientras el modal está abierto, el botón ignora clicks. El fondo del modal solo lo cierra si la pulsación empezó en el fondo, para evitar el click fantasma de iOS.
     - Otras funciones: `registrarAgua(ml)` (devuelve los ml aplicados), `rellenarBotella()`, `getWaterRemaining()`, `setWaterTotal(ml)`, `normalizeWater()`, `resetWaterSession()`, `updateWaterUi()`, `parseMl()` (estricto) y `syncFinishedSessionWater()`.
     - `state.waterMlTotal`: capacidad en ml (50–5000, por defecto 500). Persiste entre sesiones.
     - `state.waterMlPorToque`: ml que suma un toque (10–1000, por defecto 100). Persiste entre sesiones.
     - `state.waterMlConsumidos`: total de ml bebidos en la sesión. Puede superar la capacidad.
     - `state.waterMlDesdeRelleno` y `state.waterRellenos`: lo bebido de la botella actual y el número de rellenos. El nivel es `getWaterRemaining()`.
     - Reinicio: el consumo vuelve a 0 al descartar una sesión activa, en la limpieza de una sesión abandonada y al iniciar tras una sesión terminada. En idle, Reiniciar lo conserva.
     - Lo que se registra en el estado `finished` actualiza la última entrada del historial.
     - El modal reutiliza los componentes del drawer (`cfg-section`, `custom-grid`, `export-row`, `btn-sec`, `progress-track`). No le crees estilos paralelos.

### Modelo de segmentos

Cada segmento es `{ type, label, startSec, endSec, round, totalRounds }` con `type ∈ {warmup, run, walk, cooldown}`. `getSegmentAt(elapsedSec)` resuelve la fase activa. Al cambiar de índice se registra `CAMBIO_FASE`.

### Modo A medida

El preset `custom` **no** genera calentamiento/enfriamiento: empieza en el primer bloque de trote. Es intencional (ver `MEMORY.md`).

## 6. PWA

- El Service Worker es **network-first para navegaciones/HTML y para el código (`app.css` y `js/*.js`)** y **cache-first para el resto de estáticos** (iconos, manifest). No lo cambies a cache-first global: dejaría a los usuarios atrapados en versiones viejas. Y no pases el código a cache-first: el HTML nuevo quedaría mezclado con código viejo.
- Si agregas otro archivo de código en `js/`, súmalo a `PRECACHE` (`sw.js`), a los `<script>` de `index.html` y a `APP_CODE_FILES` (`js/01-datos.js`, que usa `forceAppUpdate()`), en el mismo orden. `isAppCode` y `_headers` ya cubren `js/*`. Un archivo de código fuera de `js/` necesita además `isAppCode` y `_headers`.
- El SW nuevo **no** llama a `skipWaiting` hasta que la persona toca "Recargar": mientras tanto, el SW anterior sirve el HTML nuevo y el código que tenga en su caché. Después de publicar un cambio en `js/`, evita publicar otro que toque `js/` durante una semana, para no mezclar versiones. `tests/smoke/transicion.js` prueba ese paso.
- Al publicar cambios, **sube `CACHE_VERSION`** en `sw.js`.
- Rutas siempre **relativas** (`./`) para que funcione tanto en raíz de dominio como en subruta.
- **Ajustes > Forzar actualización** (`forceAppUpdate()`) sirve de escape para quien quede con una versión vieja. Confirma con dos toques y **comprueba la red antes de borrar nada**. Luego refresca la caché HTTP, desregistra el SW y borra solo las cachés `pasoactivo*`. Nunca toca `localStorage`. No le quites la comprobación de red: sin conexión, la app quedaría sin poder abrirse offline.

## 7. Checklist antes de dar algo por terminado

- [ ] `node tests/run.js` y `node tests/smoke/correr.js` pasan.
- [ ] Abre la app servida por HTTP local y completa una sesión corta (Nivel 1 o A medida).
- [ ] Verifica que el cronómetro sigue exacto tras cambiar de pestaña y volver.
- [ ] Prueba modo claro y oscuro; el `theme-color` debe cambiar.
- [ ] Prueba con GPS **denegado**: la sesión debe correr igual (sin distancia).
- [ ] Si tocaste `sw.js`, desregistra el SW o usa "Update on reload" en DevTools y confirma que carga sin red.
- [ ] Consola sin errores ni advertencias nuevas.
- [ ] Sin scroll vertical/horizontal en viewport 360×640.
- [ ] Documentación actualizada según el cambio (ver §11).

## 8. Despliegue

Cloudflare Pages: framework `None`, build command vacío, output directory `/`. Commit y push a `main` = despliegue. No añadas pasos de compilación sin justificarlo.

## 9. Commits (Conventional Commits 1.0.0)

Este repositorio sigue [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). El hook `.githooks/commit-msg` rechaza los mensajes que no cumplan el formato.

```
<tipo>(<ámbito opcional>)!: <descripción imperativa, ≤ 100 caracteres>

[cuerpo opcional]

[footer opcional: BREAKING CHANGE: ... / Refs: #123]
```

- **Tipos:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **Ámbitos sugeridos:** `pwa`, `gps`, `audio`, `timer`, `ui`, `storage`, `export`, `docs`, `icons`.
- **Breaking change:** `!` tras el tipo/ámbito **y** `BREAKING CHANGE:` en el footer.
- **Imperativo** y sin punto final: `fix(gps): descarta precisiones mayores a 55 m`.
- Línea en blanco obligatoria entre encabezado y cuerpo.
- Un commit = una intención. No reformatees bloques ajenos al cambio.

Activación del hook (una vez por clon):

```bash
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

No añadas `commitlint`, `husky` ni dependencias de Node: el validador es `scripts/commit-msg.js` (Node puro).

## 10. Versionado (SemVer)

Versión actual: ver el archivo `VERSION` (fuente de verdad).

Al publicar una versión:

1. Sube `VERSION`.
2. Sube `APP_VERSION` en `js/01-datos.js` (se muestra en Ajustes) y `CACHE_VERSION` en `sw.js`.
3. Añade la entrada correspondiente en `CHANGELOG.md` (Keep a Changelog).
4. Commit `chore(release): vX.Y.Z`.
5. Tag anotado: `git tag -a vX.Y.Z -m "vX.Y.Z"` y `git push --tags`.

| Cambio | Bump |
|---|---|
| Ruptura de compatibilidad (breaking, `!`) | **MAJOR** |
| Nueva funcionalidad (`feat`) | **MINOR** |
| Corrección o ajuste (`fix`, `docs`, `perf`, …) | **PATCH** |
| **Cada commit** (para forzar refresh PWA) | **PATCH** |

## 11. Documentación viva

La documentación forma parte del entregable. **No se acepta un cambio que deje la documentación desactualizada.** Índice y reglas completas: `docs/README.md`.

| Archivo | Responsabilidad |
|---|---|
| `README.md` | Lo que ve quien usa el proyecto: funcionalidades, niveles, uso local, despliegue. |
| `AGENTS.md` | Lo que necesita quien escribe código: reglas, estructura, comandos, chequeos. |
| `MEMORY.md` | Lo que no debe redescubrirse: decisiones, esquemas, errores resueltos, bitácora. |
| `docs/arquitectura.md` | Cómo funciona por dentro (flujos y diagramas Mermaid). |
| `docs/despliegue.md` | Cómo se publica y cómo se depura producción. |
| `CHANGELOG.md` | Qué cambió en cada versión. |

Reglas:

1. Actualiza el documento afectado **en el mismo commit/PR** que el cambio.
2. `MEMORY.md` es acumulativa: añade entradas fechadas (`AAAA-MM-DD`), no reescribas el historial.
3. No borres documentación sin migrar antes su contenido útil (así se retiró `RESUMEN.md` a `docs/`).
4. Usa enlaces relativos, tablas y bloques Mermaid; todo debe renderizar en GitHub.
5. Al cerrar una versión, verifica `VERSION`, `CHANGELOG.md` y que no queden secciones obsoletas.
6. Revisión completa mínima cada trimestre (o al cerrar versión): enlaces, tablas, pasos y capturas.

## 12. Trabajo por tareas (`docs/spects/`) y ciclo EGM

Para evitar pérdida de contexto, puntos ciegos y regresiones, todo trabajo no trivial sigue el ciclo **EGM (Elephant-Goldfish Model)** + registro en `docs/spects/`:

1. **Planificación y revisión previa con EGM (antes de desarrollar)**:
   - Crea o actualiza `docs/spects/AAAA-MM-DD-nombre.md` con el plan y su checklist de tareas (`- [ ] ...`).
   - Revisa el plan/especificación con un subagente **Goldfish** (sin contexto previo de la conversación) para detectar supuestos ocultos o casos borde antes de escribir código.
2. **Ejecución por tareas**:
   - Al iniciar una tarea, márcala como `[/]` (en progreso) y, **apenas termine**, márcala como `[x]` antes de pasar a la siguiente.
   - Si una sesión se interrumpe, el agente que retome debe leer primero el archivo activo en `docs/spects/` para continuar desde el último ítem completado.
3. **Auditoría final con EGM (al terminar el desarrollo)**:
   - Antes de dar por cerrado el trabajo, audita el código modificado con un subagente **Goldfish** sin contexto previo para verificar corrección, regresiones y posibles mejoras.




