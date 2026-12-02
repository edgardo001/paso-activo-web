# Changelog

Todos los cambios notables de **PasoActivo**.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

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
