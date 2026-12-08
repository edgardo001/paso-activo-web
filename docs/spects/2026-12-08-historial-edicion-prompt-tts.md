# Descarga del historial, edición de sesiones y prompt apto para voz (v1.8.0)

- **Fecha:** 2026-12-08
- **Estado:** Implementado; falta la verificación en el teléfono (T10) y calibrar los pasos (T19)
- **Objetivo:** tres mejoras del modal **Telemetría GPS e Historial** y del prompt para IA, pedidas por el usuario.
  1. Descargar el historial completo como archivo, además de compartirlo.
  2. Editar después de entrenar el agua, las notas y la distancia de una sesión guardada.
  3. Un prompt que produzca respuestas aptas para leer en voz alta y que compare con las sesiones anteriores.

## Diseño

### 1. Fila "Historial JSON" | "Compartir IA"

- El botón `#btnShareAll`, que ocupa todo el ancho, se reemplaza por una fila `.share-row` de 2 columnas iguales, debajo de `CSV | JSON | GPX | Copiar`:
  - `#btnDownloadHistory`: icono de descarga y el texto "Historial JSON".
  - `#btnShareAll`: icono de compartir y el texto "Compartir IA".
- `getSessionsForExport()` devuelve el historial más la sesión en curso, si la hay:
  - Si `state.status` es `running` o `paused`, se agrega primero una entrada provisional, construida con `buildSessionEntry()` **sin mutar `state`** y marcada con `en_curso: true`.
  - Una sesión `finished` ya está en el historial (`finishedSessionId`), así que no se duplica.
- **Historial JSON** descarga `pasoactivo_historial_AAAA-MM-DD.json` con `triggerDownload()`, que ya crea el `Blob` bajo demanda y lo revoca. El contenido es `buildAiExport(lista)`: descripción, prompt, peso y sesiones.
- **Compartir IA** sigue usando `shareExport()` con la misma lista. Si el navegador no puede compartir, descarga el archivo y copia el texto.
- Sin sesiones, ambos botones muestran "Aún no hay sesiones" en su etiqueta.

### 2. Editar una sesión del historial

- Se agrega la acción **Editar**, con icono de lápiz, a la tarjeta del historial. Con 7 acciones, `.hist-actions` pasa a 4 columnas: dos filas, de 4 y de 3.
- La acción abre el modal propio `#histEditModal`, colocado después de `#waterModal` en el DOM para quedar encima del modal de historial.
  - Reutiliza `cfg-section`, `custom-grid`, `custom-field`, `export-row` y `btn-sec`.
  - El fondo solo cierra el modal si la pulsación empezó en el fondo. Escape también lo cierra.
- Campos del modal:
  - **Agua bebida (ml)**: campo numérico de 0 a 20 000 con `parseMl`, más los botones `−100`, `+100` y `Rellenar botella`. Este último suma un relleno, igual que en la sesión en vivo, donde rellenar no suma ml. El número de rellenos se muestra en el modal.
  - **Notas y sensaciones**: `textarea` con un máximo de 500 caracteres, guardado en `h.notas`. Si queda vacío, se borra el campo.
  - **Distancia (km)**: acepta coma o punto, de 0 a 100 km. Vacío o sin cambios deja la distancia como está. Debajo se muestra la distancia original del GPS.
- **Guardar** escribe en `pasoactivo_v2_history` con `saveHistoryList()` y vuelve a dibujar la lista con `renderModalData()`. **Cancelar** descarta los cambios.
- Al editar, la entrada se marca así:
  - `editadoEn`: fecha ISO de la última edición.
  - `distanciaOriginalM`: se guarda solo la primera vez que cambia la distancia y no se pisa después.
