# Progresión de niveles, insignias y etapa Intermedio

- **Fecha:** 2026-12-08
- **Estado:** Completado (v1.10.0). Falta calibrar los umbrales con uso real.
- **Objetivo:** saber cuándo se supera un nivel, premiar la constancia con insignias de bronce, plata y oro, y agregar una etapa **Intermedio** después de los niveles actuales, que pasan a llamarse etapa **Principiante**. Pedido del usuario.
- **Fuera de alcance:** la etapa **Avanzado**. Necesita fases nuevas ("rápido" y "suave") y un criterio de ritmo con GPS, así que tendrá su propio plan.

## Decisiones del usuario (2026-12-08)

- Se puede seguir eligiendo **cualquier nivel**. El progreso solo informa y sugiere; **nunca bloquea**.
- Superar un nivel implica superar los anteriores.
- La regla para superar crece con la etapa:

  | Etapa | Sesiones válidas | Tiempo mínimo |
  |---|---|---|
  | Principiante | 3 | 5 días |
  | Intermedio | 4 | 10 días |
  | Avanzado (futuro) | 6 | 21 días |

- Al terminar se pregunta **"¿Cómo te sentiste?"**: fácil, justo o muy duro.
- **Insignias** por nivel según cuántas veces se repite: bronce, plata y oro.

## Diseño

### 1. Niveles y etapas

- `PRESETS` sigue siendo la única fuente de verdad.
  - Se agregan `int1` a `int6`, con los nombres "Intermedio 1" a "Intermedio 6".
  - `lvl1` a `lvl6` **no cambian** de clave ni de nombre ("Nivel 1"…), porque el historial guarda ese nombre.

| Clave | Plan | Trote |
|---|---|---|
| `int1` | 12 min trote / 1 min caminata × 2 | 24 min |
| `int2` | 15 / 1 × 2 | 30 min |
| `int3` | 20 min continuo (`continuous: true`, `rounds: 1`, `walkMin: 0`) | 20 min |
| `int4` | 25 min continuo | 25 min |
| `int5` | 30 min continuo | 30 min |
| `int6` | 35 min continuo | 35 min |

- **`buildPlan()` con preset continuo** (`PRESETS[state.preset] && PRESETS[state.preset].continuous`): **no genera ningún segmento `walk`**, con o sin `skipWarmup`.
  - Con calentamiento queda: calentamiento, trote, vuelta a la calma.
  - Con `skipWarmup` queda un solo segmento de trote.
  - Ojo: hoy `Math.max(0.1, Number(walkMin) || 1)` convierte 0 en 1 minuto. La regla se basa en el flag, no en `walkMin`.
- **Una sola ronda** (`totalRounds === 1`), en un continuo o en A medida:
  - `isRoundPhase()` exige `seg.totalRounds > 1`.
  - `#roundIndicator` muestra "Trote continuo" en el trote.
  - Al terminar muestra "Sesión finalizada", no "1 rondas finalizadas".
  - La guía del plan (`renderPlanGuide`) muestra el tiempo del trote sin "por ronda", y su nota dice "Un solo bloque de trote, sin pausas.".
- Al elegir un continuo, el clic del grid copia `walkMin = 0` a `state` y a `#inpWalk`. Si después se edita ese campo, la app pasa a A medida y lo fuerza a 0,1. Es aceptable.
- **Etapas:** `STAGES = [{ key, name, levels: [claves], sessions, minDays }]`, la única tabla de números.
  - Principiante: 3 sesiones, 5 días.
  - Intermedio: 4 sesiones, 10 días.
- **Orden global:** el de `STAGES`.

### 2. Sesión válida para el nivel K

Una entrada del historial es válida para K si cumple todo lo siguiente:

1. **Es del nivel K.**
   - Primero se usa `plan.nivel_clave`, que es nuevo. Si no existe, el nombre `preset` se mapea con los nombres de `PRESETS`.
   - **A medida nunca cuenta.**
2. **Trote real ≥ 90 % del planificado.**
   - El trote real es `analisis.fases` con `tipo "trote"` y su campo `segundos`. Ya excluye pausas y tramos saltados (`fromSec`) en `computeSessionEffort`, como confirmó la revisión.
   - El trote planificado es `plan.trote_planificado_s`, que es nuevo y se calcula como **la suma de los segmentos `run` de `buildPlan()`**. En entradas antiguas sale de `PRESETS[K]`: `runMin · 60 · rounds`.
   - Sin `analisis` o sin fase de trote, **no es válida**. Nunca se inventa trote.
3. **`sensacion !== "muy_duro"`.** Si no hay respuesta, la sesión cuenta.
4. **No tiene `cerradaAlReabrir: true` sin confirmar** (ver §5).

