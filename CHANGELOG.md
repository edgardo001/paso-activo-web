# Changelog

Todos los cambios notables de **PasoActivo**.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

## [1.10.3] - 2026-12-15

### Añadido

- Página estática [privacidad.html](privacidad.html) con la política de privacidad completa (almacenamiento local, permisos opcionales, exportaciones, enlaces a Google Maps, Google Analytics 4 opcional y borrado de datos en web/TWA), sincronizada con el tema claro/oscuro de la app y accesible desde **Ajustes**.
- Archivo `.well-known/assetlinks.json` para vincular el dominio `paso-activo.edgardovasquez.cl` con la app Android TWA (`cl.edgardovasquez.pasoactivo` en el repo privado hermano `paso-activo-android`).
- Navegación con el botón/gesto **Atrás** de Android (`popstate` / `history.pushState`): cierra modales y el panel de Ajustes antes de salir de la app, y coordina el bloqueo de pantalla (`uiLocked`) con los modales pendientes.

### Cambiado

- `manifest.json` y descripción en `index.html`: agregado `"id": "./"` para identificación estable de la PWA/TWA y descripción actualizada a los 12 niveles (Principiante e Intermedio).
- `sw.js` (`CACHE_VERSION` `"pasoactivo-v1.10.3"`) y `_headers`: precaché offline de `privacidad.html`, reglas `must-revalidate` para `/privacidad.html` y `/privacidad`, cabecera `Content-Type: application/json` para `/.well-known/assetlinks.json`, y limpieza de respuestas redirigidas (`308`) de Cloudflare Pages para evitar fallos de navegación offline.
- Contexto TWA (`isTwaContext()`): oculta `#pwaInstallBanner` cuando la app se abre desde `android-app://` (persistido en `sessionStorage` para sobrevivir recargas).
- `forceAppUpdate()`: ahora también refresca `./privacidad.html` en la caché HTTP.

## [1.10.2] - 2026-12-12

### Corregido

- Ida y vuelta: el aviso de media ruta ya no tapa el cambio de fase. Si coinciden, se dicen en una sola locución (y un solo tono).
- Resultado de la sesión: ya no dice "ya habías entrenado este nivel hoy" en la primera sesión del día. Ahora muestra "Llevas N días" y cuántos días faltan para la siguiente insignia.
- El anuncio de etapa completada ya no se suprimía por error.

## [1.10.1] - 2026-12-08

### Cambiado

- La lógica de la app pasa de un solo `app.js` (5334 líneas) a 21 archivos en `js/`, numerados en orden de carga y con un encabezado que dice qué contiene cada uno. Facilita que cualquier persona o agente encuentre y edite una parte sin leer todo. No cambia nada visible.
- Mientras cargan los scripts, la página no acepta toques, y el estado no se guarda hasta haberse leído. Evita que un toque muy temprano borre la sesión guardada.

### Añadido

- Pruebas dentro del repositorio, en Node puro: `node tests/run.js` (unitarias) y `node tests/smoke/correr.js` (en Chrome, incluida la actualización desde la v1.10.0 con su Service Worker).

### Eliminado

- `app.js`: su contenido está en `js/`.

## [1.10.0] - 2026-12-08

### Añadido

- **Progresión de niveles con insignias:**
  - Los niveles actuales pasan a ser la etapa **Principiante**. Se agrega la etapa **Intermedio**: 12 min × 2 y 15 min × 2, y luego 20, 25, 30 y 35 min de trote continuo.
  - Un nivel se supera (insignia de bronce) con 3 sesiones válidas en días distintos, a lo largo de al menos 5 días (Intermedio: 4 sesiones y 10 días). Plata y oro piden el doble y el triple.
  - Una sesión es válida con al menos el 90 % del trote y sin marcarla como "Muy duro". Superar un nivel supera los anteriores.
  - El selector de niveles muestra cada etapa con su avance, insignias y la marca "Sugerido" en el siguiente nivel recomendado. Las insignias se guardan aparte del historial, así que no se pierden al pasar de 60 sesiones, y viajan en la exportación y la importación.
