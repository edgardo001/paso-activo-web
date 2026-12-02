# Handoff Técnico y Hoja de Ruta: `paso-activo`

Este documento resume el estado actual del proyecto **PasoActivo**, su arquitectura técnica, las decisiones de diseño consolidadas y el estado de preparación del repositorio en GitHub y su despliegue continuo en Cloudflare Pages, tomando como referencia de estructura y flujo de CI/CD el repositorio [edgardo001/ui-templates](https://github.com/edgardo001/ui-templates).

> **Repositorio:** `edgardo001/paso-activo-web` · **Estado:** estructura estática y PWA listas para publicar.

---

## 1. Resumen del Proyecto y Estado Actual

* **Nombre de la aplicación:** **PasoActivo** (*Intervalos & GPS*).
* **Repositorio:** `paso-activo-web` (GitHub).
* **Propósito:** Entrenador de intervalos de running (alternancia de trote suave y caminata rápida) 100 % privado, offline-first (sin backend, sin cuentas ni publicidad), pensado tanto para trayectos lineales habituales (*run commuting*) como para rutas de ida y vuelta desde casa.
* **Código base:** Aplicación autocontenida en un único archivo HTML/CSS/JS, ya renombrada a **`index.html`** (el original `PasoActivo — Intervalos & GPS.html` usaba un guion tipográfico y `&`, problemáticos en URLs y despliegues).

### Funcionalidades Ya Implementadas
1. **Motor de Tiempo Absoluto (`Date.now()`):**
   * Calcula el tiempo transcurrido comparando `Date.now() - startTimestamp - totalPausedMs` (persistido en `localStorage` bajo `pasoactivo_v2_state`).
   * Recupera el estado exacto al desbloquear el teléfono o volver a la pestaña (`visibilitychange`, `pageshow`, `focus`) sin desfasarse si el navegador suspendió el hilo de ejecución.
2. **Planes Progresivos (Niveles 1 al 6) y Modo A Medida:**
   * **Nivel 1:** 1m trote / 2m caminata × 5 rondas (más 5m calentamiento y 5m enfriamiento si no se omiten).
   * **Nivel 2:** 2m trote / 2m caminata × 4 rondas.
   * **Nivel 3:** 3m trote / 1.5m caminata × 4 rondas.
   * **Nivel 4:** 4m trote / 1.5m caminata × 4 rondas.
   * **Nivel 5:** 5m trote / 1m caminata × 4 rondas.
   * **Nivel 6:** 8m trote / 1m caminata × 3 rondas.
   * **A medida:** Configuración en tiempo real (`input` y `change`) de `Trote (min)`, `Caminata (min)` y `Rondas`.
3. **Modo Ida y Vuelta (Aviso al 50 %):**
   * Calcula la mitad exacta de la duración total planificada, muestra la cuenta regresiva (`Gira en mm:ss`), emite un tono ascendente con alerta de voz (*"Mitad del camino. Date la vuelta hacia casa"*) y registra el hito GPS `PUNTO_RETORNO`.
4. **Audio en Segundo Plano y Síntesis de Voz:**
   * `window.speechSynthesis` (español) y `AudioContext` para pitidos y avisos de fase, cuenta regresiva de 10 segundos y fin de sesión.
   * Bucle de audio WAV PCM silencioso en memoria (Data URI base64) vinculado a la `MediaSession API` para mantener activa la sesión con la pantalla bloqueada y mostrar controles multimedia en el lockscreen.
5. **Telemetría GPS e Historial Local:**
   * `navigator.geolocation.watchPosition` con filtro de precisión ($\le 55\text{ m}$) y cálculo de distancia acumulada mediante la **fórmula de Haversine**.
   * Registro automático de hitos (`INICIO`, `CAMBIO_FASE`, `PUNTO_RETORNO`, `PAUSA`, `REANUDAR`, `SALTAR_SIGUIENTE`, `VOLVER_ANTERIOR`, `FIN_SESION`) con enlaces directos a Google Maps, historial de las últimas 15 sesiones y exportación a **CSV**, **JSON** y portapapeles.
6. **UI Móvil y Accesibilidad Visual:**
   * Ajustada estrictamente a `100dvh` sin desbordes horizontales ni verticales.
   * Sidebar deslizable derecho (`Ajustes`) para mantener limpia la pantalla principal.
   * Soporte completo para **Modo Oscuro** y **Modo Claro** con botón rápido en cabecera y sincronización de `meta[name="theme-color"]`.
   * Consejos técnicos de postura, pisada y respiración que rotan automáticamente cada 25 segundos según la etapa activa.
   * **Cero emojis:** Toda la interfaz utiliza exclusivamente iconos **SVG** inline.

---

## 2. Reglas de Arquitectura y Restricciones (No Romper)

El agente que continúe el desarrollo debe respetar estas convenciones establecidas en el proyecto:
* **Sin emojis en la UI:** Mantener exclusivamente iconos SVG limpios.
* **Sin `Blob` ni `URL.createObjectURL` en el arranque:** Evitar generar manifiestos o audios dinámicos mediante `Blob` al cargar la página (solo se usa `Blob` bajo demanda al pulsar exportar CSV/JSON).
* **Aislamiento con `try/catch`:** Todas las APIs del navegador (`localStorage`, `geolocation`, `speechSynthesis`, `AudioContext`, `wakeLock`, `mediaSession`) deben permanecer aisladas en bloques `try/catch` individuales para que un permiso denegado nunca detenga el cronómetro.
* **Eventos vía `addEventListener`:** No utilizar atributos inline (`onclick="..."`) en el HTML.

---

## 3. Tareas Inmediatas para el Agente de IA — ESTADO: COMPLETADAS

Tomando como referencia el patrón de estructura, limpieza y despliegue estático de [edgardo001/ui-templates](https://github.com/edgardo001/ui-templates):

### Tarea 1: Estructurar el Repositorio para Despliegue Estático en Cloudflare Pages (vía GitHub) — ✅ HECHA
1. **Archivos raíz del proyecto:**
   * `index.html` (antes `PasoActivo — Intervalos & GPS.html`), con `manifest`, `theme-color`, iconos y registro de Service Worker añadidos en el `<head>` y al final del `<body>`.
   * PWA estática: `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` y `sw.js`.
   * **Service Worker:** *network-first* para navegaciones/HTML (para no quedar atrapado en versiones viejas) y *cache-first* para estáticos. Ver `MEMORY.md` §1.
   * `_headers` con cabeceras de Cloudflare Pages y `.nojekyll`.
   * Despliegue estático directo: Build command vacío / output directory `/`.

### Tarea 2: Crear Documentación Base y Memoria del Proyecto — ✅ HECHA
1. **`README.md`** — descripción, características, tabla de niveles, estructura, uso local, despliegue en Cloudflare Pages, privacidad y hoja de ruta (Capacitor).
2. **`AGENTS.md`** (~150 líneas) — reglas duras, arquitectura interna, PWA, checklist de verificación y despliegue.
3. **`MEMORY.md`** (~130 líneas) — decisiones, esquemas de `localStorage` y `waypoints`, constantes, errores resueltos y pendientes.

### Pendiente
* `git init`, commit inicial y push a `edgardo001/paso-activo-web`.
* Conectar el repo a Cloudflare Pages y verificar Lighthouse en producción.

---

## 4. Notas de la revisión (2026-12-02)

* El código original se llamaba `PasoActivo — Intervalos & GPS.html`; se renombró porque el guion tipográfico y el `&` rompen URLs, despliegues y herramientas de línea de comandos.
* El Service Worker **no** usa Cache-First global: es network-first para el HTML (ver `AGENTS.md` §6).
* Los PNG se generan con `scripts/make-icons.ps1` (GDI+ nativo) porque el screenshot de Chrome headless recortaba los iconos de 192/180 px.

## 5. Especificación original de las tareas (referencia histórica)

1. **`README.md`:**
   * Descripción general de **PasoActivo**, propósito y características principales (niveles 1–6, modo ida y vuelta al 50 %, GPS Haversine, modo claro/oscuro, 100 % local/offline).
   * Instrucciones de uso local (abrir `index.html` o servir con servidor estático) y flujo de despliegue en Cloudflare Pages conectado a GitHub.
   * Nota sobre futura fase de empaquetado nativo en Android mediante **Capacitor**.
2. **`AGENTS.md` (máx. 200 líneas):**
   * Instrucciones operativas para cualquier agente de codificación que trabaje en este repositorio.
   * Convenciones estrictas de código: arquitectura single-file o vanilla HTML/CSS/JS sin dependencias pesadas, uso exclusivo de iconos **SVG** (prohibido usar emojis), `100dvh` sin scroll en móvil, aislamiento `try/catch` por API del navegador, preservación del reloj absoluto (`Date.now()`) y compatibilidad directa con despliegue estático en Cloudflare Pages.
3. **`MEMORY.md` (máx. 200 líneas):**
   * Registro persistente de decisiones arquitectónicas, claves de `localStorage` (`pasoactivo_v2_state`, `pasoactivo_v2_history`), esquema de objetos `waypoints`, errores históricos ya resueltos (como fallos de `Blob` al arranque, recálculo de presets personalizados vs. calentamiento y centrado de columnas en móvil) y hoja de ruta pendiente (PWA offline y posterior migración a Android con Capacitor).