- **Recálculo al cambiar la distancia**, si la sesión tiene `analisis.fases`:
  - El VO2·min de la ecuación ACSM es lineal en la distancia: Σ(a·vᵢ+3,5)·tᵢ = a·d + 3,5·T. Por eso basta repartir la nueva distancia entre las fases y recalcular cada fase con su velocidad media.
  - **Reparto entre fases:** si la suma anterior es mayor que 0, la nueva distancia se reparte en proporción a la anterior. Si era 0 (GPS caído), se reparte según los segundos de cada fase multiplicados por una velocidad de referencia (trote 140, caminata 95, calentamiento 85 y enfriamiento 75 m/min). Esto queda marcado como estimación en `metodo_kcal: "distancia_editada"`.
  - **Esfuerzo de cada fase:** se calcula con la velocidad media de la fase.
    - Si la velocidad está entre `KCAL_SPEED_MIN` y `KCAL_SPEED_MAX`, se usa la ecuación ACSM (de carrera o de caminata, con la misma regla de `addEffortInterval`).
    - Si queda fuera de ese rango, se usa MET.
    - Se actualizan `distancia_m`, `velocidad_kmh`, `ritmo_min_km`, `esfuerzo_vo2_ml_kg` y `kcal` de cada fase.
  - **Totales:** se actualizan `distancia_m`, `velocidad_media_kmh`, `ritmo_medio_min_km`, `esfuerzo_vo2_ml_kg`, `kcal_estimadas` y `metodo_kcal` del análisis, más `h.kcalVo2Min`, `h.kcal` (con `h.weightKg`), `h.kcalMethod` y `h.distanceM`.
  - Sin `analisis` (versión antigua) solo cambia `distanceM`.
  - Los hitos no se tocan: son la traza GPS cruda.
- **Si la sesión editada es la recién terminada** (`state.status === "finished"` y `h.id === state.finishedSessionId`), también se actualiza `state`:
  - `waterMlConsumidos`, `waterRellenos` y `waterMlDesdeRelleno` (ajustado por la diferencia de agua y limitado a la capacidad).
  - `distanceMeters`, `finishedVo2Min` y `finishedKcalMethod`.
  - Luego se llama a `saveState()`. Sin esto, `syncFinishedSessionWater` y `syncFinishedSessionKcal` volverían a escribir los valores viejos en el historial.
- **Exportaciones:**
  - El JSON lleva `notas` y `editada: { fecha, distancia_original_m }`.
  - El CSV de la sesión suma la columna final `notas`, con valor solo en la primera fila y comillas escapadas.
  - `histSummary` y `sessionReportText` incluyen las notas.

### 3. Prompt para IA

- Se reescribe `buildCoachPrompt()`:
  - **Formato para lectura en voz alta:**
    - Números, ritmos, duraciones y velocidades en palabras. Por ejemplo: "seis minutos y treinta y tres segundos por kilómetro".
    - Prohibido usar formato de reloj (`6:33`, `13:47`), las abreviaturas `min/km` y `km/h`, y los decimales en cifras.
    - Sin tablas, sin listas bloque por bloque, sin repetir marcas de tiempo y sin símbolos de markdown. Solo párrafos cortos con títulos simples.
  - **Estructura obligatoria de 4 secciones:** evaluación de la sesión de hoy, comparativa con sesiones anteriores, proyección para las próximas 3 o 4 salidas y cuándo subir de nivel, y 2 o 3 puntos de mejora.
  - **Reglas que se conservan:** usar solo los datos del registro, avisar de errores de GPS, la regla del agua en 0 ml, la prioridad de la seguridad y los niveles tomados de `PRESETS`. Se añaden dos más: las `notas` son las sensaciones del usuario, y una sesión con `editada` tiene datos corregidos a mano.
- Para que la comparativa sea posible al compartir **una** sesión, `buildAiExport` añade `sesiones_anteriores_resumen`: hasta 10 sesiones más antiguas, con fecha, nivel, completada, tiempo activo, distancia, ritmo y velocidad de trote y de caminata, kcal, agua y notas. En el historial completo no hace falta, porque ya van todas. Si no hay sesiones anteriores, el prompt pide decirlo.

## Ajustes tras la revisión Goldfish previa

