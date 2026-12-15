# Mejoras de experiencia móvil y TWA para Play Store (v1.10.3)

- **Fecha:** 2026-12-15
- **Estado:** Completado (v1.10.3)
- **Objetivo:** Resolver los ajustes pendientes de experiencia Android/TWA detectados en la auditoría de Play Store antes de compilar el `.aab` definitivo:
  1. Soporte del botón/gesto **Atrás** de Android (`popstate` / `history.pushState`) para cerrar modales y el drawer de Ajustes antes de salir de la app.
  2. Ocultar el banner/modal de instalación PWA (`#pwaInstallBanner`) cuando la app se abre desde una TWA (`android-app://`), incluso si fallara la verificación de `assetlinks.json`.
  3. Incluir `./privacidad.html` en la lista de descarga de `forceAppUpdate()` (`js/18-modales.js`).
  4. Publicar como `v1.10.3` (`VERSION`, `APP_VERSION`, `CACHE_VERSION`, `CHANGELOG.md`).

## Diseño técnico

### 1. Historial de navegación para modales y drawer (`popstate`)
- En `js/03-dispositivo.js`:
  - Variables `overlayHistoryDepth = 0`, `closingFromPopstate = false`, `ignoringPopstateCount = 0`.
  - `pushOverlayHistory()`: si `!closingFromPopstate` y existe `history.pushState`, ejecuta `history.pushState({ paOverlay: overlayHistoryDepth + 1 }, "")` y **después** incrementa `overlayHistoryDepth` dentro de `try/catch`.
  - `popOverlayHistory()`: si `!closingFromPopstate && overlayHistoryDepth > 0`, decrementa `overlayHistoryDepth`, incrementa `ignoringPopstateCount` y llama a `history.back()` dentro de `try/catch`.
  - `replaceOverlayHistory(closeFn, openFn)`: cierra un overlay y abre otro sin disparar `history.back()` + `history.pushState()` en el mismo turno (evita condición de carrera en `#btnShowWelcome`).
- En cada par `open*()` / `close*()`:
  - Solo empujar historial cuando el overlay pasa de cerrado a abierto (`!el.*.classList.contains("open")`).
  - Solo retirar historial cuando el overlay pasa de abierto a cerrado (`el.*.classList.contains("open")`).
  - Aplica a: `openDrawer`/`closeDrawer` (`14-render.js`), `openPlanModal`/`closePlanModal` (`06-plan.js`), `openFinishModal`/`closeFinishModal` y `cancelPendingFinishModal()` (`13-progreso-ui.js`), `openHistEdit`/`closeHistEdit` y el cierre directo en `saveHistEdit` (`15-edicion.js`), `openExportRangeModal`/`closeExportRangeModal` (`16-exportar.js`), `openGpsModal`/`closeGpsModal`, `openWelcomeModal`/`closeWelcomeModal`, `openIosInstallModal`/`closeIosInstallModal` (`18-modales.js`), `openWaterModal`/`closeWaterModal` (`19-eventos.js`).
  - Interacción con bloqueo de pantalla (`uiLocked`): `setLocked(true)` cierra cualquier modal/drawer abierto antes de mostrar `#lockScreen`; `openFinishModal()` difiere su apertura si `uiLocked` está activo, y `setLocked(false)` la reanuda si sigue pendiente.
- En `js/19-eventos.js`:
  - Listener `window.addEventListener("popstate", ...)`:
    - Si `ignoringPopstateCount > 0`, decrementa `ignoringPopstateCount` y retorna.
    - Si `overlayHistoryDepth > 0`, decrementa `overlayHistoryDepth`.
    - Busca el overlay abierto de mayor prioridad (`histEditModal` > `exportRangeModal` > `finishModal` > `waterModal` > `planModal` > `iosInstallModal` > `welcomeModal` > `gpsModal` > `settingsDrawer`), activa `closingFromPopstate = true` y llama a su `close*()` dentro de `try { ... } finally { closingFromPopstate = false; }`. (En `finishModal` llama a `closeFinishModal()`, no a `dismissFinishModal()`, para no dejar la vista de resultado sin entrada de historial.)
  - Eliminar listener duplicado de `el.iosInstallModal` (`19-eventos.js`).

### 2. Ocultar `#pwaInstallBanner` en contexto TWA
- En `js/03-dispositivo.js`: `isTwaContext()` comprueba `document.referrer.indexOf("android-app://") === 0` (persistiendo `"1"` en `sessionStorage.pasoactivo_twa` para sobrevivir recargas de `forceAppUpdate()` o del SW) dentro de `try/catch`.
- En `js/18-modales.js`: `showInstallBanner()` retorna si `isStandalone() || isTwaContext() || installDismissed()`.
- En `js/21-pwa.js`: la condición inicial pasa a `if (!isStandalone() && !isTwaContext())`.

### 3. `forceAppUpdate()` y release `v1.10.3`
- En `js/18-modales.js`: añadir `"./privacidad.html"` al arreglo `urls` de `forceAppUpdate()`.
- Actualizar `VERSION`, `APP_VERSION` (`js/01-datos.js`), `CACHE_VERSION` (`sw.js`) y `CHANGELOG.md` (`[1.10.3] - 2026-12-15`).

## Checklist de tareas

- [x] Planificación y revisión previa con Goldfish (EGM).
- [x] Implementar `pushOverlayHistory`, `popOverlayHistory`, `replaceOverlayHistory` e `isTwaContext` en `js/03-dispositivo.js` y conectar todos los modales/drawer + listener `popstate` en `js/19-eventos.js`.
- [x] Ocultar `#pwaInstallBanner` en TWA (`js/18-modales.js`, `js/21-pwa.js`) y añadir `./privacidad.html` a `forceAppUpdate()` (`js/18-modales.js`).
- [x] Añadir pruebas unitarias/humo para `popstate` y contexto TWA (`tests/unit/navegacion-twa.js` y `tests/smoke/general.js`).
- [x] Ejecutar `node tests/run.js` y `node tests/smoke/correr.js` sin errores.
- [x] Auditoría final Goldfish (EGM), actualizar `VERSION`, `APP_VERSION`, `CACHE_VERSION`, `CHANGELOG.md`, `MEMORY.md` y publicar `v1.10.3`.
