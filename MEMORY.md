# MEMORY.md — Memoria técnica del proyecto

Registro persistente de decisiones, esquemas de datos y errores ya resueltos. Actualizar al tomar decisiones nuevas.

**Repo:** `paso-activo-web` · **Despliegue:** Cloudflare Pages (estático) · **Estado:** PWA publicable.

---

## 1. Decisiones de arquitectura

| Decisión | Motivo |
|---|---|
| **Sin build, scripts clásicos** (`index.html`, `app.css` y `js/NN-*.js`; hasta la v1.7 todo en `index.html`, hasta la v1.10.0 la lógica en `app.js`) | Despliegue sin build, cero dependencias, máxima portabilidad. |
| **ES5 + `"use strict"`** | Compatibilidad con navegadores móviles antiguos sin transpilador. |
| **Reloj absoluto** (`Date.now()`) | Los navegadores móviles congelan `setInterval` al bloquear la pantalla; un contador incremental se desfasa. |
| **Sin `Blob` al arranque** | Evita fallos en iOS/WebView y cumple la restricción del proyecto; solo se usa al exportar. |
| **`try/catch` por API** | Un permiso denegado (GPS, audio, wake lock) no debe romper el cronómetro. |
| **SW network-first para HTML** | Cache-first global dejaría a los usuarios clavados en una versión antigua de la app. |
| **Rutas relativas `./`** | Permite servir en raíz o en subruta (`/paso-activo-web/`). |
| **Iconos PNG generados con GDI+ (4x + reducción bicúbica)** | Dibujo nativo reproducible a tamaño exacto; el screenshot de Chrome headless imponía un ancho mínimo de ventana y recortaba los iconos pequeños. |

## 2. Claves de `localStorage`

### `pasoactivo_v2_state` — estado de la sesión en curso (objeto `state`)

```js
{
  preset, runMin, walkMin, rounds,          // plan (preset: lvl1..lvl6 | int1..int6 | custom)
  lightTheme, skipWarmup, roundTrip, keepBg, // preferencias
  status,                                    // "idle" | "running" | "paused" | "finished"
  startTimestamp, pausedAt, totalPausedMs,   // motor de tiempo absoluto
  lastAnnouncedSec, turnAnnounced,           // anti-repetición de avisos
  lastSegmentIndex,
  distanceMeters, lastCoords, gpsAccuracy, gpsStatus,
  waterMlTotal, waterMlConsumidos, waterMlPorToque, // botella de agua (capacidad y ml por toque persisten)
  waterMlDesdeRelleno, waterRellenos,       // nivel de la botella actual y nº de rellenos de la sesión
  waypoints: [],                             // hitos de la sesión
  finishedSessionId,                         // id de la entrada de historial de la última sesión terminada
  feelingPendingId, feelingMedalBefore,      // "¿Cómo te sentiste?" sin responder e insignia previa (v1.10.0)
  lastAliveTs                                // último instante con la app activa en la sesión (v1.10.0)
}
```

### `pasoactivo_v2_history` — últimas 60 sesiones (array, más reciente primero)

```js
{ id, date, startTime, endTime, preset, durationSec, distanceM, waypointsCount,
  plannedDurationSec, completedFull, waterMlConsumidos, waterMlTotal, waterRellenos, waypoints,
  plan: { ..., nivel_clave, trote_planificado_s },      // v1.10.0
  sensacion,                                           // "facil" | "justo" | "muy_duro" (opcional)
  cerradaAlReabrir, cierreTardioMin }                  // autocierre sin confirmar (opcional)
```

### `pasoactivo_v2_progress` — registro de insignias (v1.10.0)

```js
{ version: 1, niveles: { lvl3: { "2026-12-08": <id de la primera sesión válida de ese día> } } }
```

Sobrevive a la rotación del historial. El prefijo `v2` de las claves es histórico y no tiene relación con una versión 2.0 de la app. Si el JSON está dañado, se copia a `pasoactivo_v2_progress_bak`.

Se recorta a `HISTORY_MAX` (60) y se guarda con `saveHistoryList`, que ante `QuotaExceededError` descarta las sesiones más antiguas hasta que quepa la nueva. Antes el error se tragaba y la sesión se perdía en silencio.

## 3. Esquema de un `waypoint`

```js
{
  idx,          // 1..n
  event,        // INICIO | CAMBIO_FASE | PUNTO_RETORNO | PAUSA | REANUDAR |
                // SALTAR_SIGUIENTE | VOLVER_ANTERIOR | FIN_SESION
  phase,        // etiqueta del segmento o "FIN"
  round,        // número de ronda del segmento
  elapsedSec,   // segundos desde el inicio (descontando pausas)
  timestamp,    // ISO 8601
  lat, lng,     // null si no hay fix GPS
  accuracyM,    // precisión redondeada en metros (null si no hay)
  splitDistM,   // distancia desde el hito anterior
  cumDistM,     // distancia acumulada
  coordsDiferidasS // opcional, solo INICIO/REANUDAR: segundos entre el hito y
                   // el primer fix que completó sus coordenadas
}
```

**Exportación CSV** (cabecera exacta):
`idx,evento,fase,ronda,segundos_transcurridos,timestamp,latitud,longitud,precision_m,tramo_m,acumulado_m`

(El CSV del historial, distinto de este, termina en `,notas,sensacion`.)
Archivo: `pasoactivo_YYYY-MM-DD.csv`. El JSON exporta el objeto `state` completo.

## 4. Constantes relevantes

- Filtro GPS: se descartan fixes con `accuracy > 55 m`.
- Distancia: **Haversine** con `R = 6371000`.
- Consejos: rotan cada **25 s** desde el inicio de la fase. Consejo hablado: uno por fase a los 40 s (`VOICE_TIPS`).
- Cuenta atrás hablada: a los **10 s** restantes; pitidos en los últimos **3 s**.
- Aviso de ida y vuelta: en `totalDurationSec / 2`.
- Render: `setInterval(render, 250)` (solo UI).
- Historial: máx. **60** sesiones (`HISTORY_MAX`; eran 15 hasta 2026-12).
- Progresión: `PROGRESS_MIN_RUN_RATIO` = 0,9; cierre tardío `LATE_CLOSE_MS` = 15 min; trote no observado: más de 90 s sin latido (`ALIVE_GAP_MS`) y más del 10 % del trote.
- Modal "¿Cómo te sentiste?": a los 2,5 s; tras recargar se reabre solo si la sesión terminó hace menos de 12 h.

## 5. Errores históricos ya resueltos

1. **`Blob` en el arranque rompía la carga** → eliminado; el audio silencioso usa un `data:audio/wav;base64` fijo (`SILENT_WAV_URI`) y `Blob` queda solo en la descarga de exportaciones, con `revokeObjectURL` a 1 s.
2. **Desfase del cronómetro al desbloquear** → motor de tiempo absoluto + resincronización en `visibilitychange`, `pageshow` y `focus`.
3. **Preset personalizado recalculaba mal el calentamiento** → se decidió que `custom` **no** genera warmup/cooldown; empieza directo en el trote.
4. **Columnas desalineadas / desbordes en móvil** → layout a `100dvh` y grid ajustado.
5. **Iconos PNG recortados** → el primer método (screenshot de Chrome headless) imponía un ancho mínimo de ventana y cortaba el 192/180. Sustituido por dibujo nativo con GDI+ en `scripts/make-icons.ps1`, con verificación de márgenes iguales en los cuatro lados.