**Día de la sesión:** `toDateInputValue(new Date(entry.id))`. El id es el instante de término, y una sesión que cruza la medianoche cuenta para el día en que terminó. Nunca se interpreta el texto `date`.

### 3. Estado del nivel e insignias

Sea **N** el número de sesiones de la etapa y **D** su tiempo mínimo. "Días" son los días de calendario distintos con al menos una sesión válida.

| Estado | Condición |
|---|---|
| **Bronce** (superado) | Al menos N días, y `(último − primero + 1) ≥ D` en días de calendario. Se mide con `dayDiff` (`Date.UTC` sobre "AAAA-MM-DD"), nunca restando instantes locales. |
| **Plata** | Bronce y al menos 2N días. |
| **Oro** | Bronce y al menos 3N días. |

- Los umbrales quedan en 3, 6 y 9 para Principiante, y en 4, 8 y 12 para Intermedio.
- **"Faltan X días":** si hay N días pero no alcanza el tiempo mínimo, X = `dayDiff(hoy, primero + D − 1)`, mínimo 0 (`faltanDias`). En 0, la interfaz dice "una sesión más": esperar sin entrenar no da la insignia.
  - La revisión detectó que la fórmula anterior ("entre el primero y el N-ésimo") podía bloquear el nivel para siempre. Esta usa el último día, así que sesiones posteriores sí destraban el bronce.
- **Superado por un nivel superior:** el nivel no tiene medalla propia, y en el orden global existe un nivel posterior con bronce.
- **Precedencia de lo que se muestra:**
  1. medalla propia;
  2. check de "superado por un nivel superior";
  3. avance "2/3", "3/3 · faltan X días" o "3/3 · una sesión más";
  4. nada.
- **Nivel sugerido:** el primero, en el orden global, que no tiene medalla ni check. Si no queda ninguno, "Todas las etapas completadas".

### 4. Registro de progreso persistente

- **Clave nueva:** `pasoactivo_v2_progress` = `{ version: 1, niveles: { lvl3: { "2026-12-08": <id> } } }`.
  - Guarda un id por día: la primera sesión válida de ese día.
  - Hace falta porque `HISTORY_MAX = 60` rota el historial.
- **`syncProgressFromHistory()`:**
  - Por cada nivel, los días **cuyo id está en el historial** se recalculan desde cero con las entradas presentes: la primera sesión válida de ese día.
  - Los días cuyo id **ya no está** en el historial, porque rotó, se conservan.
- **Eliminar una sesión** (acción `delete`): antes de borrarla se quitan del registro los días con su id, y después se sincroniza. Así, borrar a propósito no deja medallas fantasma.
- **Cuándo se sincroniza:** al cargar, después de guardar una sesión, al responder la sensación, al guardar una edición, al importar y al eliminar.
- **`computeProgress(registro, hoy)`** es una función pura. Devuelve, por nivel, `{ dias, insignia, superadoPorSuperior, faltanDias }`, y además `sugerido` y `etapaActual`.

### 5. Al guardar una sesión: "¿Cómo te sentiste?"

- **`onSessionSaved(id)` es una función única** que llaman las dos rutas de cierre:
  - `finishWorkout()`, cuando se pulsa Terminar;
  - el autocierre de `render()` al llegar al final del plan, que también ocurre al arrancar la app y en `onWakeSync`.
- **Cierre tardío:** solo en el autocierre de `render`. La entrada se marca `cerradaAlReabrir: true` (y `cierreTardioMin` si hubo retraso) cuando:
  - el cierre llega más de **15 minutos** después del fin teórico (`Date.now() − (startTimestamp + total·1000 + pausas)`), o
  - la app no estuvo activa durante más del **10 % del trote** planificado: `state.lastAliveTs` quedó atrás más de 90 s (añadido tras la revisión EGM; antes, dejar de correr en el minuto 22 de 30 y volver a los 10 minutos contaba como sesión completa).
  - El modal muestra la casilla **"Sí, la hice completa"**. Si está marcada al responder, **incluso al Omitir** (decisión del usuario, 2026-12-08), se quita la marca. Si no, la marca se queda y la sesión no cuenta.
  - La revisión mostró por qué: una sesión olvidada se autocierra y `computeSessionEffort` cuenta todo el plan como trote.
