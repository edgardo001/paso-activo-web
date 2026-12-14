# Arquitectura

Cómo está construido PasoActivo por dentro. El código vive en `index.html` (markup), `app.css` (estilos) y `js/` (lógica, 21 scripts en orden de carga; ver la tabla de [`AGENTS.md`](../AGENTS.md) §2); este documento explica su estructura lógica sin repetir cada línea.

---

## 1. Principios

| Principio | Consecuencia práctica |
|---|---|
| **Sin build, scripts clásicos** | `index.html` (markup), `app.css` (estilos) y `js/NN-*.js` (lógica). Comparten el ámbito global, sin build ni módulos. Antes de la v1.8.0 todo estaba en `index.html`; hasta la v1.10.0, la lógica en un solo `app.js`. |
| **Offline-first** | Cero peticiones de red en tiempo de ejecución. El Service Worker solo sirve la propia app. |
| **Tiempo absoluto** | La duración se deriva de `Date.now()`, nunca de un contador que avanza. |
| **Degradación silenciosa** | Cada API del navegador está aislada en su propio `try/catch`. |
| **Datos locales** | `localStorage` es la única persistencia; no existe backend. |

## 2. Flujo de datos

```mermaid
flowchart TD
    UI["Interfaz móvil"] -->|"iniciar / pausar / saltar"| STATE["state<br/>objeto único"]
    STATE --> PLAN["buildPlan()"]
    PLAN --> SEG["segments[]<br/>totalDurationSec"]
    STATE --> CLOCK["getElapsedSec()<br/>Date.now() - start - pausas"]
    CLOCK --> RENDER["render() cada 250 ms"]
    SEG --> RENDER
    RENDER --> PHASE["getSegmentAt()<br/>fase activa"]
    RENDER --> TIP["getDynamicTip()<br/>consejo cada 25 s"]
    RENDER --> WP["recordWaypoint()<br/>hitos"]
    RENDER --> MEDIA["MediaSession + WakeLock"]
    RENDER --> VIEW["Pantalla, cuenta atrás, tema"]
    STATE --> LS[("localStorage")]
    LS --> STATE
    STATE --> EXPORT["CSV / JSON / portapapeles"]
```

`state` se serializa completo en `pasoactivo_v2_state` en cada cambio relevante, de modo que recargar la página reanuda la sesión sin perder precisión.

## 3. Motor de tiempo

```js
elapsedMs = Date.now() - state.startTimestamp - state.totalPausedMs
```

- `startTimestamp`: instante absoluto del inicio (o de la reanudación).
- `totalPausedMs`: suma acumulada de pausas.
- `pausedAt`: instante de la pausa en curso, para no contar tiempo pausado.

`setInterval(render, 250)` **solo redibuja**; nunca acumula tiempo. Por eso el cronómetro sigue exacto tras bloquear el móvil o cambiar de pestaña. Al volver, `onWakeSync()` (en `visibilitychange`, `pageshow` y `focus`) relanza Wake Lock y el watch GPS, y repinta con el tiempo real.

### Resincronización al volver a la app

```mermaid
sequenceDiagram
    autonumber
    participant OS as Sistema
    participant P as Página
    participant W as WakeLock
    participant G as GPS
    OS->>P: visibilitychange / pageshow / focus
    P->>P: onWakeSync()
    alt state.status === "running"
        P->>W: requestWakeLock()
        P->>G: startGeoWatch()
        P->>P: render() con Date.now()
    else en pausa o detenida
        P-->>OS: no hace nada
    end
```

### Estados de la sesión

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> running: iniciar
    running --> paused: pausa
    paused --> running: reanudar
    running --> finished: elapsed >= totalDurationSec
    finished --> idle: reiniciar
    finished --> [*]: guarda historial