## 6. Verificaciones hechas en el código (2026-12-02)

- Claves de almacenamiento, presets, filtro de 55 m, Haversine, 25 s, límite de 15, aviso al 50 %: **confirmados**.
- `0` emojis (sin pares sustitutos) y `0` `onclick=` inline.
- `new Blob` / `createObjectURL`: solo en `triggerDownload` (exportaciones).

## 7. Trampas conocidas / pendientes

- **`sw.js` y `CACHE_VERSION`**: si cambias assets, sube la versión o los usuarios seguirán con la caché anterior.
- **`file://`**: el Service Worker y la instalación PWA no funcionan; hay que servir por HTTP(S).
- **GPS en segundo plano**: el navegador puede suspender `watchPosition` con la pantalla bloqueada. Mitigación actual: MediaSession + Wake Lock. Solución real: Capacitor.
- **`start_url`/`scope` relativos**: no añadir `<base>` ni rutas absolutas.
- **Renombrado**: el archivo original `PasoActivo — Intervalos & GPS.html` (guion largo + `&`) se movió a `index.html` porque el `&` y el guion tipográfico rompen URLs, despliegues y herramientas de línea de comandos.

## 8. Hoja de ruta

- [x] PWA: `manifest.json`, `sw.js`, iconos, `_headers`, `.nojekyll`.
- [x] Versionado SemVer 1.0.0 + Conventional Commits con hook local.
- [x] Documentación migrada de `RESUMEN.md` a `docs/` con índice.
- [ ] Verificación Lighthouse en producción (rendimiento, PWA, accesibilidad).
- [ ] Empaquetado Android con **Capacitor** (GPS en segundo plano + notificación persistente).
- [ ] Exportación GPX.
- [ ] Plan de carrera libre sin intervalos fijos.

## 9. Protocolo de actualización de la documentación

Regla de oro: **ningún cambio se cierra sin actualizar el documento que le corresponde**, en el mismo commit o PR.

| Documento | Se actualiza cuando… |
|---|---|
| `README.md` | Cambia algo visible para quien usa la app (funcionalidad, niveles, uso, despliegue básico). |
| `AGENTS.md` | Cambia una regla, convención, comando o el mapa de archivos. |
| `MEMORY.md` | Se toma una decisión, cambia un esquema de datos o se resuelve un bug. |
| `docs/arquitectura.md` | Cambia un flujo interno, el modelo de planes o la estrategia de caché. |
| `docs/despliegue.md` | Cambia el proceso de publicación, cabeceras o verificación. |
| `CHANGELOG.md` | Cada versión publicada (`[Unreleased]` mientras se trabaja). |
| `VERSION` | Al cerrar una versión (junto con `APP_VERSION` y `CACHE_VERSION`). |

Reglas:

1. **Acumulativo**: nunca se borra historial; se añade. Si algo deja de aplicar, se marca como obsoleto y se explica por qué.
2. **Migrar antes de borrar**: retirar un documento exige que su contenido útil viva antes en otro sitio.
3. **Fechas `AAAA-MM-DD`** en decisiones y bitácora.
4. **Enlaces relativos** y diagramas Mermaid (renderizan en GitHub).
5. **Revisión mínima trimestral** o al cerrar versión: enlaces, tablas, pasos y cifras.

## 10. Bitácora

Registro cronológico e inmutable. Las entradas nuevas van al final.

### 2026-12-02 — Formalización del repositorio

- Se crea el repositorio `paso-activo-web` y se renombra `PasoActivo — Intervalos & GPS.html` a `index.html` (guion tipográfico y `&` rompen URLs).
- Se añade la PWA: `manifest.json`, `sw.js` (network-first para HTML), iconos y `_headers`.
- Los iconos PNG se generan con `scripts/make-icons.ps1`; el método anterior (screenshot de Chrome headless) recortaba el 192/180.
- Se adopta Conventional Commits 1.0.0 con `scripts/commit-msg.js` y `.githooks/commit-msg`, sin dependencias.
- `RESUMEN.md` se sustituye por `docs/arquitectura.md` y `docs/despliegue.md`, con índice en `docs/README.md`.
- Versión inicial **1.0.0**; `APP_VERSION` visible en Ajustes.


### 2026-12-02 - PWA install, confeti y hardening (1.0.1–1.1.0)

- Se añade botón de pantalla completa, bloqueo de orientación vertical y capa de bloqueo de pantalla durante la sesión.
- Se añaden interruptores de sonido/voz y vibración con botones de prueba; fanfarria de éxito y vibración al finalizar.
- Se corrige persistencia de hitos (se guardan al registrarse) y el SW solo cachea respuestas HTTP correctas.
- Se añade celebración con confeti (120 piezas, animación CSS, sin dependencias) al completar el entrenamiento (1.0.2).
- Se implementa banner de instalación PWA (eforeinstallprompt + instrucciones iOS) y banner de actualización del SW (1.1.0).

## 11. Deuda técnica

Registro de mejoras pendientes con impacto técnico o de producto. No borrar entradas: al resolver, completar Fecha de cierre y anotar la resolución.

| ID | Deuda | Criticidad | Fecha de creación | Fecha de cierre | Estado | Notas |
|---|---|---|---|---|---|---|
| DT-001 | Pantalla de bienvenida para usuarios nuevos | Media | 2026-12-02 | 2026-12-02 | Cerrada | Modal de bienvenida en primer ingreso, con botón "Ver bienvenida" en Ajustes. Clave `pasoactivo_v2_welcome_seen` en localStorage. |

### 2026-12-02 - Bienvenida y usabilidad del sidebar (1.2.0)

- Se implementa DT-001: modal de bienvenida en primer ingreso, omisible y reabrible desde Ajustes.
- Se añade indicador "Desliza para ver más" en el sidebar cuando hay contenido oculto por scroll.

### 2026-12-03 — Mejoras tras pruebas en terreno (1.3.0)

- **Audio y voz**: `AudioContext` compartido, onda `triangle` y ganancia `0.85` en `playTone()`/`playSuccess()` para superar el volumen de música; `speak()` evita encolar cuando `document.hidden` y ejecuta `resume()` en primer plano.
- **Vibración**: patrones hápticos reforzados en inicio, pausa, reanudación, bloqueo y cambios de fase.
- **UX en movimiento**: botón de bloqueo grande (`#btnStageLock`) en `timer-stage` y botón **Terminar** (`#btnFinish`) con confirmación en dos toques para guardar sesiones finalizadas antes de tiempo.
- **Historial**: se registran y muestran `startTime` y `endTime` (`HH:MM`).
- **GPS en segundo plano**: se reemplaza el filtro fijo `d <= 250 m` por un umbral dinámico basado en el tiempo entre lecturas (`Math.max(250, 50 + dtSec * 12)`) y se añade `computeWaypointDistanceM()` como respaldo al cerrar/guardar sesión.

### 2026-12-03 — Flujo de trabajo por tareas y checklists (`docs/spects/`)