- **Modal `#finishModal`:**
  - Se abre **2,5 s** después de `onSessionSaved`, para no tapar el confeti y el inicio de la voz. Si la página está oculta, se abre al volver a estar visible.
  - `state.feelingPendingId` y `state.feelingMedalBefore` persisten. Al recargar, si la entrada sigue en el historial y terminó hace menos de 12 h, el modal se reabre y anuncia la insignia igual (decisión del usuario, 2026-12-08); si no, se descarta.
  - Iniciar otra sesión o confirmar Reiniciar cancela el modal pendiente.
  - **Pregunta:** "¿Cómo te sentiste?", con tres botones grandes (**Fácil**, **Justo** y **Muy duro**) y **Omitir**.
    - Tocar el fondo, pulsar Escape o cerrar con la X equivale a Omitir.
    - El fondo solo cierra si la pulsación empezó en el fondo, como en los demás modales.
  - **Al responder:**
    1. Se guarda `sensacion` en la entrada, buscada con `findHistoryIndex(state.finishedSessionId)`.
    2. Se sincroniza el progreso y se vuelve a pintar el grid.
    3. El modal pasa a la vista de resultado, con un botón **Listo**.
  - **Textos del resultado** (ejemplos; los literales están en `showFinishResult`):
    - "Sesión válida para el Nivel 3: 2 de 3."
    - "3 de 3: faltan 2 días para superar el nivel."
    - "Nivel 3 superado: insignia de bronce." (o de plata u oro), con su medalla SVG.
    - "Esta sesión no cuenta para subir: hiciste el 72 % del trote y se necesita el 90 %." El porcentaje se trunca (89,6 % se muestra como 89 %).
    - Una segunda sesión válida el mismo día: "ya habías entrenado este nivel hoy: cuenta un día por nivel."
    - "Muy duro no cuenta para subir. Repite este nivel antes de avanzar."
    - Si se superó un nivel: "Siguiente nivel sugerido: Nivel 4." Si esta sesión completó la etapa: "Etapa Principiante completada." (no se repite si ya lo estaba).
  - **A medida:** pregunta la sensación, pero el resultado solo dice "Sensación guardada".
- **Analytics:** `trackEvent("nivel_superado", { nivel, insignia })` solo se dispara aquí, y solo si la insignia del nivel **subió por esta sesión**. Nunca al sincronizar al cargar o al importar. La primera carga muestra las medallas del historial existente sin ningún aviso.

### 6. Edición posterior

- **`#histEditModal`** agrega la sensación: sin registro, fácil, justo o muy duro.
  - Si cambia, `progressChanged = true`, pero **no** marca `editadoEn`. Esa marca significa "corrigió agua, notas o distancia" (AI_EXPORT_DESCRIPTION).
  - Si la entrada tiene `cerradaAlReabrir`, aparece también la casilla "La hice completa".
  - Después de guardar se sincroniza el progreso y se vuelve a pintar el grid.
- El botón de la tarjeta pasa de "Editar agua, notas o distancia" a "Editar sesión".
- La tarjeta del historial muestra la sensación ("• Justo") y el CSV gana la columna `sensacion`.

### 7. Selector de niveles (drawer)

- **`renderPresetGrid()`** genera `#presetGrid` desde `STAGES` y `PRESETS`. Se **quitan** los botones fijos de index.html y queda solo el contenedor.
  - Se llama **antes** de `syncConfigControls()` y `updateConfigLock()` en el arranque.
  - Cada regeneración vuelve a aplicar `active` y `disabled`.
- **Encabezado de cada etapa:** "Principiante · 2 de 6 superados". El check cuenta como superado.
- **Cada botón:**
  - el nombre;
  - la descripción: "3m trote / 1.5m cam. ×4" o "20m trote continuo";
  - la línea de estado, según la precedencia de §3;
  - la etiqueta "Sugerido".
  - El estado se repite en `aria-label`. Las medallas son SVG inline con `aria-hidden`.
- **Tokens nuevos:** `--medal-gold`, `--medal-silver` y `--medal-bronze`, en `:root` y en `body.light-theme`.
- **A medida** queda al final, aparte.

### 8. Exportación e importación

- **Ubicación única de los datos nuevos:**
  - `plan.nivel_clave` y `plan.trote_planificado_s`;
  - en la raíz de la entrada, `sensacion` y `cerradaAlReabrir`.