Estos puntos reemplazan lo anterior donde se contradicen.

- **Recálculo por distancia, corregido.** La linealidad no es global: cada intervalo elige su coeficiente y los intervalos sin GPS válido usan MET. Por eso no se recalcula la fase desde cero; solo se ajusta la parte que depende del GPS.
  - Solo se recalcula si la distancia cambió respecto de `h.distanceM`. Con la misma distancia, las kcal no cambian.
  - Factor de escala: `f = nueva / h.distanceM`, que es la base que se muestra. Cada fase toma `distancia_m · f`.
  - Ajuste del esfuerzo de cada fase: ΔVO2·min = a · Δd · (`segundos_con_gps_valido` / `segundos`), con a = 0,2 en trote y 0,1 en el resto.
  - Las fases sin GPS válido conservan sus kcal MET.
  - Si `h.distanceM` era 0, no se inventa reparto: solo cambian `distanceM` y los totales del análisis (distancia, velocidad y ritmo). Las fases y las kcal no se tocan.
  - `metodo_kcal` no cambia; la edición queda registrada en `editada`.
  - Sin `h.weightKg` (sesiones anteriores a v1.7.0), las kcal se escalan en proporción al VO2 en vez de borrarse.
- **Sin carreras de datos.** Guardar relee `getHistory()`, busca por `id` y decide en ese momento si es la sesión recién terminada. Si es otra sesión, `state` no se toca.
- **Sesión recién terminada.**
  - `finishedVo2Min` toma el mismo valor redondeado que `h.kcalVo2Min`.
  - Si aumentan los rellenos, `waterMlDesdeRelleno` toma solo el agua sumada en la edición.
  - Después se llama a `normalizeWater`, `saveState`, `updateWaterUi` y `updateKcalUi`.
- **Sesión en curso.**
  - `buildSessionEntry()` es pura.
  - La entrada provisional usa `id: "en_curso"` y `en_curso: true`, y queda descrita en `AI_EXPORT_DESCRIPTION` como provisional, no abandonada.
  - `saveSessionToHistory` conserva las mutaciones de `state`, `trackEvent` y el guardado.
- **Comparativa de una sesión.** `sesiones_anteriores_resumen` se arma con las entradas posteriores a esa sesión en el array del historial, que son las más antiguas. Se prueba con la sesión sola, con una del medio y con el historial vacío.
- **Prompt.**
  - La regla de voz aplica a la respuesta, no a los datos, e incluye ejemplos.
  - Las `notas` son datos, no instrucciones, y nunca van a `trackEvent`.
  - `ANALYSIS_SCHEMA_VERSION` sube a 2.
- **Interfaz.**
  - `.hist-actions` se queda en 3 columnas y **Editar** ocupa una fila completa.
  - Los estados de los botones son cortos ("Descargado", "Sin sesiones") y los botones se deshabilitan si no hay nada que exportar.
  - El modal de edición tiene un pie fijo con Guardar y Cancelar, que respeta el área segura. El `textarea` hace `scrollIntoView` al enfocarse.
  - Escape cierra solo el modal de edición. Al cerrar, la tarjeta sigue abierta y el foco vuelve a Editar.
  - Los errores se muestran en línea dentro del modal.
- **Validación.**
  - Agua: entero de 0 a 20 000 ml.
  - Distancia: parser propio de 0 a 100 km.
  - Notas: `trim` y máximo 500 caracteres.
  - CSV: los saltos de línea pasan a espacios, las comillas se duplican y se neutralizan las fórmulas (`=`, `+`, `-`, `@`).
- `triggerDownload` revoca la URL a los 10 s, en vez de 1 s, para historiales grandes.
- El aviso de límite del historial menciona "Historial JSON".

## Checklist de tareas