- Se adopta el trabajo por tareas registradas en `docs/spects/AAAA-MM-DD-nombre.md` antes de implementar, marcando cada paso (`[/]` / `[x]`) al completarse para permitir reanudación ante interrupciones o relevo entre agentes.
- Se establece como obligatorio el ciclo **EGM (Elephant-Goldfish Model)**: revisión previa del plan con subagente sin contexto antes de desarrollar, y auditoría final del código con subagente sin contexto al terminar.
- Se documenta la regla en `AGENTS.md` (§12), `docs/spects/README.md` y `docs/README.md`, y se crea el primer plan/checklist en `docs/spects/2026-12-03-mejoras-egm.md`.

### 2026-12-03 — Corrección de la botella de agua

- La primera implementación tenía el indicador en `position: fixed; z-index: 1000` (quedaba **sobre la pantalla de bloqueo OLED**, z-index 300), icono de "descarga" con SVG mal cerrado, `parseInt` sin validar (`NaN` es `typeof "number"` y corrompía el estado), etiqueta fija en "500 ml", consumo que se acumulaba entre sesiones y reutilizaba el aviso "Sesión guardada".
- Ahora es `<button id="btnWater">` con posición absoluta dentro de `timer-stage` (esquina superior derecha) **Comportamiento decidido por el usuario: toque corto = suma `state.waterMlPorToque` (por defecto 100 ml, rango 10–1000); pulsación larga (500 ms) = abre el modal propio `#waterModal`.** Teclado: Enter suma y Shift+Enter abre el modal; el menú contextual también lo abre. Con la botella vacía, el toque abre el modal con un aviso. **No usar `prompt()`/`alert()`**: el usuario los rechazó porque rompen la experiencia. Accesos rápidos del modal: +50/+100/+200/+500 ml (elegidos por el usuario). Los accesos rápidos y Sumar/Restar cierran el modal; Guardar ajustes lo deja abierto.
- La etiqueta del botón muestra solo lo bebido (`250 ml`): con `consumido/total` chocaba con la píldora de fase en 320 px. La capacidad va en el `title` y en el modal.
- Los campos del modal usan `font-size: 1rem` para evitar el zoom automático de iOS al enfocarlos.
- `normalizeWater()` se ejecuta tras `loadState()` y sanea valores antiguos o inválidos. `waterMlConsumidos` vuelve a 0 en `resetWorkout()`, en la limpieza de sesión abandonada y al iniciar tras una sesión `finished`. **En `idle` se conserva** lo registrado antes de pulsar INICIAR.
- El historial guarda `waterMlConsumidos`, `waterMlTotal` y `waterRellenos`.
- El botón de desbloqueo (`.lock-unlock`) usa el mismo diseño de píldora que `.stage-lock-btn` (preferencia del usuario). El candado y el texto llevan `z-index: 1` para quedar sobre `.lock-fill`, y la fuente usa `clamp()` para caber en una línea a 320 px.
- **Rellenos (decisión del usuario):** `waterMlConsumidos` es el total bebido en la sesión y **no** tiene tope en la capacidad. El nivel de la botella es `waterMlTotal - waterMlDesdeRelleno`. Lo que se suma se limita a lo que queda en la botella; Restar descuenta del total y del nivel. `rellenarBotella()` pone `waterMlDesdeRelleno = 0` y suma 1 a `waterRellenos`. Si la botella está vacía, el toque abre el modal con "Rellenar botella" destacado.
- **Trampa de migración:** `loadState()` solo copia las claves que ya existen en `state`, así que una clave nueva conserva su valor inicial. Por eso `waterMlDesdeRelleno` arranca en `null`: con `0`, los estados antiguos aparecerían con la botella llena. `normalizeWater()` deriva el valor desde `waterMlConsumidos`.
- **Diseño del modal:** usa los componentes del drawer (`cfg-section`/`cfg-label`, `custom-grid`/`custom-field`, `export-row`, `btn-sec`, `progress-track`), a pedido del usuario, para que no se vea distinto del resto de la app. No crear estilos propios para controles que ya existen.
- **Auditoría EGM (2026-12-03), problemas corregidos:**
  - En iOS, la suelta de la pulsación larga llegaba como click al fondo del modal recién abierto y lo cerraba. Ahora el fondo solo cierra si la pulsación empezó en él (`waterOverlayPressed`).
  - Una bandera con temporizador de 700 ms dejaba sumar agua si se mantenía el dedo más de 1,2 s o si el menú contextual de Android se adelantaba al temporizador. Ahora el botón ignora clicks mientras el modal está abierto.
  - Los recortes por botella vacía ahora muestran el aviso "Se sumaron X ml: la botella quedó vacía".
  - Reducir y restaurar la capacidad ya no pierde el nivel: `waterMlDesdeRelleno` no se acota a la capacidad y `getWaterRemaining()` acota a 0.
  - `parseMl` es estricto y rechaza "150ml".
  - En idle, Reiniciar no borra el agua; antes la borraba con un solo toque y sin confirmación.
  - El agua registrada tras terminar actualiza la última entrada del historial.
  - El resumen copiable incluye el agua.
  - El `aria-label` del botón ahora incluye las cifras.

### 2026-12-03 — Botones inferiores ocultos bajo la barra de Android al arrancar

- **Síntoma (reportado por el usuario):** solo al abrir la app, la fila inferior de botones quedaba bajo la barra de navegación de Android. Entrar y salir de pantalla completa lo corregía y no volvía a pasar en esa sesión.
- **Causa probable:** `100dvh` y/o `env(safe-area-inset-bottom)` (con `viewport-fit=cover`) se calculan antes de que se asienten las barras del sistema, y el navegador no los recalcula hasta un cambio forzado del viewport. No se reprodujo en un dispositivo; solo se simuló en emulación.
- **Solución:** `syncViewportMetrics()` fija `--app-h` (desde `window.innerHeight`, que no cambia con el teclado) y `--safe-bottom`. Este último se mide con una sonda `.safe-area-probe` cuya expresión `env()` se alterna para forzar su reevaluación. Se vuelve a medir a los 150/600/1500/3000 ms, en el primer toque, y en `resize`, `orientationchange`, `pageshow`, `visibilitychange`, `fullscreenchange` y `visualViewport` resize. El CSS usa `var(--app-h, 100dvh)` y `max(…, env(…), var(--safe-bottom, 0px))`, así que sin JS se comporta como antes.
- **Pendiente:** confirmarlo en el dispositivo Android del usuario. Si persiste, el siguiente paso es comprobar si el problema es la altura o el inset, mostrando `innerHeight` y `--safe-bottom` en pantalla.

### 2026-12-03 — Forzar actualización de la PWA desde Ajustes

- **Petición del usuario:** una recarga forzada de la PWA en la configuración.
- `#btnForceUpdate`, en `drawer-tools`, confirma con dos toques (clase `danger-arm`). Luego `forceAppUpdate()`:
  1. comprueba la red con `fetch("./sw.js?check=…", {cache:"no-store"})` y, si falla, no toca nada;
  2. refresca la caché HTTP (`fetch(u, {cache:"reload"})`);
  3. desregistra el SW;
  4. borra las cachés `pasoactivo*`;
  5. recarga la página.
- **Hallazgo al probarlo:** el navegador de pruebas acumulaba las cachés v1.3.0–v1.4.2 porque la versión nueva quedaba en espera (`waiting`) y nunca se activaba, ya que el SW no llama a `skipWaiting()` sin la acción del usuario. Tras forzar la actualización quedó solo la caché vigente.
- **Limpieza:** los manejadores de `btnPwaInstallClose`, `btnPwaUpdateClose`, `btnPwaUpdate`, `btnCloseIosInstall` y del overlay de `gpsModal` estaban duplicados (bloque pegado dos veces). Se eliminó la segunda copia.

