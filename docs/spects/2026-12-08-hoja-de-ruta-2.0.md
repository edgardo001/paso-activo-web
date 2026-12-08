# Hoja de ruta hacia la versión 2.0

- **Fecha:** 2026-12-08
- **Estado:** En progreso (solo documentación). **No hay código iniciado**: el usuario pidió dejarla registrada para decidir más adelante.
- **Objetivo:** registrar qué justificaría una versión mayor, las dos vías posibles y las decisiones de almacenamiento, para retomarlo sin redescubrirlo.
- **Relacionado:** [`2026-12-08-playstore-twa.md`](2026-12-08-playstore-twa.md), el primer paso elegido por el usuario, y [`2026-12-08-progresion-niveles.md`](2026-12-08-progresion-niveles.md).

## Por qué todavía no hay 2.0

Según `AGENTS.md` §10 (SemVer), **MAJOR** corresponde solo a una **ruptura de compatibilidad**, no al tamaño ni a la importancia de una entrega. Por ejemplo:

- datos guardados que una versión anterior ya no puede leer;
- exportaciones con un formato que las versiones anteriores no entienden;
- funcionalidades que se quitan.

Hasta la v1.10.0, todo ha sido aditivo:

- El esquema 3 de exportación agrega campos, y los archivos antiguos se siguen importando.
- `pasoactivo_v2_progress` es una clave nueva, no reemplaza a ninguna. El prefijo `v2` de las claves es histórico: no tiene relación con la versión 2.0 de la app.
- `lvl1`–`lvl6` conservan su clave y su nombre.

**La 2.0 no es un objetivo en sí.** Llega si un cambio que vale la pena rompe la compatibilidad, y no hay que buscar rupturas para justificarla.

## Las dos vías (decisión del usuario: documentar ambas)

| Funcionalidad | Vía A: con ruptura, 2.0 | Vía B: sin ruptura, 1.x |
|---|---|---|
| Etapa Avanzado | Tipos de fase nuevos `fast` y `easy` | `type: "run"` con un atributo `intensity` (`fuerte` o `suave`) |
| Historial más grande | IndexedDB con migración | Subir `HISTORY_MAX` o compactar los hitos GPS de sesiones antiguas |
| Pruebas | En el repositorio | En el repositorio (igual en las dos vías) |

### 1. Etapa Avanzado

Fue excluida a propósito del plan de progresión. Ya se acordó con el usuario:

- **Regla:** 6 sesiones válidas y al menos 21 días para el bronce. Plata y oro piden el doble y el triple, como en las otras etapas.
- **Niveles propuestos:**

  | Nivel | Contenido |
  |---|---|
  | 1 | Fartlek: 6 × (2 min rápido + 2 min suave) |
  | 2 | Fartlek: 8 × (2 min rápido + 2 min suave) |
  | 3 | Series: 5 × 3 min rápido + 2 min de trote suave |
  | 4 | Tempo de 15 min entre bloques suaves |
  | 5 | Tempo de 20 min |
  | 6 | 45 min seguidos |

- **Criterio de ritmo (decisión pendiente):** la idea era que el ritmo de los bloques rápidos no cayera más de un 10 % respecto de la mejor sesión del nivel. Tal como está escrito no se puede implementar:
  - no define "mejor sesión" ni si aplica a cada una de las 2 últimas o a su promedio;
  - no define "GPS válido", y apagar el GPS lo saltaría;
  - el registro de progreso no guarda ritmos, y la mejor sesión puede haber rotado fuera del historial.
  - **Recomendación:** empezar con un aviso informativo ("tu ritmo bajó un X %") que no afecte a la insignia.

**Vía A, tipos de fase nuevos:** la recuperación es trote suave, no caminata. Cambia el modelo de segmentos (`type`), `PHASE_GUIDE`, la voz, los consejos, los colores (`--accent-*`), los anillos y las calorías (ACSM con a = 0,2 para "rápido" y "suave"). Una app 1.x que importe esas sesiones **conservaría** las fases (`sanitizeAnalysis` guarda cualquier `tipo`), pero no sabría interpretarlas: `sessionValidity` solo busca `tipo: "trote"`, y `PHASE_TYPE_NAMES` y `KCAL_MET` no tienen los tipos nuevos. Las sesiones de Avanzado no contarían para el nivel en una 1.x.

**Vía B, atributo `intensity`:** los bloques siguen siendo `run`. Una 1.x los vería como trote normal y todo seguiría siendo compatible. Es menos expresivo, pero evita la ruptura.

### 2. Historial más grande

- **Hoy:** `HISTORY_MAX = 60` en `localStorage` (unos 5 MB). Una sesión ocupa unos 7 KB, sobre todo por los hitos GPS, así que caben unas 600 a 700. Las insignias ya sobreviven a la rotación gracias al registro aparte.
- **Vía B, sin ruptura:** subir `HISTORY_MAX` (por ejemplo a 200) y compactar los hitos de las sesiones de más de 60 días (conservar `analisis` y quitar `waypoints`). Es barato y no cambia el formato.
- **Vía A, IndexedDB:**
  - **Migración automática:** la primera vez que se abre la versión nueva, la app copia el historial y el registro de `localStorage` a IndexedDB, comprueba la copia (misma cantidad de sesiones y mismos ids) y **no borra la clave antigua** hasta confirmarla (regla 9 de `AGENTS.md`). Para quien usa la app es invisible. Como resguardo, conviene descargar el Historial JSON antes de actualizar.
  - **Por qué rompe la compatibilidad:** una versión 1.x no lee IndexedDB. Quien vuelva atrás vería el historial congelado en el momento de la migración.
  - **Costo:** IndexedDB es asíncrona, y hoy hay unas 12 llamadas síncronas a `getHistory()`.
  - **Reglas que se mantienen:** un `try/catch` por API y volver a `localStorage` si IndexedDB no está disponible (modo privado de algunos navegadores).
  - **Pendiente:** si el historial deja de rotar, decidir si `pasoactivo_v2_progress` se mantiene como caché o se recalcula siempre.