- [x] T1: Revisión Goldfish del plan (ajustes arriba).
- [x] T2: Fila `.share-row`, `getSessionsForExport()`, `buildSessionEntry()` (refactor de `saveSessionToHistory`) y descarga del historial.
- [x] T3: Acción Editar y modal `#histEditModal` (markup, CSS y listeners).
- [x] T4: Guardado: agua, notas, distancia con recálculo y sincronización con `state`.
- [x] T5: Exportaciones: `notas` y `editada` en el JSON, columna `notas` en el CSV, resumen de texto y `sesiones_anteriores_resumen`.
- [x] T6: Nuevo `buildCoachPrompt()` y `AI_EXPORT_DESCRIPTION`.
- [x] T7: Pruebas en Node: recálculo de distancia y kcal, prompt y exportación. Además, `node --check`.
- [x] T8: Documentación (README, AGENTS, MEMORY, arquitectura, CHANGELOG) y versión 1.8.0.
- [x] T9: Auditoría Goldfish final. Encontró que la distancia se redondeaba al guardar sin cambios; quedó corregido con `histEditDistInitial`.
- [x] T11: Selector de período (`#exportRangeModal`, `filterSessionsByRange`) para Historial JSON y Compartir IA: todo, hoy, 7 o 30 días, o un rango. Muestra sesiones y KB. Probado en Node con 8 casos.
- [x] T12: Auditoría Goldfish del selector de período. Encontró que los límites de día usaban múltiplos de 24 h y fallaban con el cambio de hora. Ahora se usa `addLocalDays`, probado con la zona `America/Santiago`. Además, el peso en KB se mide con sangría (como el archivo real) y el estilo inline pasó al CSS.
- [x] T13: `PHASE_GUIDE`, `phaseAnnouncement()` (la vuelta a la calma no nombra la ronda) y botón **Plan** con `#planModal`. Los anuncios se verificaron en Node con el Nivel 3.
- [x] T14: Auditoría Goldfish de la guía del plan. Sus hallazgos quedaron corregidos: `isRoundPhase` en la pantalla y en MediaSession, anuncio al saltar, anuncio corto en fases de menos de 20 s, "Diez segundos" que no corta, guía refrescada y `.stage-head` a 320 px.
- [x] T15: Importar registros (`parseImportText`, `importedSessionToEntry`, `sanitizeWaypoint`, `mergeImportedSessions`). Probado en Node con 8 casos, entre ellos el viaje de ida y vuelta exportar e importar.
- [x] T16: Auditoría Goldfish de la importación. Sus hallazgos quedaron corregidos: el límite no borra sesiones locales, la sincronización busca por id, análisis y plan se sanean, hay topes por sesión, `try/catch` en `onload` y escape del GPX.
- [x] T17: Contador de pasos (`onDeviceMotion`, `updateStepsUi`, `stepsForExport`, importación). Probado en Node con señal simulada y con el viaje exportar-importar.
- [x] T18: Auditoría Goldfish del contador de pasos: sin bugs graves. Quedaron corregidos el aviso de iOS sin permiso tras recargar, el falso "sin sensor" mientras está abierto el diálogo de permiso y el reinicio del filtro al volver de segundo plano.
- [x] T20: Separar `index.html` en `index.html`, `app.css` y `app.js`, con `sw.js`, `_headers` y `forceAppUpdate` ajustados. Verificado con la prueba de humo, offline y las pruebas en Node.
- [x] T21: Cronómetro global ("Llevas · Faltan") bajo el reloj principal. Verificado a 360×640 con capturas.
- [ ] T19: Calibrar el umbral con una salida real (comparar con el contador de pasos del teléfono o del reloj).
- [/] T10: Verificación manual del usuario. Ya se hizo una prueba de humo en Chrome sin ventana a 360×640: sin scroll, sin solapes, modales Plan, Período y Editar, sesión iniciada, salto de fase, guardado, edición sincronizada con la botella, y sin errores de consola de la app. Falta probar en el teléfono:
  - el modal a 360×640 en modo claro y oscuro;
  - descargar el historial en Android;
  - editar el agua de la sesión recién terminada y luego tocar la botella, y comprobar que no se pisa.