- **"¿Cómo te sentiste?" al terminar:** Fácil, Justo o Muy duro. Luego muestra si la sesión cuenta, cuánto falta y la insignia ganada. La sensación se puede cambiar después con **Editar sesión**, y la tarjeta y el CSV la muestran.
- **Sesiones cerradas al reabrir:** si la app cierra sola una sesión más de 15 minutos después del final del plan, o si no estuvo abierta durante más del 10 % del trote, pregunta si la hiciste completa. Hasta que lo confirmes con la casilla "Sí, la hice completa", no cuenta para subir de nivel.
- **Exportación para IA:** incluye `progreso` (etapa, nivel sugerido e insignias), `sensacion`, `cerrada_al_reabrir` y `cierre_tardio_min`. El prompt pide no recomendar subir de nivel después de una sesión "muy duro". `version_esquema` pasa a 3.
- **Anillos de progreso alrededor del reloj:** el exterior muestra lo que falta de la sesión completa y el interior lo que falta de la fase, con el color de la fase. Ambos se van vaciando. Su tamaño se ajusta al alto de la pantalla (170 px a 360×640 y hasta 290 px en pantallas altas), sin scroll.

### Cambiado

- En planes de una sola ronda, la pantalla dice "Trote continuo" en vez de "Ronda 1 de 1" y la voz ya no anuncia la ronda. Al terminar, la pantalla dice "Sesión finalizada".
- El botón de la tarjeta del historial pasa a llamarse "Editar sesión".

### Eliminado

- La barra de progreso lineal del escenario: el anillo exterior muestra lo mismo.

### Corregido

- Contador de pasos: en Chrome de escritorio ya no dice "pausa y reanuda para activarlos" después de haber pedido el permiso; ahora dice "sin sensor de movimiento".
- **Botón Importar registros:** ahora queda separado de las tarjetas del historial (antes estaba a 0 px) y tiene borde punteado para distinguirlo de las exportaciones. El icono cambia a una flecha que entra en una caja: el anterior era el de "subir" o "compartir" y, junto a las descargas, se leía al revés.

## [1.9.0] - 2026-12-08

### Añadido

- **Cronómetro global bajo el reloj principal:** "Llevas 12:34 · Faltan 14:26" (antes de iniciar, "Sesión total · 25:00"). Sustituye a "Transcurrido / Restante", que estaba abajo, sobre la barra de progreso.

## [1.8.0] - 2026-12-08

### Añadido

- **Historial JSON**: descarga directa del historial completo, incluida la sesión en curso, junto al botón **Compartir IA** en una fila de dos columnas. Sirve para adjuntar el archivo en un chat ya abierto, algo que la hoja de compartir de Android no permite.
- **Editar una sesión del historial**: agua bebida (con -100/+100 ml), rellenos, notas y sensaciones (hasta 500 caracteres) y corrección de la distancia. Al corregir la distancia se recalculan el ritmo, la velocidad y las calorías de la parte con GPS válido. La sesión queda marcada como editada y la exportación lo indica.
- Las notas se incluyen en el JSON, en el CSV (columna `notas`) y en el resumen de texto.
- **Contador de pasos** bajo "Bloquear pantalla" y en la pantalla de bloqueo de la app, con la cadencia (pasos por minuto) de los últimos 30 s. Usa el acelerómetro del teléfono y solo cuenta con la sesión en marcha y la pantalla encendida. El historial guarda los pasos totales y por fase, y la exportación los incluye con su cadencia (`pasos`).
- **Importar registros**: en **Telemetría GPS e Historial**, "Importar registros" agrega las sesiones de un archivo exportado por la app: Historial JSON, el JSON de una sesión o el `.txt` que se adjunta al compartir. Sirve para llevar las sesiones reales del teléfono a otro equipo. No duplica las sesiones que ya están, nunca borra las de este equipo (si no caben por el límite de 60, quedan fuera las importadas más antiguas y se avisa), ignora la sesión en curso, limpia los hitos, el análisis y el plan, y marca las sesiones como importadas.
- **Botón "Plan"** (junto a la botella): explica qué hacer en cada etapa del plan elegido (calentamiento, trote, caminata y vuelta a la calma), con su duración y la etapa en curso resaltada.
- **Elegir qué sesiones enviar**: **Historial JSON** y **Compartir IA** preguntan primero el período: todo el historial, solo hoy, los últimos 7 o 30 días, o un rango de fechas. Antes de confirmar se ve cuántas sesiones son y cuánto pesa el archivo. El JSON indica el período en `periodo`.
- Al exportar o compartir una sola sesión se agrega `sesiones_anteriores_resumen`, con hasta 10 sesiones previas para comparar.