- **`sessionForExport`:** el plan sale tal cual, más `sensacion`, `cerrada_al_reabrir` y `cierre_tardio_min`.
- **`sanitizePlan`** acepta `nivel_clave`, solo si existe en `PRESETS`, y `trote_planificado_s`, solo si es un número positivo.
- **`importedSessionToEntry`** lee `sensacion`, validada contra los 3 valores, `cerrada_al_reabrir` o `cerradaAlReabrir` (acepta ambos nombres en los dos formatos) y `cierre_tardio_min`.
- **`parseImportData`** (nuevo) devuelve `{ items, registro }`. `parseImportText` sigue devolviendo la lista.
  - Orden al importar: primero se une el registro (solo se agregan días que faltan, saneados), después las sesiones y al final `syncProgressFromHistory`.
  - El registro se sanea así: claves de nivel de `STAGES` más claves desconocidas que no sean de `PRESETS` (de una versión futura, se conservan), fechas `AAAA-MM-DD` válidas e ids numéricos.
  - Antes de recortar las importadas que no caben en el historial, su día se guarda en el registro (como si rotaran).
- **`buildAiExport`** agrega `progreso`:
  - `etapa_actual`, `nivel_sugerido` y `todas_las_etapas_completadas`;
  - `niveles: [{ nivel, etapa, estado, dias_validos, dias_requeridos, insignia }]`, con `estado` ∈ `superado`, `superado_por_nivel_superior`, `en_progreso`, `sin_empezar`;
  - `registro`.
- **Esquema:** `ANALYSIS_SCHEMA_VERSION` pasa a 3, y se actualiza `AI_EXPORT_DESCRIPTION`.
- **`presetLadderText`** usa plantillas explícitas:
  - intervalos: "Nivel 3: 3 min trote / 1.5 min caminata x 4";
  - continuos: "Intermedio 3: 20 min de trote continuo".
  - Formato real: "Etapa Principiante (Nivel 1: …; …). Etapa Intermedio (…)".
- **Prompt:** en "Tres. Proyección" pide usar `progreso` y `sensacion`, y no recomendar subir de nivel después de una sesión "muy duro".

### 9. Pruebas

- **En Node, en el scratchpad y sin commit**, con el mismo mecanismo que t5–t14: se recortan funciones de `app.js` con `eval`. AGENTS.md no cambia: el repositorio sigue sin tests automatizados.
- **En Chrome sin ventana a 360×640**, con un script en el scratchpad que lo controla por CDP (Chrome DevTools Protocol).

## Checklist de tareas

- [x] T1: PRESETS Intermedio y `continuous`; `STAGES`; `buildPlan` sin caminata en continuos; `isRoundPhase` con `totalRounds > 1`; textos "Trote continuo" y "Sesión finalizada"; guía del plan.
- [x] T2: `currentPlanInfo` con `nivel_clave` y `trote_planificado_s`, sumado desde los segmentos.
- [x] T3: Registro: `loadProgress`, `saveProgress`, `sessionValidity`, `syncProgressFromHistory`, `computeProgress` y la eliminación por id.
- [x] T4: `onSessionSaved` en las dos rutas, cierre tardío, `#finishModal` con resultado, `feelingPendingId` y analytics.
- [x] T5: `renderPresetGrid()` con etapas, estado, insignias y "Sugerido"; tokens; orden de arranque.
- [x] T6: Edición: sensación, "La hice completa", tarjeta, CSV y texto del botón.
- [x] T7: Exportación e importación: `sanitizePlan`, `sensacion`, `parseImportData {items, registro}`, `progreso`, esquema 3, `presetLadderText` y prompt.
- [x] T8: Pruebas en Node: validez, un día por sesión, bronce con el último día, plata y oro con bronce, faltan días, check, sugerido, rotación, eliminación, cambio de hora e ida y vuelta de la importación.
- [x] T9: Prueba de humo en Chrome a 360×640: grid, modal, continuo y sin scroll ni errores.
- [x] T10: Documentación y versión.
- [x] T11: Auditoría Goldfish final. Corregidos: cerrar el modal con la X, el fondo o Escape mientras pregunta equivale a Omitir y muestra el resultado (antes se perdía el aviso de la insignia); iniciar o reiniciar cancela el modal pendiente.
- [x] T12: Revisión EGM completa (6 revisores y sintetizador). Corregidos en el código:
  - trote no observado (`lastAliveTs`): marca `cerradaAlReabrir` si falta más del 10 % del trote;
  - porcentaje truncado, `isFeel` con `hasOwnProperty`;
  - Reiniciar cancela el modal solo al confirmar, y lo guarda;
  - la insignia se anuncia tras recargar (`feelingMedalBefore`);
  - importar acepta ambos nombres y `cierre_tardio_min`, y guarda el día de las sesiones recortadas;
  - registro: copia `_bak` si está dañado, no sobrescribe versiones futuras, conserva claves desconocidas y libera espacio si falta;
  - textos: mismo día y etapa ya completada.
  - Documentación: diagrama Mermaid que no renderizaba, spec, CHANGELOG, MEMORY §2 y §4, AGENTS y README.
  - Prueba nueva: t14.