```

## 4. Construcción del plan

`buildPlan()` es determinista y se recalcula en cada `render()`:

1. Normaliza entradas: un valor 0 o vacío pasa a 1; después, `runMin ≥ 0.1`, `walkMin ≥ 0.1` y `rounds ≥ 1`. Cada bloque dura al menos 5 s.
2. Si **no** es `custom` y `skipWarmup === false`, antepone `CALENTAMIENTO` (300 s).
3. Inserta `rounds` bloques `TROTE SUAVE` / `CAMINATA RÁPIDA` alternados.
   - Tras cada trote va una caminata, salvo en la última ronda sin calentamiento (A medida). Con calentamiento, la sesión termina caminando antes del enfriamiento.
   - En los planes continuos (`continuous: true`) no hay ninguna caminata.
4. Si **no** es `custom` y `skipWarmup === false`, añade `VUELTA A LA CALMA` (300 s).
5. Encadena `startSec`/`endSec` y fija `totalDurationSec`.

**Presets continuos** (`continuous: true`, Intermedio 3 a 6): no generan **ninguna** caminata, con o sin calentamiento. La regla depende del flag, no de `walkMin: 0`, porque la normalización del paso 1 lo convertiría en un minuto. Con una sola ronda (`totalRounds === 1`), `isRoundPhase()` es falso: la pantalla dice "Trote continuo" y la voz no anuncia "Ronda 1 de 1".

```mermaid
flowchart LR
    P{"Preset"} -->|"Nivel 1-6 / Intermedio 1-2"| I["Calentamiento, luego trote y caminata x rondas,<br/>luego vuelta a la calma"]
    P -->|"Intermedio 3-6 (continuous)"| C["Calentamiento, un solo trote,<br/>vuelta a la calma"]
    P -->|"A medida"| M["Trote y caminata x rondas<br/>(sin calentamiento)"]
    C -->|"skipWarmup"| C2["Solo el trote"]
```

> El preset `custom` no genera calentamiento ni enfriamiento: empieza en el trote configurado. Es intencional (ver `MEMORY.md`).

### Segmento

```js
{
  type,                        // warmup | run | walk | cooldown
  label,                       // "TROTE SUAVE", "CAMINATA RÁPIDA", ...
  shortName,                   // etiqueta corta para la UI
  duration, color,
  round, totalRounds,
  startSec, endSec             // calculados al final de buildPlan()
}
```

`getSegmentAt(elapsedSec)` devuelve el primer segmento con `elapsedSec < endSec`. Un cambio de índice dispara `CAMBIO_FASE`, pitido y locución.

## 5. GPS y distancia

- `navigator.geolocation.watchPosition` con `enableHighAccuracy: true`.
- Se descartan fixes con `accuracy > 55 m` (no actualizan posición ni distancia).
- La distancia acumulada en tiempo real usa Haversine con un umbral de salto dinámico según el tiempo entre lecturas (`max(250, 50 + dtSec * 12)`), además de un respaldo por suma de tramos entre waypoints válidos (`computeWaypointDistanceM`) al finalizar o guardar en el historial.
- Distancia entre fixes con **Haversine** (`R = 6371000 m`), sumada en `state.distanceMeters`.
- Cada hito guarda latitud, longitud, precisión y distancia acumulada; si no hay fix, `lat`/`lng` son `null`.
- Sin permiso, `gpsStatus` pasa a error y la sesión continúa sin distancia.

## 6. Audio, voz y sesión en segundo plano

| Recurso | Uso |
|---|---|
| `AudioContext` | Pitidos de cambio de fase, cuenta atrás y aviso de retorno. |
| `speechSynthesis` (es) | Anuncios de fase, "Diez segundos" y "Mitad del camino…". |
| `<audio>` con WAV silencioso en `data:` | Mantiene viva la sesión con la pantalla bloqueada; nunca usa `Blob`. |
| `MediaSession API` | Metadatos y controles en el lockscreen. |
| `Screen Wake Lock` | Evita que se apague la pantalla mientras corre la sesión. |

El audio de fondo es opcional (`state.keepBg`).

## 7. Persistencia

| Clave | Contenido |
|---|---|
| `pasoactivo_v2_state` | Sesión en curso completa (ver [`MEMORY.md`](../MEMORY.md) §2). |
| `pasoactivo_v2_history` | Últimas 60 sesiones (`HISTORY_MAX`; array, más reciente primero). Si falta espacio, `saveHistoryList` descarta las más antiguas hasta que quepa la nueva. |
| `pasoactivo_v2_progress` | Registro de progresión: `{ version, niveles: { lvl3: { "AAAA-MM-DD": idSesion } } }`. Sobrevive a la rotación del historial (ver §9c). |

Exportaciones desde el estado actual: CSV (una fila por hito), JSON (objeto `state`) y resumen al portapapeles. Las descargas usan `Blob` + `URL.createObjectURL`, siempre con `revokeObjectURL` a 1 s.

## 7b. Carga de los scripts

Los 21 archivos de `js/` son scripts clásicos al final de `<body>`, sin `defer` ni `async`. El navegador los ejecuta en orden y comparten el ámbito global: una función de `08-almacen.js` se llama igual desde `14-render.js`.

```mermaid
flowchart TD
    H["index.html: html class booting<br/>(no acepta toques)"] --> D["01-datos y 02-dom:<br/>constantes, state y el"]
    D --> F["03 a 18: solo declaran funciones<br/>(13, 14, 15: algunos listeners)"]
    F --> E["19-eventos: registra los listeners"]
    E --> B["20-arranque: loadState (stateLoaded = true),<br/>sincroniza, pinta y quita booting"]
    B --> P["21-pwa: registra el Service Worker"]
