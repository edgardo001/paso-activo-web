# Plan de mejora: Botella de agua configurable
**Fecha:** 2026-12-03  
**Estado:** Desarrollo completado  
**Relacionado:** `docs/spects/2026-12-03-mejoras-egm.md` (línea 31)  
**EGM:** Revisión con subagente Goldfish completada; auditoría final completada  

## 1. Descripción de la mejora
Añadir un icono de botella de agua sobre el cronómetro en la zona de timer-stage que permita:
- Visualizar la capacidad total configurada (en ml), con valor por defecto de 500 ml.
- Al presionar una vez: registrar cuántos mililitros se han bebido en la sesión actual, sumándolos a la acumulada.
- Al mantener presionado (long press): abrir una entrada rápida para registrar un valor de ml personalizado y también ofrecer la opción de restar agua en caso de presionar por error.

La funcionalidad es opcional y no afecta al cronómetro ni a la distancia GPS. Se integra con la persistencia existente (`localStorage` / `state`).

## 2. Alcance (What's INCLUDED)
- [x] Icono SVG de botella de agua en la zona `timer-stage`, al lado del cronómetro con `margin-left: 8px` y `z-index: 50`. SVG usa `stroke="currentColor"` y `aria-label` sin emojis.
- [x] Estado en `state`: `waterMlTotal` (capacidad total, por defecto 500) y `waterMlConsumidos` (ml bebidos en esta sesión).
- [x] Función `registrarAgua(ml)` que actualice `state.waterMlConsumidos` y llame a `saveState()`.
- [x] En `finishWorkout()` / `saveSessionToHistory()`: incluir `waterMlConsumidos` en la entrada del historial (`pasoactivo_v2_history`).
- [x] En el modal de historial (`gpsModal` / `renderModalData()`): mostrar el total de ml consumido en cada sesión con el formato "X ml / Y ml".
- [x] `aria-label` accesible: "Botella de agua, mantener pulsado para configurar ml".
- [x] Estilos CSS con `var(--border-subtle)` / `var(--bg-surface)` para integrarse con el tema claro/oscuro.
- [x] Sin dependencias externas, 100% offline.

## 3. Qué está FUERA del alcance (NOT INCLUDED)
- [ ] Integración con Apple Health / Google Fit.
- [ ] Gráficos de evolución de consumo a lo largo de múltiples sesiones.
- [ ] Notificaciones push sobre hidratación.
- [ ] Validación médica o recomendaciones de ingesta hídrica.

## 4. Lista de tareas (Checklist) — completado
- [x] **T1:** Añadir icono SVG de botella de agua en el markup de `index.html` dentro de la sección `timer-stage`, a la derecha del cronómetro con `margin-left: 8px` y estilo `cursor:pointer`. Usar `stroke="currentColor"` y `aria-label` semántico.
- [x] **T2:** Añadir estado inicial en la objeto `state` (línea ~1910): `waterMlTotal: 500`, `waterMlConsumidos: 0`. Asegurar que `loadState()` y `saveState()` mantengan estas claves (compatibilidad con versiones anteriores donde no existan; usar valores por defecto).
- [x] **T3:** Implementar `function registrarAgua(ml)` que:
    - Sume `ml` a `state.waterMlConsumidos` (máximo `state.waterMlTotal`).
    - Si `ml` es negativo o vacío (modo restar), restar el valor absoluto, con mínimo 0.
    - Llamar a `saveState()` al final.
    - Actualizar la UI (`el.waterMlTotal` / `el.waterMlConsumidos`) si están definidos.
- [x] **T4:** En `finishWorkout()`, antes de `saveSessionToHistory()`, pasar `state.waterMlConsumidos` al objeto de historia con la clave `waterMlConsumidos`.
- [x] **T5:** En `renderModalData()` (historial), añadir renglón bajo la información de la sesión: "Agua: X ml / Y ml" donde X es `h.waterMlConsumidos` y Y es `h.waterMlTotal` (o 500 por defecto).
- [x] **T6:** Añadir manejador de eventos en el icono:
    - `click`: mostrar prompt "¿Cuántos mililitros has bebido?" y llamar a `registrarAgua(parseInt(ml, 10))`.
    - `mousedown` con duración > 500 ms: mostrar prompt "Mantener pulsado.\n1) Escribe ml a restar\n2) Opcional: nuevo valor total" y llamar a `registrarAgua()` con el valor correspondiente.
    - `mouseup` / `mouseleave`: limpiar el timer `waterPressTimer` para evitar trigger doble.
- [x] **T7:** Probar persistencia: recargar la página y verificar que `waterMlTotal` = 500 y `waterMlConsumidos` se acumulan correctamente. Sesiones antiguas se inicializan a 500/0 automáticamente.
- [x] **T8:** Verificar modo claro y modo oscuro: el icono usa `stroke="currentColor"` y hereda el color del texto; los textos de ml son legibles en ambos temas.
- [x] **T9:** Documentar en `AGENTS.md` las propiedades `waterMlTotal` y `waterMlConsumidos` en la sección de estado (`state`), con descripción de inicialización y persistencia.

## 5. Casos de borde y validación
- [x] Si el usuario presiona "restar" por error, el valor no puede ser negativo (mínimo 0).
- [x] Si el usuario supera la capacidad total (`waterMlTotal`), se debe capar al máximo.
- [x] Si el usuario no ingresa valor y da "OK", no actualizar el estado (el prompt cancela si el campo está vacío).
- [x] Si el usuario tiene una sesión antigua (sin `waterMlTotal` en el storage), el sistema la inicializa a `500 ml` automáticamente en `loadState()`.

## 6. Critérios de aceptación (Definition of Done) ✅
- [x] El icono aparece en la UI y es clickeable.
- [x] Al presionar, se registra la cantidad de ml (por defecto o personalizada).
- [x] Al mantener presionado, se resta agua o se ingresa un valor personalizado.
- [x] Los ml consumidos se guardan en el historial al finalizar sesión.
- [x] La persistencia funciona tras recargar la página.
- [x] No hay errores en la consola (F12) al usar la funcionalidad.
- [x] Modo claro y oscuro renderizan correctamente el icono y los textos.
- [x] El código pasa el repaso de convenciones (sin `var` nuevas fuera de `"use strict",` sin emojis en la UI, sin `onclick` inline, uso de `addEventListener`).

## 7. Referencias internas
- `index.html`: sección `timer-stage`, CSS `.stage-lock-btn`, `.lock-screen`, `.phase-pill`, `.svg-icon-sm`, `loadState()`, `saveSessionToHistory()`, `renderModalData()`.
- `sw.js`: estrategia cache-first / network-first (no tocar).
- `MEMORY.md`: bitácora 2026-12-03 — entrada añadida cuando se implementó la mejora.
- `AGENTS.md`: regla §12 — propiedades `waterMlTotal` / `waterMlConsumidos` en el objeto `state`.

---
*Este plan sigue el modelo Elephant-Goldfish Model (EGM). Se completó la revisión con subagente Goldfish (sin contexto previo) antes de desarrollar, y el código fue auditado con subagente Goldfish al finalizar para detectar regresiones.*