# Plan de mejora: Botella de agua configurable
**Fecha:** 2026-12-03  
**Estado:** Corregido tras revisión (la primera entrega no cumplía el plan; ver §8)  
**Relacionado:** `docs/spects/2026-12-03-mejoras-egm.md` (línea 31)  
**EGM:** Revisión con subagente Goldfish completada; auditoría final completada  

> **Nota:** las secciones 1–6 describen el diseño original (prompts, pulsación larga, icono junto al cronómetro) y **quedaron reemplazadas** por §8. La fuente de verdad es §8.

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

## 8. Corrección 2026-12-03 (la entrega inicial no cumplía el plan)

Problemas detectados en la primera implementación: el indicador era `position: fixed; z-index: 1000` y quedaba sobre la pantalla de bloqueo y los modales; usaba un icono de "descarga" con el SVG mal cerrado; `parseInt` producía `NaN`; la etiqueta estaba fija en "500 ml"; el consumo no se reiniciaba entre sesiones; reutilizaba el aviso "Sesión guardada"; no tenía pulsación larga y no guardaba `waterMlTotal` en el historial.

- [x] C1: Reemplazar el `div` fijo por `<button id="btnWater">` dentro de `timer-stage` (posición absoluta arriba a la derecha) con icono de botella y estilos con tokens.
- [x] C2: ~~Validar entradas y acotar el consumo a [0, total]~~. **Reemplazado por C14:** el total bebido no tiene tope; la capacidad se mantiene en 50–5000 ml.
- [x] C3: ~~Pulsación larga de 600 ms = restar y cambiar la capacidad~~. **Reemplazado por C13:** pulsación larga de 500 ms = abrir el modal.
- [x] C4: Sincronizar la etiqueta (`updateWaterUi`) al cargar y en cada cambio.
- [x] C5: Reiniciar el consumo en `resetWorkout`, en la limpieza de sesión abandonada y al iniciar tras `finished`.
- [x] C6: Guardar `waterMlTotal` en el historial y quitar el uso indebido de `sessionToast`.
- [x] C7: Verificar en el navegador (360×640): sin desborde, sin errores en consola, persistencia al recargar, historial, tema claro y bloqueo OLED cubriendo el botón.
- [x] C8: Actualizar README, MEMORY, CHANGELOG y AGENTS.
- [x] C9: Auditoría final con subagente Goldfish. Resultado: sin bugs de alta confianza. Se atendieron sus observaciones: solapamiento con la píldora de fase en 320 px (la etiqueta ahora muestra solo lo bebido) y la desactualización de este documento (nota al inicio).
- [x] C10: A pedido del usuario, reemplazar `prompt()`/`alert()` por el modal propio `#waterModal`: resumen con barra de llenado, cantidad personalizada (Sumar/Restar), capacidad con validación en línea, y cierre con X, overlay o Escape. *(Los accesos rápidos +100/+200/+250/+500 y la eliminación de la pulsación larga quedaron **reemplazados por C13**: +50/+100/+200/+500 y pulsación larga de 500 ms = modal.)*
- [x] C11: A pedido del usuario, igualar `.lock-unlock` (desbloqueo) al diseño de píldora de `.stage-lock-btn`, sin que la barra de progreso tape el candado y con el texto en una línea a 320 px.
- [x] C13: A pedido del usuario: toque corto = suma `waterMlPorToque` (configurable, 100 ml por defecto) y pulsación larga = abre el modal. Se elimina un bloque añadido aparte que volvía a usar `prompt()` en la pulsación larga. Accesos rápidos: +50/+100/+200/+500 ml. Verificado en el navegador: toque, pulsación sin doble acción, Shift+Enter, validación de ajustes, botella llena y persistencia.
- [x] C14: A pedido del usuario, añadir el concepto de **rellenar**: `waterMlDesdeRelleno`, `waterRellenos`, `rellenarBotella()` y `getWaterRemaining()`. El total bebido no tiene tope y el nivel de la botella es independiente. Se migran estados antiguos (`null` → derivado de lo consumido). El historial muestra "Agua: X ml (N rellenos)".
- [x] C15: A pedido del usuario, rehacer el modal con los componentes de la app (`cfg-section`, `custom-grid`, `export-row`, `btn-sec`, `progress-track`) en lugar de estilos propios. El aviso de botella vacía se muestra junto a "Rellenar botella".
- [x] C16: Auditoría EGM con dos subagentes Goldfish: uno de errores y otro de consistencia código/documentación. Correcciones:
    - click fantasma de iOS al cerrar el fondo del modal;
    - suma accidental tras una pulsación larga o con el menú contextual de Android;
    - aviso al recortar la cantidad por botella vacía;
    - el nivel ya no se pierde al reducir y restaurar la capacidad;
    - `parseMl` estricto;
    - en idle, Reiniciar conserva el agua;
    - el agua registrada tras terminar actualiza el historial;
    - el resumen copiable incluye el agua;
    - `aria-label` dinámico;
    - documentación alineada: C2, C3 y C10 marcados como reemplazados, AGENTS §5 reordenado y versión remitida a `VERSION`.
  Verificado en el navegador con una pulsación de 2 s seguida de un click tardío, el menú contextual, los recortes, la capacidad reducida y restaurada, Reiniciar en idle y el registro después de terminar.
- [x] C12: Verificar en el navegador a 360×640 y 320×568 en modo claro y oscuro: flujos del modal, validaciones, Escape y overlay, sin desbordes ni errores de consola.