```

- **Regla de carga** (`AGENTS.md` §4, regla 10): lo que se ejecuta al cargar solo usa nombres del mismo archivo o de uno anterior. Un nombre posterior lanza `ReferenceError`, y como los archivos siguientes se ejecutan igual, la app quedaría a medias. `tests/cargar.js` ejecuta los archivos uno por uno para detectarlo.
- **Protecciones del arranque:** mientras carga, `<html class="booting">` desactiva los toques (`pointer-events: none`), y `saveState()` no escribe hasta que `loadState()` corrió. Sin ellas, un toque entre dos scripts podía guardar el `state` por defecto encima de la sesión guardada. El arranque quita `booting` en un `finally`: si falla, la app sigue respondiendo y Forzar actualización queda disponible. Si un archivo de `js/` no carga, el arranque nunca corre y la página queda sin toques en vez de medio rota.

## 8. PWA

```mermaid
flowchart TD
    REQ["fetch del navegador"] --> Q{"¿Navegación, texto/html,<br/>app.css o js/*.js?"}
    Q -->|"Sí"| NET["Red primero"]
    NET -->|"Respuesta OK"| STORE["Guarda copia en caché"]
    STORE --> RESP["Devuelve respuesta"]
    NET -->|"Sin red"| FALL["Caché<br/>(HTML: fallback index.html / privacidad.html)"]
    Q -->|"No (estáticos)"| CACHE["Caché primero"]
    CACHE -->|"Hit"| RESP
    CACHE -->|"Miss"| FETCH["Red"]
    FETCH -->|"OK"| STORE2["Guarda copia en caché"]
    STORE2 --> RESP