### 2026-12-03 — Campo "Ritmo" duplicado en la telemetría

- El commit `7cb8367` duplicó el bloque "Ritmo" de `.telemetry-bar` con el mismo `id="telePace"`. `getElementById` solo devuelve el primero, así que el segundo quedaba fijo en `--:--` y, como la rejilla es de 4 columnas, ocupaba una segunda fila. Se eliminó el duplicado. Lección: tras pegar markup, buscar ids repetidos.

### 2026-12-03 — Calorías, análisis procesado y compartir para IA

- **Decisión del usuario:** método recomendado (ACSM por velocidad GPS, MET por tiempo como respaldo). Las exportaciones deben llevar **toda la información procesada**, porque el usuario se las entrega a un agente de IA, y debe poder compartirlas directamente (WhatsApp, Gemini...).
- **La revisión Goldfish previa evitó errores serios:** el primer diseño contaba la pausa si se saltaba una fase estando pausado, contaba dos veces el tiempo con los `CAMBIO_FASE` de recuperación tras un bloqueo y calculaba la validez GPS por tipo para toda la sesión, de modo que un corte de GPS bajaba las kcal. Diseño final en `docs/spects/2026-12-03-calorias.md` §3.
- Verificado a mano con 4 escenarios a 70 kg: sin GPS = 40, con GPS = 42, pausa con salto = 16 y recuperación tras bloqueo = 38 kcal. Coinciden con la app.
- **Trampa:** en `elapsedSec` los hitos guardan la **posición en el plan**, no el tiempo real. Los saltos la mueven y `durationSec` del historial incluye lo saltado. `analisis.tiempo_activo_s` es el tiempo real.
- **Trampa:** Chrome Android no permite compartir archivos `.json` con `navigator.share`; se adjunta `.txt` con el JSON dentro.
- **Trampa de edición:** un `"\n"` dentro de un literal de Python acabó como salto de línea real dentro de un string JS y rompió todo el script. Tras editar `index.html` por script, validar con `node --check` sobre el `<script>` extraído.
- ~~El historial guarda como máximo 15 sesiones~~. Ahora son 60: ver la entrada "Límite del historial a 60".
- **Auditoría final de calorías:**
  - `syncFinishedSessionWater`/`syncFinishedSessionKcal` ahora verifican `list[0].id === state.finishedSessionId`. Antes, si se eliminaba esa entrada, pisaban la sesión anterior.
  - Privacidad: el JSON omite `weightKg`, pero el peso puede deducirse de `kcal_estimadas` y `esfuerzo_vo2_ml_kg`. Se acepta, porque es el propio usuario quien exporta.

### 2026-12-03 — Google Analytics con consentimiento

- **Petición del usuario:** asociar el GA de edgardovasquez.cl para tener seguimiento. Se le presentaron las opciones porque choca con AGENTS regla 7 y con la promesa de privacidad. **Eligió GA4 con consentimiento** (interruptor en Ajustes, desactivado por defecto).
- **ID:** `G-HQ7V2L86TR`, tomado del HTML público de edgardovasquez.cl.
- **Eventos:** `entrenamiento_iniciado {nivel}`, `entrenamiento_terminado {nivel, completado, minutos_activos, metodo_kcal}`, `compartir_registro {con_adjunto}`. Configuración con `allow_google_signals:false` y `allow_ad_personalization_signals:false`.
- **Verificado:** sin consentimiento no se inyecta ningún script. Con consentimiento carga gtag y crea las cookies `_ga`. Al desactivarlo, `ga-disable-*` = true y las cookies se borran. La prueba local envió una vista real desde `localhost` a la propiedad: conviene filtrar `localhost` en GA.
- **Pendiente legal (no resuelto por el agente):** la Ley 21.719 de datos personales de Chile entra en vigencia en diciembre de 2026. El consentimiento explícito va en esa dirección, pero el usuario debería revisar si necesita un texto de política de privacidad.

### 2026-12-03 — Límite del historial a 60 sesiones

- **Decisión del usuario:** 60 sesiones, es decir, 2 diarias durante un mes.
- **Tamaños medidos:** ~2,4 KB una sesión corta de prueba; ~7 KB estimados para un Nivel 1 completo (≈ 420 KB por 60 sesiones); ~30 KB el peor caso (plan A medida de 50 rondas). El límite de `localStorage` es de unos 5 MB.
- El modal de historial muestra "N de 60" y, desde 55, un aviso para exportar.
- `requestPersistentStorage()` pide `navigator.storage.persist()` al arrancar para reducir el riesgo de que el navegador borre los datos.
- **Recordatorio:** en iOS, si se usa desde Safari **sin instalar**, el sistema borra los datos tras 7 días sin uso. Instalada en la pantalla de inicio no ocurre.
- Verificado:
  - con 60 sesiones, la 61 entra primera y se descarta la más antigua;
  - con el almacenamiento lleno simulado, la sesión nueva se guarda descartando las más antiguas.


### 2026-12-04 — Coordenadas diferidas en INICIO y REANUDAR

