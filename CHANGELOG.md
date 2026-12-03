# Changelog

Todos los cambios notables de **PasoActivo**.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Añadido

- Botella de agua: un toque suma la cantidad por toque configurable (por defecto 100 ml) y la pulsación larga abre un panel propio, sin diálogos del navegador. El panel muestra el nivel de la botella y tiene el botón **Rellenar botella**, accesos rápidos +50/+100/+200/+500 ml, una cantidad personalizada para sumar o restar, la capacidad (50–5000 ml) y la cantidad por toque (10–1000 ml). Su diseño usa los mismos componentes que el panel de ajustes. El historial guarda el total bebido, la capacidad y el número de rellenos.

### Corregido

- Android: al abrir la app, los botones inferiores podían quedar ocultos bajo la barra de navegación del sistema hasta entrar y salir de pantalla completa. La altura útil y el margen inferior ahora se miden con JS al arrancar y se vuelven a medir ante cambios.

### Cambiado

- El botón "Mantén pulsado para desbloquear" usa el mismo diseño de píldora que el botón "Bloquear pantalla".

## [1.3.0] - 2026-12-03

### Añadido

- Botón de bloqueo de pantalla de mayor tamaño en el panel central (`timer-stage`), debajo del cronómetro y las sugerencias.
- Botón **Terminar** con confirmación en dos toques para finalizar una sesión activa o pausada antes de tiempo y guardarla en el historial.
- Registro y visualización de hora de inicio (`startTime`) y hora de término (`endTime`) en el historial de sesiones.

### Mejorado

- Señales sonoras (`playTone` y `playSuccess`) con `AudioContext` reutilizable, forma de onda `triangle` y ganancia `0.85` para escucharse sobre música con audífonos, además de patrones tonales diferenciados por fase.
- `speak()` omite encolar locuciones si el documento está oculto/bloqueado (evitando bloqueos de `speechSynthesis`) y llama a `resume()` en primer plano.
- Patrones hápticos (`navigator.vibrate`) reforzados en cambios de fase, inicio, pausa, reanudación, bloqueo y cuenta regresiva.

### Corregido

- Cálculo de distancia GPS en segundo plano: el umbral de salto ahora se ajusta dinámicamente según el tiempo transcurrido entre lecturas (`max(250, 50 + dt * 12)`) y se respalda con la suma de tramos entre waypoints válidos (`computeWaypointDistanceM`), evitando subcálculos tras bloqueos de pantalla.

## [1.2.0] - 2026-12-02

### Añadido

- Pantalla de bienvenida para usuarios nuevos con explicación de la app y acceso desde Ajustes (DT-001).
- Indicador de desplazamiento en el sidebar de Ajustes cuando hay más contenido.

## [1.1.0] - 2026-12-02

### Añadido

- Banner de instalación PWA con soporte `beforeinstallprompt` (Chrome/Android/Edge) e instrucciones para iOS.
- Banner de actualización cuando hay una nueva versión del Service Worker disponible.
- Detección de modo standalone para no mostrar el aviso de instalación si ya está instalada.

## [1.0.2] - 2026-12-02

### Añadido

- Celebración con confeti al completar el entrenamiento.

## [1.0.1] - 2026-12-02

### Añadido

- Botón de pantalla completa y bloqueo de orientación vertical.
- Bloqueo de pantalla durante la sesión para evitar toques accidentales.
- Interruptores de sonido/voz y vibración, con botones de prueba.
- Sonido de éxito diferenciado y vibración al finalizar la sesión.

### Corregido

- Los hitos de la sesión se persisten inmediatamente, evitando pérdida al recargar sin GPS.
- El Service Worker solo cachea respuestas HTTP correctas.

## [1.0.0] - 2026-12-02

Primera versión publicable.

### Añadido

- Aplicación single-file (`index.html`) sin dependencias ni backend.
- Motor de tiempo absoluto (`Date.now()`) con recuperación tras bloqueo de pantalla.
- Niveles progresivos 1–6 y modo **A medida**.
- Modo **Ida y Vuelta** con aviso de voz y tono al 50 % del recorrido.
- Telemetría GPS con filtro de precisión (≤ 55 m) y distancia por Haversine.
- Historial local de las últimas 15 sesiones.
- Exportación a CSV, JSON y portapapeles, con enlaces a Google Maps por hito.
- Audio en segundo plano, síntesis de voz en español, MediaSession y Wake Lock.
- Modo claro / oscuro y layout móvil a `100dvh`.
- PWA instalable: `manifest.json`, `sw.js`, iconos y `apple-touch-icon`.
- Despliegue estático para Cloudflare Pages con `_headers` y `.nojekyll`.
- Documentación (`README`, `AGENTS`, `MEMORY`, `docs/`) con índice en `docs/README.md`, Conventional Commits con hook local y protocolo de actualización.