```

- `manifest.json`: `id: "./"`, `display: standalone`, `start_url: "./"`, iconos `any` + `maskable`.
- `sw.js` limpia la marca de redirección (`cleanRedirect`, eliminando `content-encoding` y `content-length`, sin `Blob`) al precachear y responder desde caché para sobrevivir a las redirecciones `308` de Cloudflare Pages sin conexión.
- Rutas relativas para sobrevivir a despliegues en subruta.
- Subir `CACHE_VERSION` en `sw.js` es el mecanismo de invalidación.

## 9. Constantes de referencia

| Constante | Valor |
|---|---|
| Filtro de precisión GPS | 55 m |
| Radio terrestre (Haversine) | 6 371 000 m |
| Rotación de consejos | 25 s |
| Consejo hablado | a los 40 s de la fase (ventana de 5 s), si quedan > 15 s |
| Aviso hablado | 10 s restantes |
| Pitidos finales | últimos 3 s |
| Aviso ida y vuelta | `totalDurationSec / 2` |
| Refresco de UI | 250 ms |
| Historial máximo | 60 sesiones (`HISTORY_MAX`, ≈ 1 mes a 2 sesiones/día); aviso desde 55 |
| Sesión válida para subir de nivel | ≥ 90 % del trote planificado (`PROGRESS_MIN_RUN_RATIO`) |
| Cierre tardío | autocierre > 15 min después del fin teórico (`LATE_CLOSE_MS`) |
| Modal "¿Cómo te sentiste?" | 2,5 s después de guardar; se reabre tras recargar si la sesión tiene < 12 h |
| Anillos del reloj | `--ring-size: min(clamp(150px, calc(var(--app-h, 100dvh) - 470px), 290px), 78vw)` |

## 9a. Anillos del reloj

Dos `<circle>` con `pathLength="100"` alrededor de `#clockDigits`. En cada `render()`, `setRing(circle, pctQueFalta)` ajusta `stroke-dashoffset`: la línea muestra **lo que falta** y se va vaciando. No hay transición CSS, porque al cambiar de fase el anillo interior daría la vuelta hacia atrás.

```mermaid
flowchart LR
    R["render() cada 250 ms"] --> T["Exterior #ringTotal<br/>(total - elapsed) / total"]
    R --> F["Interior #ringPhase<br/>segRemaining / seg.duration<br/>color --phase-color"]
    T --> S["setRing: dashoffset = 100 - %<br/>oculto con 0 %"]
    F --> S
```

## 9b. Calorías y análisis procesado

Las calorías se **derivan** de los hitos y de los segmentos del plan. No hay contador de tiempo, igual que el motor de tiempo. El detalle está en [`spects/2026-12-03-calorias.md`](spects/2026-12-03-calorias.md).

```mermaid
flowchart LR
  W[state.waypoints] --> C[computeSessionEffort]
  S[segments del plan] --> C
  C -->|por intervalo: GPS válido?| G[ACSM por velocidad]
  C -->|si no| M[MET por tipo de fase]
  G --> E[esfuerzo VO2·min por fase]
  M --> E
  E -->|× peso × 5/1000| K[kcal]
  E --> A[buildSessionAnalysis]
  A --> H[historial: analisis]
  H --> X[buildAiExport / shareExport]
```

- **Pausas:** una bandera explícita (`PAUSA`/`REANUDAR`) excluye el tiempo en pausa, aunque se salte una fase durante ella.
- **Saltos de fase:** los hitos de salto guardan `fromSec`, la posición antes del salto, así que el tramo saltado no cuenta.
- **Pantalla bloqueada:** los `CAMBIO_FASE` de recuperación que comparten instante se colapsan, y un cursor monótono evita contar dos veces.
- **Sesión terminada:** el esfuerzo se congela en `state.finishedVo2Min`. Un cambio de peso recalcula las kcal de la última entrada.
- **Exportar para IA:** `buildAiExport` incluye una `descripcion` de los campos y unidades, el `analisis` por sesión (desglose por fase) y los hitos crudos.
- **Historial JSON y Compartir IA:** ambos parten de `getSessionsForExport()`, que antepone la sesión en curso como entrada provisional (`en_curso`). Al exportar una sola sesión se agrega `sesiones_anteriores_resumen` para que la IA compare.
- **Edición post-entrenamiento:** ver el diagrama siguiente y [`spects/2026-12-08-historial-edicion-prompt-tts.md`](spects/2026-12-08-historial-edicion-prompt-tts.md).