### Corregido

- La voz al empezar cada fase ahora dice qué hacer y por cuánto tiempo (por ejemplo, "Vuelta a la calma, 5 minutos: ya no se trota. Camina y ve bajando el ritmo hasta un paseo suave"). Antes solo nombraba la fase.
- La vuelta a la calma ya no se anuncia ni se muestra como "Ronda 4 de 4" (en la voz, la pantalla, la pantalla bloqueada y los controles multimedia): parecía otra ronda de trote. Ahora muestra "Fase final".
- Al saltar a la fase siguiente o a la anterior, la voz anuncia la nueva fase.
- En fases de menos de 20 s (A medida), el anuncio es corto, y "Diez segundos" ya no corta el anuncio de la fase.
- A 320-360 px, el nombre de la fase ya no queda bajo los botones Plan y botella.
- Al editar solo el agua o las notas de una sesión, la distancia ya no cambia por el redondeo del campo (antes 1894 m pasaba a 1890 m y la sesión quedaba marcada como editada).

### Cambiado

- **Prompt para IA** pensado para escuchar la respuesta con un lector de voz: números, tiempos y ritmos en palabras, sin formato de reloj, abreviaturas ni tablas. Pide 4 secciones: evaluación de la sesión de hoy, comparativa con las anteriores, proyección para las próximas salidas y puntos de mejora.
- `version_esquema` de la exportación sube a 2 (`notas`, `editada`, `en_curso`, `sesiones_anteriores_resumen`).
- Las descargas esperan 10 s antes de liberar el archivo temporal, para historiales grandes.
- **La app se separa en tres archivos:** `index.html` (markup), `app.css` (estilos) y `app.js` (lógica). Sigue sin compilación ni dependencias, y el comportamiento no cambia. El Service Worker pide `app.js` y `app.css` primero a la red, igual que el HTML, para que nunca se mezcle código de dos versiones. También los guarda para uso offline, y Forzar actualización los refresca.

## [1.7.0] - 2026-12-04

### Añadido

- **Prompt de entrenador para IA**: al compartir una sesión o el historial, el texto empieza con instrucciones para que el chat (Gemini, ChatGPT...) entregue resumen, análisis por ronda o evolución, qué mejorar, próxima sesión, plan de 2 semanas, hidratación, energía y preguntas de seguimiento. También va en el JSON como `instrucciones_para_ia`.

### Cambiado

- Las exportaciones incluyen el peso (`peso_kg` por sesión y `peso_actual_kg`) y marcan el agua con `registrada`: 0 ml solo indica que no hay registro (puede que no se bebiera o que no se anotara).

## [1.6.0] - 2026-12-04

### Añadido

- **Consejos por voz** (Ajustes > Alertas de Sesión, activado por defecto): un consejo breve de respiración o técnica a los 40 s de cada fase, rotando por ronda. No se dice en fases cortas ni si el sonido está apagado.
- Nuevos consejos en pantalla contra la sequedad de boca y garganta: respiración nasal en la caminata, inhalar por la nariz y soltar por la boca al trotar, la lengua detrás de los dientes de arriba e hidratación al llegar.
- Licencia MIT (`LICENSE`).
- Antes de iniciar se muestra un consejo de prehidratación (un vaso de agua 30-45 minutos antes).

