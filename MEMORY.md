# MEMORY.md — Memoria técnica del proyecto

Registro persistente de decisiones, esquemas de datos y errores ya resueltos. Actualizar al tomar decisiones nuevas.

**Repo:** `paso-activo-web` · **Despliegue:** Cloudflare Pages (estático) · **Estado:** PWA publicable.

---

## 1. Decisiones de arquitectura

| Decisión | Motivo |
|---|---|
| **Single-file** (`index.html`) | Despliegue sin build, cero dependencias, máxima portabilidad. |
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
  preset, runMin, walkMin, rounds,          // plan (preset: lvl1..lvl6 | custom)
  lightTheme, skipWarmup, roundTrip, keepBg, // preferencias
  status,                                    // "idle" | "running" | "paused" | "finished"
  startTimestamp, pausedAt, totalPausedMs,   // motor de tiempo absoluto
  lastAnnouncedSec, turnAnnounced,           // anti-repetición de avisos
  lastSegmentIndex,
  distanceMeters, lastCoords, gpsAccuracy, gpsStatus,
  waterMlTotal, waterMlConsumidos, waterMlPorToque, // botella de agua (capacidad y ml por toque persisten)
  waterMlDesdeRelleno, waterRellenos,       // nivel de la botella actual y nº de rellenos de la sesión
  waypoints: []                              // hitos de la sesión
}
```

### `pasoactivo_v2_history` — últimas 15 sesiones (array, más reciente primero)

```js
{ id, date, startTime, endTime, preset, durationSec, distanceM, waypointsCount,
  plannedDurationSec, completedFull, waterMlConsumidos, waterMlTotal, waterRellenos, waypoints }
```

Se recorta con `if (list.length > 15) list = list.slice(0, 15)`.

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
  cumDistM      // distancia acumulada
}
```

**Exportación CSV** (cabecera exacta):
`idx,evento,fase,ronda,segundos_transcurridos,timestamp,latitud,longitud,precision_m,tramo_m,acumulado_m`
Archivo: `pasoactivo_YYYY-MM-DD.csv`. El JSON exporta el objeto `state` completo.

## 4. Constantes relevantes

- Filtro GPS: se descartan fixes con `accuracy > 55 m`.
- Distancia: **Haversine** con `R = 6371000`.
- Consejos: rotan cada **25 s** desde el inicio de la fase.
- Cuenta atrás hablada: a los **10 s** restantes; pitidos en los últimos **3 s**.
- Aviso de ida y vuelta: en `totalDurationSec / 2`.
- Render: `setInterval(render, 250)` (solo UI).
- Historial: máx. **15** sesiones.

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