```mermaid
flowchart TD
  E[Editar en la tarjeta] --> O[openHistEdit: carga agua, notas y km]
  O --> S[saveHistEdit]
  S --> R[relee getHistory y busca por id]
  R --> D{¿cambió la distancia?}
  D -->|sí| A["applyDistanceEdit: escala fases, ritmo y velocidad; kcal += a·Δd solo con GPS válido"]
  D -->|no| G
  A --> G[saveHistoryList + editadoEn]
  G --> F{¿es la sesión recién terminada?}
  F -->|sí| T[syncEditedFinishedSession: alinea state]
  F -->|no| L[renderModalData]
  T --> L
```

- **Compartir:** `shareExport` usa la Web Share API. Adjunta un `.txt` con el JSON, porque Chrome Android no comparte `.json`. Si no hay soporte, descarga el archivo y copia el resumen.

## 9c. Progresión de niveles e insignias

Las etapas y sus números están en una sola tabla, `STAGES`:

| Etapa | Niveles | Bronce (superado) | Plata | Oro |
|---|---|---|---|---|
| Principiante | `lvl1`–`lvl6` | 3 días válidos en un lapso ≥ 5 días | 6 días | 9 días |
| Intermedio | `int1`–`int6` | 4 días válidos en un lapso ≥ 10 días | 8 días | 12 días |

Reglas:
- Plata y oro exigen tener bronce.
- Por cada día de calendario cuenta como máximo una sesión por nivel. El día sale del `id`, que es el instante de término.
- Superar un nivel marca como "superados por un nivel superior" todos los anteriores, en el orden global. Se muestran con un check y sin medalla.
- El nivel sugerido es el primero sin medalla ni check.

### Sesión válida (`sessionValidity`)

```mermaid
flowchart TD
    E["Entrada del historial"] --> K{"¿Es un nivel?<br/>plan.nivel_clave o nombre"}
    K -->|"No (A medida)"| X1["No cuenta"]
    K -->|"Sí"| L{"¿cerradaAlReabrir?"}
    L -->|"Sí, sin confirmar"| X2["No cuenta"]
    L -->|"No"| A{"¿Tiene analisis?"}
    A -->|"No"| X3["No cuenta: no se inventa trote"]
    A -->|"Sí"| R{"Trote real ≥ 90 %<br/>del planificado"}
    R -->|"No"| X4["No cuenta"]
    R -->|"Sí"| S{"sensacion = muy_duro"}
    S -->|"Sí"| X5["No cuenta: repetir nivel"]
    S -->|"No o sin respuesta"| OK["Válida: suma el día"]
```

### Al guardar una sesión

Las dos rutas de cierre, Terminar y el autocierre de `render()` al acabar el plan (también al arrancar o al volver a la app), pasan por `onSessionSaved(id)`. El plan completo está en [`spects/2026-12-08-progresion-niveles.md`](spects/2026-12-08-progresion-niveles.md).

Términos:

- **Fin teórico:** inicio + duración del plan + pausas. Es la hora a la que el plan debía terminar.
- **Trote no observado:** `state.lastAliveTs` guarda el último instante en que la app estuvo activa (se persiste cada 15 s mientras corre). Si al autocerrar hace más de 90 s de ese instante, el trote del plan posterior no lo vio nadie. Si supera el 10 % del trote planificado, la sesión queda como `cerradaAlReabrir`. Puede marcar por error una sesión real si el navegador congeló la pestaña: por eso el modal permite confirmarla.
- **`faltanDias`:** solo aplica cuando el nivel ya tiene N días pero no el lapso mínimo. Es cuántos días faltan para que una sesión válida complete el lapso. En 0, la interfaz dice "una sesión más": esperar sin entrenar no da la insignia.
- **Recarga con el modal pendiente:** `state.feelingPendingId`, `feelingMedalBefore`, `feelingHadDayBefore` y `feelingStageDoneBefore` persisten (se capturan antes de sincronizar el registro, para no decir "ya entrenaste hoy" en falso). Si la sesión terminó hace menos de 12 h, el modal se reabre y anuncia la insignia igual.