### Corregido

- GPS: los hitos INICIO y REANUDAR quedaban sin coordenadas porque se registran antes del primer fix. Ahora se completan con la primera lectura válida de los 30 s siguientes, y el hito indica el retraso en `coordsDiferidasS`.
- La distancia reconstruida a partir de los hitos ya no suma lo recorrido entre PAUSA y REANUDAR.

## [1.5.0] - 2026-12-03

> Agrupa lo publicado durante el día como 1.4.0–1.4.3 sin entrada propia en el changelog ni tag. Por SemVer correspondía un aumento MINOR (nuevas funcionalidades), por eso se cierra como 1.5.0.

### Añadido

- **Estadísticas de uso opcionales (Google Analytics 4, `G-HQ7V2L86TR`)**, solo con consentimiento: interruptor en Ajustes, desactivado por defecto. Envía vistas y eventos anónimos (inicio y fin de sesión, compartir), sin GPS, peso ni datos personales. Sin conexión no hace nada.
- **Calorías estimadas**: campo "Kcal" en la telemetría y en el historial. Se calculan por velocidad GPS de cada fase (ACSM) o por tiempo (MET), con el peso configurado en **Ajustes > Perfil**. Excluyen pausas y fases saltadas, y no cuentan dos veces el tiempo tras un bloqueo de pantalla.
- **Análisis procesado por sesión** (tiempo activo, distancia, velocidad, ritmo y kcal por fase) guardado en el historial e incluido en las exportaciones JSON, con la descripción de campos para agentes de IA.
- **Compartir** una sesión o el historial completo con WhatsApp, Gemini u otras apps del dispositivo (Web Share API): resumen de texto más archivo con el JSON completo. Si no hay soporte, se descarga el archivo y se copia el resumen.
- Crédito al creador en Ajustes y en el README: "Creado por Edgardo Vasquez", con enlace a https://edgardovasquez.cl.
- **Ajustes > Forzar actualización**: descarga de nuevo la última versión y limpia el Service Worker y las cachés de la app, tras confirmar con dos toques. Si no hay conexión no toca nada. El historial, los ajustes y la sesión en curso se conservan.
- Botella de agua: un toque suma la cantidad por toque configurable (por defecto 100 ml) y la pulsación larga abre un panel propio, sin diálogos del navegador. El panel muestra el nivel de la botella y tiene el botón **Rellenar botella**, accesos rápidos +50/+100/+200/+500 ml, una cantidad personalizada para sumar o restar, la capacidad (50–5000 ml) y la cantidad por toque (10–1000 ml). Su diseño usa los mismos componentes que el panel de ajustes. El historial guarda el total bebido, la capacidad y el número de rellenos.

### Corregido

- Si el almacenamiento estaba lleno, la sesión recién terminada se perdía sin aviso. Ahora se descartan las sesiones más antiguas hasta que quepa.
- GPS: lo recorrido durante una pausa ya no se suma como distancia al reanudar.
- La barra de telemetría se recortaba a 320 px; ahora sus columnas se ajustan al contenido.
- La barra de telemetría mostraba dos campos "Ritmo": el bloque se había duplicado con el mismo `id="telePace"`, de modo que el segundo nunca se actualizaba y ocupaba una fila extra.
- Los manejadores de los avisos de instalación y actualización estaban registrados dos veces: "Recargar" enviaba `SKIP_WAITING` por duplicado.
- Android: al abrir la app, los botones inferiores podían quedar ocultos bajo la barra de navegación del sistema hasta entrar y salir de pantalla completa. La altura útil y el margen inferior ahora se miden con JS al arrancar y se vuelven a medir ante cambios.

### Cambiado

- El historial guarda **60 sesiones** (antes 15), muestra "N de 60" y avisa desde la 55 para exportar. Además, se pide al navegador almacenamiento persistente.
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