### 3. Pruebas automáticas dentro del repositorio (hecho en la v1.10.1)

- **Hecho:** `tests/` con `node tests/run.js` y `node tests/smoke/correr.js`, junto con la separación de `app.js` en `js/` (ver [`2026-12-08-separar-app-js.md`](2026-12-08-separar-app-js.md)). Lo que sigue queda como registro de la propuesta original.
- Antes, las pruebas (t5–t14 en Node y las pruebas de humo en Chrome, controlado por CDP) vivían en una carpeta temporal y se perdían.
- **Propuesta:** una carpeta `tests/` con Node puro (`node --test`, sin dependencias) y un script de prueba de humo opcional. Habría que actualizar `AGENTS.md` §3 y §7.
- **Requisito previo:** que las funciones puras (progresión, calorías, importación y fechas) se puedan cargar fuera de `DOMContentLoaded`.
- No rompe la compatibilidad. Conviene hacerlo **antes** de los puntos 1 y 2, en las dos vías.

## Almacenamiento en web y Android

- **Capacitor también tiene IndexedDB.** Ejecuta la misma app web en un WebView de Android, así que el mismo código guarda los datos en las dos plataformas. No hay dos modelos que mantener.
- **SQLite solo con una necesidad medida:** código nativo que escriba en segundo plano (GPS o pasos con la app cerrada), consultas pesadas, o un WebView poco confiable para guardar a largo plazo.
- **Una sola capa de almacenamiento:** al migrar, crear funciones como `guardarSesion`, `leerHistorial` y `leerProgreso`, y que el resto de la app solo las use. Cambiar de IndexedDB a SQLite sería cambiar esa capa.
- **Cada instalación tiene sus propios datos:** la web en Chrome y una app nativa no comparten almacenamiento, aunque estén en el mismo teléfono. La TWA de Play sí comparte el de Chrome.
- **Formato oficial de intercambio:** el Historial JSON, con `version_esquema`. Todas las versiones deben saber leerlo. Ya incluye las sesiones y el registro de insignias.

## Respaldo de datos

Qué se pierde hoy:

| Situación | ¿Se pierden los datos? |
|---|---|
| Actualizar la web o la TWA | No |
| Borrar los datos del sitio en Chrome | Sí |
| Desinstalar la PWA o la TWA | Depende de la versión de Chrome y de Android; no conviene confiar en ello |
| Desinstalar una app nativa | Sí, salvo la copia automática de Android, que no está garantizada |
| Cambiar de teléfono | Sí, sin respaldo |

Propuesta, de menos a más:

1. **Hoy, sin código:** descargar el Historial JSON y guardarlo en Google Drive; para recuperarlo, Importar.
2. **Versión 1.x:** recordar la fecha del último respaldo y mostrar "Último respaldo hace X días", con un botón para respaldar.
3. **Con la 2.0 (opcional, activado por la persona):** respaldo automático en la carpeta oculta de la app en Google Drive (`appDataFolder`), sin servidor propio.
   - Exige la librería de inicio de sesión de Google: sería una **segunda excepción** a la regla de sin dependencias, como GA4, solo con consentimiento.
   - Requiere un proyecto en Google Cloud con pantalla de consentimiento. Hay que verificar si Google exige revisar la app para ese permiso.
   - La política de privacidad debe explicarlo.
   - Usa el mismo formato del Historial JSON, así que también sirve de puente entre la web y Android.

## Alternativa: la 2.0 como hito de producto

Por ejemplo, "la app completa de 0 a 5 km". Es válido, pero contradice la regla actual de SemVer. Exigiría cambiar `AGENTS.md` §10 para definir qué significa una versión mayor en este proyecto. Es una decisión del usuario.

## Orden sugerido

1. Google Play como TWA (ver su spec): no requiere 2.0. Sin fecha: falta la cuenta de desarrollador.
2. ~~Pruebas en el repositorio~~ (hecho en la v1.10.1).
3. Aviso de último respaldo.
4. Elegir la vía A o B para Avanzado y el historial.
5. Solo si se elige la vía A, publicar como **2.0.0**:
   - commit con `!` y el pie `BREAKING CHANGE:` (`AGENTS.md` §9);
   - CHANGELOG con una sección de migración;
   - nota en `MEMORY.md`.

## Checklist de tareas

- [x] Documentar las dos vías, el almacenamiento en web y Android, y el respaldo (2026-12-08).
- [ ] El usuario elige la vía A, la B o la 2.0 como hito de producto.
- [ ] Definir con precisión el criterio de ritmo de Avanzado, o dejarlo como aviso informativo.
- [ ] Revisar los umbrales de Principiante e Intermedio con el uso real de la v1.10.0.
- [ ] Revisar el plan elegido con un subagente Goldfish (ciclo EGM) antes de escribir código.