```mermaid
sequenceDiagram
    participant U as Persona
    participant A as App
    participant H as Historial
    participant P as Registro de progreso
    A->>A: finishWorkout() o autocierre en render()
    A->>A: (solo autocierre) ¿más de 15 min tras el fin teórico,<br/>o más del 10 % del trote sin la app activa? marca cerradaAlReabrir
    A->>H: saveSessionToHistory()
    A->>P: onSessionSaved: syncProgressFromHistory()
    A->>A: renderPresetGrid()
    Note over A: feelingPendingId persiste, 2,5 s después<br/>(o al volver a estar visible)
    A->>U: Modal "¿Cómo te sentiste?" (más la casilla "Sí, la hice completa" si se marcó)
    U->>A: Fácil / Justo / Muy duro / Omitir (la X, el fondo y Escape equivalen a Omitir)
    A->>H: guarda sensacion (y quita cerradaAlReabrir si la casilla está marcada)
    A->>P: syncProgressFromHistory()
    A->>U: Resultado: válida n de N, faltan días, insignia o motivo
    Note over A: trackEvent("nivel_superado") solo si la insignia subió por esta sesión
```

### Estado de un nivel

```mermaid
stateDiagram-v2
    [*] --> SinEmpezar
    SinEmpezar --> EnProgreso: primer día válido
    EnProgreso --> EnProgreso: más días (n/N)
    EnProgreso --> EsperaTiempo: N días, lapso menor al mínimo
    EsperaTiempo --> Bronce: un día válido que completa el lapso
    EnProgreso --> Bronce: N días propios y lapso de al menos el mínimo
    Bronce --> Plata: 2N días
    Plata --> Oro: 3N días
    SinEmpezar --> SuperadoPorSuperior: un nivel posterior gana bronce
    EnProgreso --> SuperadoPorSuperior: un nivel posterior gana bronce
    EsperaTiempo --> SuperadoPorSuperior: un nivel posterior gana bronce
    SuperadoPorSuperior --> Bronce: N días propios
```

### Registro persistente

El historial rota a 60 sesiones, pero las insignias no deben perderse. Por eso `pasoactivo_v2_progress` guarda un id por día y por nivel.

```mermaid
flowchart TD
    T["Al cargar, guardar, responder, editar,<br/>importar o eliminar"] --> S["syncProgressFromHistory()"]
    S --> K["Conserva los días cuyo id ya NO está<br/>en el historial (rotaron)"]
    S --> R["Recalcula los días de las sesiones presentes<br/>(la primera válida de cada día)"]
    D["Eliminar sesión"] --> RM["removeSessionFromProgress(id)<br/>antes de borrar"] --> S
    I["Importar"] --> M["mergeProgressRegistry: solo agrega<br/>días que faltan, saneados"] --> S
    K --> C["computeProgress(registro, hoy): función pura"]
    R --> C
    C --> G["renderPresetGrid(), modal y exportación (progreso)"]
```

El día de una sesión es su **fecha local** (`toDateInputValue(id)`). La diferencia entre días se calcula con `Date.UTC` sobre "AAAA-MM-DD" (`dayDiff`), así que el cambio de hora de Chile, a medianoche, no altera los lapsos.

Robustez del registro: si el JSON está dañado, se copia a `pasoactivo_v2_progress_bak` antes de reemplazarlo; un registro con `version` mayor que la conocida no se sobrescribe; las claves de nivel desconocidas (de una versión futura) se conservan; y si falta espacio, se libera la sesión más antigua del historial (su día ya está en el registro) y se reintenta.

## 10. Limitaciones conocidas

- Con la pantalla bloqueada, el sistema puede suspender `watchPosition`; la distancia puede tener huecos.
- `file://` desactiva el Service Worker y la instalación PWA.
- No hay migración de esquema entre versiones de `state`/`waypoints`.