- **Origen:** un agente externo que analizó `pasoactivo_2026-12-03.json` vio `lat`/`lng` en `null` en los hitos INICIO (#1) y REANUDAR (#5).
- **Causa:** ambos botones vacían `state.lastCoords` (para no sumar el trayecto de la pausa) y registran el hito en el mismo instante, antes de que llegue el primer fix. La distancia no se veía afectada.
- **Solución:** `backfillAnchorWaypoint()` en `handleGeoPosition`. Si el último hito es INICIO o REANUDAR sin coordenadas y el primer fix válido (≤ 55 m) llega entre 5 s antes y 30 s después del hito, completa `lat`, `lng`, `accuracyM` y añade `coordsDiferidasS`. Si ya se registró otro hito (p. ej. una pausa inmediata), no toca nada.
- `distanceMeters` no cambia. `computeWaypointDistanceM` gana el tramo desde el punto de partida, pero `distanceMeters` sigue siendo el máximo de ambos.

### 2026-12-04 — Consejos por voz y de respiración

- **Origen:** tras una sesión de Nivel 2, el usuario notó la boca y la garganta secas. Un agente externo sugirió beber agua antes de salir y respirar por la nariz. El usuario pidió sumar esas ideas a los consejos y decir algunos en voz alta.
- **Diseño:** un único consejo hablado por fase, a los 40 s (ventana de 5 s para no hablar tarde al volver de segundo plano), solo si quedan más de 15 s. Así nunca coincide con el aviso de cambio de fase ni con "Diez segundos". Rota por `seg.round`: usar el índice del segmento repetía siempre el mismo consejo, porque trote y caminata se alternan.
- `lastVoiceTipSegIdx` vive en memoria, no en `state`. Tras recargar puede repetirse el consejo de la fase en curso dentro de la ventana; se acepta.
- **Distancia por hitos:** como REANUDAR ahora tiene coordenadas, `computeWaypointDistanceM` ya no suma el tramo PAUSA -> REANUDAR (lo recorrido en pausa). Lo detectó la auditoría Goldfish del cambio de coordenadas diferidas.
- **Auditoría Goldfish de los consejos por voz:**
  - Si se reanudaba entre los 40 y 45 s de fase, el consejo anulaba el temporizador de "Reanudando". Ahora `maybeSpeakVoiceTip` espera 2,5 s desde el último `speak()` (`lastSpeakRequestTs`) y reintenta dentro de la ventana.
  - La cadena de distancia se corta en REANUDAR **aunque no tenga coordenadas**. Antes, si no llegaba fix en 30 s, se sumaba PAUSA -> siguiente hito.

### 2026-12-04 — Prompt de entrenador y peso en las exportaciones

- **Petición del usuario:** al compartir el JSON, la IA respondía poco. Quiere un prompt base que pida análisis, recomendaciones y cómo seguir.
- `buildCoachPrompt(n)` arma el prompt: variante de una sesión (análisis por ronda) o de historial (evolución). Va al inicio del texto compartido y en `instrucciones_para_ia` del JSON, para que funcione aunque solo se suba el archivo.
- **Decisión del usuario (revierte la de 2026-12-03):** las exportaciones **incluyen el peso**, junto con las calorías y el agua. El historial guarda `weightKg` por sesión desde la v1.6.0; las sesiones anteriores exportan `peso_kg: null` y se usa `peso_actual_kg` como referencia. Analytics sigue sin recibirlo.
- **Agua:** el usuario aclaró que 0 ml no es criterio de verdad: no anotar es una posibilidad, no una certeza. Por eso el campo es `registrada` (hecho verificable) y el prompt pide no concluir nada de un 0 y preguntar si importa.

### 2026-12-08 — Historial JSON, edición de sesiones y prompt para voz (v1.8.0)

- **Petición del usuario**, redactada con otra IA:
  - Descarga directa del historial, porque en Android la hoja de compartir no guarda en Descargas y Gemini abre siempre un chat nuevo.
  - Editar el agua, las notas y la distancia después de entrenar.
  - Un prompt apto para lector de voz con 4 secciones obligatorias.
- **La revisión Goldfish previa cambió el diseño:**
  - **Linealidad:** la idea de recalcular las kcal de cada fase con su velocidad media era incorrecta, porque cada intervalo elige su coeficiente ACSM y los que no tienen GPS válido usan MET. Ahora solo se ajusta a·Δd en la fracción con GPS válido (`segundos_con_gps_valido / segundos`). Con la misma distancia, las kcal no cambian. Con distancia original 0 no se inventa reparto.
  - **Carrera de datos:** guardar relee el historial y busca por id, porque una sesión puede terminar con el modal abierto.
  - **Sesión recién terminada:** sin `syncEditedFinishedSession`, `syncFinishedSessionWater` y `syncFinishedSessionKcal` volverían a escribir el agua y las kcal viejas.
- **Verificado en Node** con 14 casos: editar de 1000 a 1889 m da las mismas kcal que una sesión medida con 1889 m; volver a la distancia original limpia la marca; sin peso guardado, las kcal se escalan en vez de borrarse; el CSV neutraliza fórmulas.
- **Trampa:** los hitos (`cumDistM`) nunca se editan. Tras corregir la distancia, el JSON tiene hitos y análisis distintos a propósito, y `AI_EXPORT_DESCRIPTION` lo explica.
- **Auditoría Goldfish final:** guardar solo el agua o las notas cambiaba la distancia, porque el campo redondea a 2 decimales y 1894 m volvía como 1890. Se corrigió comparando con el texto mostrado al abrir (`histEditDistInitial`).
- **Período al exportar (petición posterior del mismo día):**
  - El usuario quiere elegir cuánto enviar si el historial es grande. **Decisión:** preguntar siempre, con "Todo el historial" preseleccionado (un toque extra).
  - Opciones: hoy, 7 días, 30 días o un rango de fechas. Los días cuentan desde las 00:00 locales.
  - Antes de confirmar se ven el número de sesiones y el peso en KB.
  - Verificado en Node con 8 casos: bordes de medianoche, rango invertido, rango incompleto y sesión en curso.
- **Trampa (cambio de hora):** los límites de día **no** se calculan con múltiplos de 24 h. En Chile el cambio de hora ocurre a medianoche, así que un día dura 23 o 25 h. Usar `addLocalDays(ts, n)` (aritmética de calendario). Verificado con `TZ=America/Santiago` alrededor del 2026-09-06.

### 2026-12-08 — Guía del plan y anuncios de fase claros

- **Origen:** tras una sesión completa, el usuario oyó "vuelta a la calma" y no supo si debía trotar o caminar.
- **Causa doble:**
  - El anuncio solo nombraba la fase.
  - El segmento de enfriamiento tiene `round = totalRounds`, así que la voz decía "Ronda 4 de 4. vuelta a la calma", como si fuera otra ronda de trote.
- **Solución:**
  - `PHASE_GUIDE` y `phaseAnnouncement()`: la voz dice nombre, duración y qué hacer.
  - La ronda solo se nombra en trote y caminata.
  - Botón **Plan** (`#btnPlanGuide`), arriba a la izquierda y simétrico a la botella, que abre `#planModal` con las etapas del plan elegido y resalta la que está en curso.
- **Auditoría Goldfish de la guía:**
  - "Ronda N de N" en la vuelta a la calma seguía en pantalla, en el bloqueo y en MediaSession. Se unificó con `isRoundPhase()`.
  - `jumpSegment` no anunciaba la fase, porque fija `lastSegmentIndex`. Ahora habla al saltar con la sesión corriendo.
  - En fases de menos de 20 s se dice un anuncio corto. "Diez segundos" se omite si hubo otra locución en los 7 s anteriores.
  - La guía abierta se refresca al cambiar de fase.
  - `.stage-head` deja 50 px a cada lado para los botones de las esquinas.

### 2026-12-08 — Importar registros

- **Petición del usuario:** en el PC de desarrollo no hay sesiones reales; solo se generan al correr con el teléfono. Necesita traerlas para desarrollar y probar.
- **Decisión:** se importa el mismo formato que la app exporta, para no crear otro, y se convierte de vuelta al de historial. Verificado en Node con un viaje de ida y vuelta: todos los campos de la entrada se conservan.
- **Seguridad:** el archivo se trata como no confiable.
  - Los hitos se reconstruyen campo a campo con su tipo: una `lat` no numérica pasa a `null` y no puede inyectarse en el enlace del mapa.
  - `event` y `phase` se limpian para el CSV.
  - Las notas siguen mostrándose con `textContent`.
- La sesión en curso (`en_curso`) no se importa porque es provisional. Una sesión que ya existe no se toca.
- **Auditoría Goldfish de la importación:**
  - **Límite:** recortar a 60 por fecha borraba sesiones locales y el mensaje contaba como importadas las que se descartaban. Ahora solo quedan fuera importadas y se informa "no cupieron".
  - **Sesión terminada:** las sincronizaciones asumían que era `list[0]`. Ahora la buscan por id.
  - **Análisis y plan sin validar:** un `null` en `fases` rompía la exportación de las sesiones más antiguas. Ahora se reconstruyen con campos tipados.
  - **Tamaño:** hay tope de 2000 hitos y 200 KB por sesión.
  - **Otros:** `try/catch` en `onload` y el `timestamp` del GPX escapado.
  - Verificado en Node con 12 casos.

### 2026-12-08 — Contador de pasos

- **Petición del usuario:** un contador de pasos bajo "Bloquear pantalla", visible también en el bloqueo de la app.
- **Límite de la web:** no hay podómetro del sistema. Se usa `DeviceMotionEvent` con detección de picos, y el navegador **no entrega el sensor con la pantalla apagada**: el bloqueo propio de la app (pantalla encendida) es la forma de contar toda la sesión.
- **iOS:** exige `DeviceMotionEvent.requestPermission()` dentro de un gesto. Por eso se llama en Iniciar y Reanudar.
- **Verificado en Node** con señal simulada a 60 Hz:
  - caminar a 120 pasos/min da 119;
  - trotar a 168 pasos/min da 168;
  - quieto con ruido da 0;
  - en pausa o con la pestaña oculta da 0.
- **Pendiente:** calibrar el umbral (1,1 m/s²) con datos reales del teléfono en el bolsillo, en la mano y en un brazalete. Si cuenta de más o de menos, ese es el parámetro.
- **Auditoría Goldfish de pasos:** sin bugs graves. Se agregó lo siguiente:
  - `stepDet.pending` y `stepDet.denied`, para no mostrar "sin sensor" mientras el diálogo de permiso está abierto y distinguir un permiso denegado.
  - En iOS, una sesión restaurada tras recargar (sin gesto) dice "pausa y reanuda para activarlos".
  - El filtro se reinicia con la pestaña oculta.

### 2026-12-08 — Separación en index.html, app.css y app.js

- **Decisión del usuario:** separar HTML, CSS y JS, sin pasar a React. El usuario descartó React porque el proyecto prohíbe compilación y dependencias, y los bugs que aparecieron eran de lógica.
- **Cómo se hizo:** el corte fue mecánico, solo se quitó una sangría de 4 espacios. Se verificó que el contenido reconstruido coincide con el original. `app.js` sigue siendo un script clásico al final de `<body>` y arranca en `DOMContentLoaded`.
- **Trampa evitada:** con cache-first, el HTML nuevo (network-first) se habría mezclado con un `app.js` viejo de la caché. Por eso `app.js` y `app.css` son network-first en `sw.js` (`isAppCode`) y tienen `must-revalidate` en `_headers`.
- **Verificado en Chrome sin ventana a 360×640:** la prueba de humo completa, el precache de los dos archivos y la recarga sin conexión desde el SW, sin errores de consola. Las pruebas en Node también pasan.

### 2026-12-08 — Cronómetro global bajo el reloj

- **Petición del usuario:** ver, bajo el reloj principal, cuánto tiempo lleva y cuánto le falta de la sesión completa.
- **Por qué el usuario no lo veía:** ya existía, pero abajo y en 0,72 rem sobre la barra de progreso.
- **Solución:** se movió a `.clock-total`, bajo `#clockDigits`, sin duplicarlo. Conserva los ids `#elapsedLabel` y `#remainingLabel`.
- **Verificado a 360×640:** sin scroll y cabe en el ancho.
- **Versión:** el cronómetro global llegó en un commit posterior a la v1.8.0 y se publica como **v1.9.0** (MINOR, por ser `feat`).

### 2026-12-08 — Botón Importar (v1.9.1, publicado dentro de v1.10.0)

- **Problema:** el botón estaba pegado a la primera tarjeta del historial y usaba el icono de "subir": una flecha que sale de la bandeja, que se lee al revés junto a las descargas.
- **Solución:** una flecha que entra en una caja, `margin-bottom: 14px` y borde punteado.
- **Trampa al probar:** `python -m http.server` no envía `Cache-Control`, así que Chrome aplica su caché heurística y muestra CSS y HTML viejos. Para comparar el antes y el después, hay que usar un perfil limpio. En producción, `_headers` lo evita.

### 2026-12-08 — Anillos de progreso del reloj (v1.10.0)

- **Petición del usuario:** "una línea en forma de rueda que va aumentando o reduciendo": un anillo para el total de la sesión y otro para la fase.
- **Implementación:** un SVG con dos `<circle>` con `pathLength="100"`, girado -90°.
  - `setRing(circle, pctQueFalta)` ajusta `stroke-dashoffset`. Si el porcentaje llega a 0, oculta el trazo, porque con extremos redondeados quedaría un punto.
  - Sin transición CSS: el refresco de 250 ms ya se ve fluido, y una transición haría que el anillo diera la vuelta hacia atrás al cambiar de fase.
- **Tamaño:** `--ring-size: min(clamp(150px, calc(var(--app-h, 100dvh) - 470px), 290px), 78vw)` y los dígitos a `0.22 × --ring-size`.
  - A 360×640 mide 170 px y cabe sin scroll.
  - Si se agrega algo al escenario, hay que restar su alto del valor 470.
- **Barra lineal eliminada:** repetía la información del anillo exterior. `.progress-track` y `.progress-fill` siguen existiendo porque los usa el modal de la botella.
- **Pasos:** Chrome de escritorio también expone `DeviceMotionEvent.requestPermission`. Por eso el aviso "pausa y reanuda" ahora depende de `stepDet.asked`.

### 2026-12-08 — Progresión de niveles e insignias (v1.10.0)

- **Decisiones del usuario:**
  - Los niveles actuales forman la etapa Principiante y se agrega Intermedio; Avanzado queda para después, porque necesita fases "rápido" y "suave".
  - Reglas: 3 sesiones y 5 días; 4 sesiones y 10 días.
  - Insignias de bronce, plata y oro según las repeticiones (×1, ×2, ×3).
  - Pregunta "¿Cómo te sentiste?" al terminar.
  - Elegir niveles sigue siendo libre.
- **Trampas que detectó la revisión Goldfish antes de programar:**
  - El autocierre de `render()` no pasa por `finishWorkout()`. Por eso existe `onSessionSaved` como punto único.
  - `walkMin: 0` se convertía en 1 minuto. Por eso existe el flag `continuous`.
  - `sanitizePlan` y `parseImportText` descartaban los campos nuevos.
  - Una sesión olvidada se autocierra y cuenta todo el plan como trote. Por eso existe `cerradaAlReabrir`, con un umbral de 15 min.
  - Con "N-ésimo día", el bronce podía quedar bloqueado para siempre. Por eso se usa el último día.
  - Plata sin bronce.
  - Borrar a propósito dejaba la medalla. Por eso existe `removeSessionFromProgress`.
- **Registro aparte (`pasoactivo_v2_progress`):** el historial rota a 60 sesiones, y un oro exige 9 a 12 días de un solo nivel.
- **Verificado:**
  - 19 pruebas en Node del núcleo, incluido el cambio de hora de septiembre.
  - 6 pruebas de ida y vuelta de la importación.
  - 21 comprobaciones en Chrome sin ventana a 360×640: grid, continuo, modal, cierre tardío y edición.
- **Pendiente:** etapa Avanzado y calibrar los umbrales con uso real. Qué justificaría una 2.0 (Avanzado, IndexedDB, pruebas en el repositorio) está en `docs/spects/2026-12-08-hoja-de-ruta-2.0.md`. Es una propuesta sin iniciar.

### 2026-12-08 — Decisión: empezar en Google Play con una TWA

- **Decisión del usuario:** lanzar primero la PWA en Play Store como Trusted Web Activity, antes de cualquier app nativa.
- **Plan documentado** en `docs/spects/2026-12-08-playstore-twa.md`. Aún no se inicia.
- **Por qué no es la 2.0:** usa el mismo código y el mismo almacenamiento de Chrome. El proyecto Android y la llave de firma van **fuera** de este repositorio, para respetar la regla de no compilar.
- **Lo que sí se agrega aquí:**
  - `/.well-known/assetlinks.json`;
  - `_headers`;
  - `privacidad.html`.
- **Ojo:** las cuentas personales nuevas de Play necesitan 12 testers durante 14 días antes de producción.

### 2026-12-08 — Revisión EGM de la v1.10.0

- **Revisión** con 6 revisores Goldfish y un sintetizador. Código: 1 hallazgo mayor y 10 menores. Documentación: 5 bloqueantes (uno era un diagrama Mermaid que no renderizaba por un `;` en una `Note`).
- **Trote no observado:** antes, dejar de correr en el minuto 22 de un plan de 30 y volver 10 minutos después del fin teórico contaba como sesión completa. Ahora `state.lastAliveTs` se persiste cada 15 s mientras corre; si al autocerrar falta más del 10 % del trote sin latido (más de 90 s), se marca `cerradaAlReabrir`. Puede marcar por error una sesión real con la pestaña congelada: el modal permite confirmarla.
- **Decisiones del usuario:**
  - La casilla "Sí, la hice completa" basta para confirmar, aunque se omita la sensación.
  - Tras recargar, el modal se reabre y anuncia la insignia (`feelingMedalBefore`).
  - La hoja de ruta 2.0 documenta las dos vías: con ruptura y sin ruptura.
- **Registro de progreso endurecido:** copia `_bak` si está dañado, no sobrescribe un registro de versión futura, conserva claves desconocidas y libera la sesión más antigua si falta espacio.
- **Falsa alarma:** se sospechó que la bitácora estaba desordenada; no lo estaba.

### 2026-12-08 — Separación de `app.js` en `js/` y pruebas en el repositorio (v1.10.1)

- **Por qué:** varios agentes de código trabajan en el proyecto, no solo uno. Un archivo de 5334 líneas obligaba a leerlo entero o a depender de búsquedas. Plan y resultado en `docs/spects/2026-12-08-separar-app-js.md`.
- **Cómo:** corte mecánico por los banners, sin envoltorio `DOMContentLoaded`: 21 scripts clásicos que comparten el ámbito global. Se movieron bloques de funciones solo **hacia archivos anteriores**, para que cada archivo contenga lo que dice su nombre.
- **Trampas evitadas** (la revisión Goldfish previa las encontró):
  - `app.js:4673` registraba `closeIosInstallModal`, declarada después del arranque. Separado, habría sido un `ReferenceError` que corta el resto de los listeners **sin detener la app**: agua, exportar y editar sesión quedaban muertos en silencio.
  - Entre dos scripts, el navegador procesa toques: uno antes del arranque llamaba a `saveState()` con el `state` por defecto y borraba la sesión guardada. Ahora `<html class="booting">` y `stateLoaded` lo impiden.
  - La variable `histEditRefills` chocaba, al volverse global, con el `id` del mismo nombre: se renombró a `histEditRefillCount`.
- **Pruebas:** `tests/` en Node puro. `tests/cargar.js` ejecuta los scripts en un contexto `vm` con un DOM comodín, uno por uno, y quita solo la sección del arranque. Funciona igual con la v1.10.0 y con `js/`. Las 81 comprobaciones de antes pasan igual.
- **Auditoría final:** si el arranque falla, la página no debe quedar sin toques (se perdería Forzar actualización): `booting` se quita en un `finally`.
- **Guardarraíl local:** un hook bloquea los comandos de shell que contienen el texto `process.env` (lo confunde con un archivo `.env`). Por eso la zona horaria de las pruebas se fija en `tests/ejecutar.js` y no dentro de cada prueba.

### 2026-12-08 — Google Play sin fecha

- **Aclaración del usuario:** publicar en Google Play es deseable, pero sin fecha. Primero debe crear la cuenta de desarrollador de Google Play (pago único). El plan sigue en `docs/spects/2026-12-08-playstore-twa.md`.

### 2026-12-08 — Idiomas español e inglés: sin fecha

- **Pedido del usuario:** poder usar la app en español e inglés "en algún momento". Plan en `docs/spects/2026-12-08-i18n-es-en.md`.
- **Lo que no debe romperse:** los nombres de nivel guardados ("Nivel 3"), las claves y el formato de exportación siguen en español en los dos idiomas; solo se traduce al mostrar.


### 2026-12-12 — Aviso de media ruta y resultado de sesión (v1.10.2)

- **Audio:** dos `speak()` seguidos se cancelan. Si el giro de ida y vuelta coincide con un cambio de fase, `render()` dice ambos en una sola locución (`TURN_ANNOUNCEMENT`). `speak(text,{queue:true})` no cancela una locución reciente; `playTone` con frecuencia 0 es silencio.
- **Progresión:** `onSessionSaved` sincronizaba el registro antes de capturar el estado, así que "mismo día" y "etapa completada" se calculaban con datos ya contaminados. Ahora se guardan `hadDayBefore` y `stageDoneBefore` (también en `state.feelingHadDayBefore/feelingStageDoneBefore`) antes de sincronizar.

### 2026-12-14 — Preparación web para TWA: política de privacidad y SW para Cloudflare Pages

- **Decisión del usuario:** avanzar con el plan TWA en `paso-activo-web` empezando por la parte web genérica (sin dominio definitivo, `applicationId`, correo público dedicado ni cuenta de Play Console todavía).
- **Regla de ventana `js/` (`AGENTS.md` §6):** como `508e247` tocó `js/` el 2026-12-13, en esta fase no se modifica ningún archivo de `js/*.js` ni se sube `VERSION`/`APP_VERSION` (los cambios quedan en `[Unreleased]`). El añadido de `"./privacidad.html"` a `forceAppUpdate()` en `js/18-modales.js` queda anotado para la próxima versión con cambios en `js/`.
- **`privacidad.html`:** página estática autocontenida sin `app.css` (que bloquea scroll y selección de texto), con zoom habilitado, sincronización temprana con `pasoactivo_v2_state.lightTheme` sobre `document.documentElement` (y `prefers-color-scheme: light` solo si no hay estado guardado), enlace `href="./"` rotulado "Abrir PasoActivo" (en `index.html` abre con `target="_blank"` para no interrumpir sesiones activas), detalle real de las 6 claves de `localStorage`, Cache Storage, `storage.persist()`, Google Maps por hito, GA4 opcional (4 eventos) y borrado en Chrome/TWA.
- **Trampa Cloudflare Pages 308 + `sw.js`:** Cloudflare Pages redirige `/privacidad.html` → `/privacidad` y `/index.html` → `/` con `308`. `cache.addAll()` guarda respuestas con `redirected: true`, lo que hace fallar navegaciones offline en Chrome (`ERR_FAILED`). Se reemplazó por precaché manual + helper `cleanRedirect()` (con `arrayBuffer()` y `new Response`, sin `Blob`), fallback offline por ruta limpia (`/privacidad`), reglas `/privacidad.html` y `/privacidad` en `_headers`, y `CACHE_VERSION = "pasoactivo-v1.10.2-1"` para aislar caché y purgar el `manifest.json` cache-first anterior.
- **Pendientes para Fase 2:** no añadir `/.well-known/assetlinks.json` en `_headers` hasta crear el archivo real (sin `404.html`, Cloudflare Pages en modo SPA devolvería `index.html` como `application/json`), y revisar visualmente el recorte adaptativo Android de `icon-512.png` (anillo a 188 px frente a ~156,4 px de zona segura adaptativa).

### 2026-12-14 — Fase 2 TWA: repositorio `paso-activo-android` y `.well-known/assetlinks.json`

- **Decisiones del usuario:** dominio definitivo `https://pasoactivo.edgardovasquez.cl`, `applicationId` `cl.edgardovasquez.pasoactivo`, y creación del repositorio hermano privado `edgardo001/paso-activo-android`.
- **Generación y build TWA (`Bubblewrap 1.28.1`):**
  - El proyecto Android se generó con servidor HTTP local temporal sobre `paso-activo-web` (ya que el DNS de `pasoactivo.edgardovasquez.cl` aún no está configurado en Cloudflare Pages), y luego se apuntaron `twa-manifest.json` y `webManifestUrl` en `app/build.gradle` al dominio de producción.
  - Se realizó una compilación inicial firmada con `bubblewrap build --skipPwaValidation` usando una llave temporal local (`android.keystore`, ignorada por `.gitignore`, nunca subida a Git), verificada con `apksigner verify` y `jarsigner -verify`.
  - **`locationDelegation` desactivada:** en Bubblewrap 1.28.1, `DelegationService` lleva `android:enabled="@bool/enableNotification"`; con `enableNotifications: false`, el servicio queda desactivado y añadir `locationDelegation` solo agrega ~1 MB de `play-services-location` sin efecto, mientras que activar notificaciones contradiría `privacidad.html`. Chrome gestiona el permiso GPS igual que en la PWA. Tras retirar `locationDelegation`, se verificó la compilación limpia con `./gradlew assembleRelease bundleRelease` (`1,3 MB`, `0` clases de `play-services-location`); el firmado final del `.aab` queda para `bubblewrap update && bubblewrap build` con la llave definitiva del usuario.
  - **Icono adaptativo (`ic_maskable.png`):** en `ic_launcher.xml` Bubblewrap aplica `8.5 dp` de padding en los cuatro lados (`ic_maskable` queda en `91 dp × 91 dp` dentro del lienzo de `108 dp`), por lo que el radio exterior del anillo queda en `33,41 dp` dentro de la máscara circular visible de `36 dp` (`72/108`), sin recorte visible. No fue necesario crear `icon-maskable-512.png`.
- **Compilación en GitHub Actions (`paso-activo-android`):** `.github/workflows/build-android.yml` compila `.apk` y `.aab` en `ubuntu-latest` (Artifacts en cada push y Releases opcional en tags `v*` o ejecución manual); sin Secrets configurados genera APK de prueba + AAB sin firmar, y con los 4 Secrets (`ANDROID_KEYSTORE_BASE64`, contraseñas y alias) firma ambos para Google Play.
- **Web (`paso-activo-web`):** se añadió `.well-known/assetlinks.json` con la huella SHA-256 de la llave temporal y su regla `Content-Type: application/json` en `_headers`, validado en `tests/run.js`. `js/*.js` sigue intacto (0 cambios dentro de la ventana de 1 semana).
- **Pendiente para publicar en Play:** generar la llave definitiva de subida fuera de Git, configurar los Secrets en `paso-activo-android`, reemplazar las huellas temporales en `assetlinks.json` (por la llave definitiva y la de Play App Signing) y completar la prueba cerrada (12 testers × 14 días).

### 2026-12-14 — Verificación de dominio en Cloudflare Pages, subdominio previo y URL interna del APK

- **Dominio verificado en producción:** `https://pasoactivo.edgardovasquez.cl` quedó conectado a Cloudflare Pages y responde `HTTP/2 200` en `/`, `/manifest.json`, `/privacidad` y `/.well-known/assetlinks.json` (`Content-Type: application/json`).
- **Hallazgo de subdominio previo (`paso-activo.edgardovasquez.cl`):** se comprobó que `https://paso-activo.edgardovasquez.cl` ya existía y apunta al **mismo proyecto de Cloudflare Pages** (sirviendo las mismas rutas y cabeceras). Como `localStorage` y el Service Worker se aíslan por origen, consolidar la TWA en `paso-activo.edgardovasquez.cl` permitiría compartir historial, progreso y ajustes con la web ya usada en Chrome (el `applicationId` `cl.edgardovasquez.pasoactivo` no admite guiones, pero puede apuntar a un dominio con guion). Pendiente de confirmación del usuario para migrar o mantener `pasoactivo.edgardovasquez.cl`.
- **Prueba sin barra de Chrome (`v1.10.2-b1`):** los builds de GitHub Actions sin Secrets firman el `.apk` con una llave efímera en cada ejecución (`B7:EB:3E:...` en `v1.10.2-b1`). Se añadió temporalmente esa huella a `.well-known/assetlinks.json` (`6baad23`) para probar pantalla completa con ese APK; deberá retirarse al pasar a la llave definitiva. En Android, tras actualizar `assetlinks.json`, hay que forzar detención y borrar caché/datos de la app (o reinstalar) con Chrome como navegador predeterminado para limpiar validaciones fallidas cacheadas.
- **Dónde vive la URL dentro del APK (`paso-activo-android`):** queda compilada en el paquete desde `app/build.gradle` (`hostName`, `launchUrl`, `webManifestUrl`), `app/src/main/res/values/strings.xml` (`assetStatements`) y `twa-manifest.json`, consumidos por `AndroidManifest.xml` (`android:autoVerify="true"`).
- **Decisión final de dominio (2026-12-14):** el usuario eligió unificar web y TWA en `https://paso-activo.edgardovasquez.cl` y eliminar `pasoactivo.edgardovasquez.cl` de Cloudflare. Se actualizó `paso-activo-android` (`hostName`, `webManifestUrl`, `assetStatements`, `twa-manifest.json`, `README.md`) con `versionCode: 2` y la documentación en `paso-activo-web`.

### 2026-12-15 — Navegación Atrás Android (`popstate`), filtro TWA y release `v1.10.3`

- **Decisión del usuario:** avanzar directo en `main` (el usuario es el único usuario actual y la usa instalada desde navegador).
- **Botón/gesto Atrás (`popstate`):** `03-dispositivo.js` (`pushOverlayHistory`, `popOverlayHistory`, `replaceOverlayHistory`, `closeOpenOverlaysForLock`) + listener `popstate` en `19-eventos.js` cierran modales y Ajustes antes de salir. Se usa `replaceOverlayHistory` en `#btnShowWelcome` para evitar la carrera entre `history.back()` asíncrono y `history.pushState()`, y `openFinishModal()` se difiere si `uiLocked` está activo hasta desbloquear.
- **Contexto TWA (`isTwaContext()`):** detecta `document.referrer` `android-app://` y guarda `sessionStorage.pasoactivo_twa = "1"` para ocultar `#pwaInstallBanner` incluso tras recargas si fallara `assetlinks.json`.
- **Actualización forzada:** `forceAppUpdate()` (`18-modales.js`) incluye `./privacidad.html`. Publicado como `v1.10.3` (`CACHE_VERSION = "pasoactivo-v1.10.3"`).

