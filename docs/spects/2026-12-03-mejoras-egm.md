# Mejoras de fiabilidad, UX y nuevas funciones (Auditoría EGM)

- **Fecha:** 2026-12-03
- **Estado:** Pendiente de ejecución
- **Objetivo:** Resolver los hallazgos P0, P1 y P2 detectados en la auditoría con Elephant-Goldfish Model (EGM) sobre `index.html`, `sw.js` y `manifest.json`.

## Checklist de tareas

### Fase 1 — P0: Fiabilidad en terreno y bugs críticos
- [x] Limpiar `state.lastCoords` al iniciar nueva sesión (`toggleStartPause`) y al reiniciar (`resetWorkout`) para evitar saltos GPS fantasma entre sesiones.
- [x] Detener `navigator.geolocation.clearWatch(geoWatchId)` al pausar, finalizar y reiniciar (`geoWatchId = null`) para evitar drenaje continuo de batería.
- [x] Mejorar resincronización tras suspensión del navegador en `render()`: registrar `CAMBIO_FASE` intermedios o `PUNTO_RETORNO` si se cruzaron en segundo plano, y asegurar `AudioContext.resume()` antes de reproducir tonos.
- [x] Ajustar filtro de saltos GPS en `handleGeoPosition()` para no aceptar rebotes de ~240 m en 1 s ni quedar anclado indefinidamente si ocurre un salto real.

### Fase 2 — P1: UX, ciclo de vida, accesibilidad y PWA
- [x] Definir `--border-strong` en `:root` y `body.light-theme` (usado por `.stage-lock-btn`).
- [x] Evitar que `#pwaInstallBanner` (`z-index: 250`) tape `#welcomeModal` (`z-index: 60`) en iOS en la primera visita.
- [x] Corregir handshake de actualización en `sw.js` (no forzar `skipWaiting()` incondicional en `install` para permitir que `#btnPwaUpdate` funcione, y manejar `undefined` en `.catch()` offline).
- [x] Bloquear o advertir cambios de plan (`presetGrid`, `onCustomInput`, `chkSkipWarmup`) mientras la sesión está `running` o `paused`, y validar límites `max` en inputs personalizados.
- [x] Manejar sesiones `"running"` abandonadas al reabrir la app horas después (no auto-finalizar con `Date.now()` falso).
- [x] Mejorar contraste en modo claro (`.phase-pill`, `.btn-finish`, `.danger-arm`), ampliar áreas táctiles a `>= 44×44 px` y añadir `aria-label` / atributos de diálogo accesibles.
- [x] Mostrar confirmación visual de **"Guardada en historial"** al finalizar la sesión y botón directo **"Ver resumen / Exportar"**.
- [x] Diferenciar textos de confirmación: `"¿Guardar?"` en **Terminar** vs `"¿Descartar?"` en **Reiniciar**.

### Fase 3 — P2: Historial detallado y nuevas funciones
- [x] Guardar `waypoints` completos, `plannedDurationSec` y `completedFull` en cada entrada de `pasoactivo_v2_history` (compatible con entradas antiguas).
- [x] Hacer interactivas las tarjetas del historial para desplegar hitos, enlaces a Google Maps y exportar (`CSV`, `JSON`, `Copiar`) o eliminar sesiones pasadas.
- [x] Evitar colisión tono + voz en `speak()`/`playTone()` y el bug de `cancel()` inmediato en móviles.
- [x] Añadir ritmo (`min/km`) en telemetría/resumen, exportación **GPX** y modo bloqueo OLED (`#000`) con distancia y ronda visible.
- [x] Verificación final, subida de versión (`VERSION`, `APP_VERSION`, `CACHE_VERSION`), `CHANGELOG.md` y `MEMORY.md`.
- [ ] **Botella de agua configurable**: icono sobre el cronómetro con capacidad (ml) configurable. Al presionar, registra ml consumidos en esta sesión. Al mantener presionado, permite registrar un valor de ml no configurado y restar agua en caso de presionar por error. La meta opcional por defecto es 500 ml. *Desarrollado y registrado en `docs/spects/2026-12-03-plan-botella-agua.md`.*
