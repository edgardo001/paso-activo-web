# Botones inferiores ocultos bajo la barra de Android al arrancar
**Fecha:** 2026-12-03
**Estado:** Implementado; falta confirmarlo en el dispositivo

## Problema
Solo al abrir la app, la fila inferior (`.secondary-grid`) queda bajo la barra de navegación de Android. Entrar y salir de pantalla completa lo corrige y no vuelve a ocurrir en esa sesión.

## Hipótesis
Con `viewport-fit=cover`, el navegador calcula `100dvh` y/o `env(safe-area-inset-bottom)` antes de que se asienten las barras del sistema, y no los recalcula hasta un cambio forzado del viewport, como la pantalla completa.

## Tareas
- [x] T1: Variables `--app-h` y `--safe-bottom`, con `100dvh` y `env()` como respaldo, en `html/body`, `.app-shell`, `.sidebar-drawer`, el pie del drawer y `.pwa-banner`.
- [x] T2: `syncViewportMetrics()` con `innerHeight` (no cambia con el teclado) y una sonda `.safe-area-probe` que alterna su expresión `env()` para forzar la reevaluación.
- [x] T3: Volver a medir al arrancar (150/600/1500/3000 ms), en el primer toque, y en `resize`, `orientationchange`, `pageshow`, `visibilitychange`, `fullscreenchange` y `visualViewport`.
- [x] T4: Verificar en emulación a 360×640: sin regresión, sin scroll y sin errores. Una altura incorrecta forzada se corrige con la siguiente medición.
- [ ] T5: Confirmar en el dispositivo Android del usuario.
- [x] T6: Documentación (AGENTS §4.6, MEMORY, CHANGELOG).
