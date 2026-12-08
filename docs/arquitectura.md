# Arquitectura

Cómo está construido PasoActivo por dentro. El código vive en `index.html` (markup), `app.css` (estilos) y `app.js` (lógica); este documento explica su estructura lógica sin repetir cada línea.

---

## 1. Principios

| Principio | Consecuencia práctica |
|---|---|
| **Tres archivos, sin build** | `index.html` (markup), `app.css` (estilos) y `app.js` (lógica, script clásico). No hay build ni módulos. Antes de la v1.8.0 todo estaba en `index.html`. |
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

1. Normaliza entradas: `runMin ≥ 0.1`, `walkMin ≥ 0.1`, `rounds ≥ 1`; cada bloque mínimo 5 s.
2. Si **no** es `custom` y `skipWarmup === false`, antepone `CALENTAMIENTO` (300 s).
3. Inserta `rounds` bloques `TROTE SUAVE` / `CAMINATA RÁPIDA` alternados.
   - Si hay calentamiento (o no es la última ronda), añade caminata **después** del último trote: la sesión termina caminando antes del enfriamiento.
4. Si **no** es `custom` y `skipWarmup === false`, añade `VUELTA A LA CALMA` (300 s).
5. Encadena `startSec`/`endSec` y fija `totalDurationSec`.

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
| `pasoactivo_v2_state` | Sesión en curso completa (ver `MEMORY.md` §2). |
| `pasoactivo_v2_history` | Últimas 60 sesiones (`HISTORY_MAX`; array, más reciente primero). Si falta espacio, `saveHistoryList` descarta las más antiguas hasta que quepa la nueva. |

Exportaciones desde el estado actual: CSV (una fila por hito), JSON (objeto `state`) y resumen al portapapeles. Las descargas usan `Blob` + `URL.createObjectURL`, siempre con `revokeObjectURL` a 1 s.

## 8. PWA

```mermaid
flowchart TD
    REQ["fetch del navegador"] --> Q{"¿Navegación, texto/html,<br/>app.js o app.css?"}
    Q -->|"Sí"| NET["Red primero"]
    NET -->|"Respuesta OK"| STORE["Guarda copia en caché"]
    STORE --> RESP["Devuelve respuesta"]
    NET -->|"Sin red"| FALL["Caché<br/>(HTML: fallback index.html)"]
    Q -->|"No (estáticos)"| CACHE["Caché primero"]
    CACHE -->|"Hit"| RESP
    CACHE -->|"Miss"| FETCH["Red"]
    FETCH -->|"OK"| STORE2["Guarda copia en caché"]
    STORE2 --> RESP
```

- `manifest.json`: `display: standalone`, `start_url: "./"`, iconos `any` + `maskable`.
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

## 10. Limitaciones conocidas

- Con la pantalla bloqueada, el sistema puede suspender `watchPosition`; la distancia puede tener huecos.
- `file://` desactiva el Service Worker y la instalación PWA.
- No hay migración de esquema entre versiones de `state`/`waypoints`.
