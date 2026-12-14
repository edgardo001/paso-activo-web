# PasoActivo — Intervalos & GPS

Entrenador de intervalos de running **100 % privado y offline-first**. Alterna trote suave y caminata rápida en sesiones guiadas por voz y sonido, sin backend, sin cuentas, sin publicidad y sin telemetría externa: **todos los datos se quedan en tu dispositivo**.

Pensado tanto para trayectos lineales (*run commuting*) como para rutas de ida y vuelta desde casa.

**Versión 1.10.0** · [Historial de cambios](CHANGELOG.md)

---

## Características

- **Motor de tiempo absoluto (`Date.now()`)** que sobrevive al bloqueo de pantalla y a la suspensión del navegador.
- **12 niveles en dos etapas** (Principiante e Intermedio) y **modo A medida**.
- **Progresión con insignias**: al terminar, la app pregunta "¿Cómo te sentiste?" y te dice si la sesión cuenta para subir de nivel. Un nivel se supera (insignia de bronce) con varias sesiones válidas en días distintos y un tiempo mínimo; repetirlo da plata y oro. El selector de niveles muestra tu avance, las insignias y el nivel sugerido. Puedes elegir cualquier nivel cuando quieras: el progreso solo informa.
- **Reloj con dos anillos**: el exterior muestra cuánto falta de la sesión y el interior cuánto falta de la fase actual, con su color. Debajo se lee "Llevas 05:05 · Faltan 19:55".
- **Modo Ida y Vuelta**: aviso de voz y tono al 50 % del recorrido ("Mitad del camino. Date la vuelta hacia casa"), con hito GPS `PUNTO_RETORNO`.
- **Guía del plan**: el botón **Plan** (a la izquierda, frente a la botella) explica qué hacer en cada etapa: calentamiento, trote suave, caminata rápida y vuelta a la calma. Al empezar cada fase, la voz dice qué hacer y por cuánto tiempo.
- **Consejos de respiración e hidratación**: en pantalla rotan cada 25 s; además, si está activo **Ajustes > Consejos por voz**, se dice uno en voz alta a los 40 s de cada fase (solo en fases con margen suficiente, sin pisar el aviso de 10 s).
- **Audio en segundo plano** con `AudioContext`, `speechSynthesis` (voz en español) y un bucle WAV silencioso enlazado a la `MediaSession API` para mantener la sesión viva con la pantalla bloqueada.
- **Wake Lock** para impedir que se apague la pantalla durante la sesión.
- **Telemetría GPS** con filtro de precisión (≤ 55 m) y distancia acumulada por **fórmula de Haversine**.
- **Calorías estimadas** (aprox. ±20–30 %): por velocidad GPS de cada fase (ecuaciones ACSM) o, sin GPS, por tiempo (MET). Requiere configurar el peso en **Ajustes > Perfil**, que se guarda en el teléfono y solo sale de él en las exportaciones que tú compartes. No cuentan las pausas ni las fases saltadas.
- **Exportar y compartir para IA**: cada sesión guarda un análisis procesado (tiempo activo, distancia, ritmo y kcal por fase). Con **Compartir** (por sesión o el historial completo) se envía a WhatsApp, Gemini u otra app un resumen más un archivo con el JSON completo y la descripción de sus campos, listo para que un agente de IA lo analice. El texto empieza con un **prompt de entrenador** que le pide resumen, análisis, qué mejorar, la próxima sesión, un plan de 2 semanas, hidratación, energía y preguntas sobre cómo te sentiste. La exportación incluye calorías, peso, agua y tus notas; si el agua figura en 0 ml, el prompt aclara que solo significa que no hay registro. El prompt pide una respuesta pensada para escucharla con un lector de voz (números en palabras, sin tablas) en 4 partes: evaluación de la sesión, comparativa con las anteriores, qué esperar en las próximas salidas y puntos de mejora.
- **Historial JSON y Compartir IA**: en **Telemetría GPS e Historial**, "Historial JSON" descarga el historial completo (incluida la sesión en curso) para adjuntarlo donde quieras, por ejemplo en un chat de Gemini ya abierto; "Compartir IA" lo envía a otra app. Ambos preguntan antes qué período enviar (todo, hoy, 7 o 30 días, o un rango de fechas) y muestran cuántas sesiones son y cuánto pesa el archivo.
- **Contador de pasos**: bajo "Bloquear pantalla" y dentro de la pantalla de bloqueo se ven los pasos y la cadencia (pasos por minuto). Se estiman con el acelerómetro y solo se cuentan con la pantalla encendida: el navegador no entrega el sensor con la pantalla apagada, por eso conviene usar **Bloquear pantalla** de la app. En iPhone se pide permiso de movimiento al iniciar.
- **Importar registros**: "Importar registros" agrega al historial las sesiones de un archivo exportado con Historial JSON, JSON o Compartir (también el `.txt`). Útil para pasar tus sesiones del teléfono a otro equipo. Las sesiones repetidas no se duplican.
- **Editar una sesión después de entrenar**: en cada sesión del historial, **Editar** permite anotar el agua que tomaste al llegar, escribir notas y sensaciones, y corregir la distancia si falló el GPS (recalcula ritmo, velocidad y calorías). Las exportaciones marcan la sesión como editada.
- **Historial local** de las últimas 60 sesiones (≈ 1 mes a 2 sesiones diarias; avisa antes de llegar al límite) y exportación a **CSV**, **JSON** y portapapeles, con enlaces directos a Google Maps por hito.
- **Botella de agua**: un toque en la botella suma la cantidad por toque (por defecto 100 ml). Mantenerla pulsada abre un panel con el nivel de la botella, el botón **Rellenar botella**, accesos rápidos (+50, +100, +200, +500 ml), una cantidad personalizada para sumar o restar, la capacidad de la botella (50–5000 ml, por defecto 500) y la cantidad por toque (10–1000 ml). El total bebido y los rellenos se guardan en el historial de cada sesión.
- **Modo claro / oscuro** con sincronización de `theme-color`.
- **PWA instalable**: funciona sin señal después de la primera carga. Si quedas con una versión vieja, usa **Ajustes > Forzar actualización**: conserva tu historial y tus ajustes.
- **Cero emojis**: toda la interfaz usa iconos SVG inline.

### Niveles

**Principiante** (meta: aguantar bloques de 8 minutos)

| Nivel | Trote | Caminata | Rondas |
|-------|-------|----------|--------|
| 1 | 1 min | 2 min | 5 |
| 2 | 2 min | 2 min | 4 |
| 3 | 3 min | 1.5 min | 4 |
| 4 | 4 min | 1.5 min | 4 |
| 5 | 5 min | 1 min | 4 |
| 6 | 8 min | 1 min | 3 |

**Intermedio** (meta: correr 30 minutos seguidos, aproximadamente 5 km)

| Nivel | Plan |
|-------|------|
| Intermedio 1 | 12 min trote / 1 min caminata × 2 |
| Intermedio 2 | 15 min trote / 1 min caminata × 2 |
| Intermedio 3 | 20 min de trote continuo |
| Intermedio 4 | 25 min de trote continuo |
| Intermedio 5 | 30 min de trote continuo |
| Intermedio 6 | 35 min de trote continuo |

Todos incluyen 5 min de calentamiento y 5 min de enfriamiento (omitibles). El modo **A medida** empieza directamente en el bloque de trote configurado.

#### Cuándo se supera un nivel

| Etapa | Bronce (nivel superado) | Plata (días en total) | Oro (días en total) |
|---|---|---|---|
| Principiante | 3 sesiones válidas en días distintos, a lo largo de al menos 5 días | 6 | 9 |
| Intermedio | 4 sesiones válidas en días distintos, a lo largo de al menos 10 días | 8 | 12 |

- **El lapso** se cuenta desde el día de la primera sesión válida hasta el de la última, ambos incluidos. Ejemplo: lunes, miércoles y viernes suman 5 días.
- **Esperar no basta:** si completas las sesiones antes del lapso, el bronce llega con tu próxima sesión válida a partir del día 5. Plata y oro cuentan en total, incluidas las del bronce.
- **Sesión válida:** hiciste al menos el 90 % de los minutos de trote del plan y no la marcaste como "Muy duro". Se cuenta un día por nivel, aunque entrenes dos veces.
  - Omitir la pregunta "¿Cómo te sentiste?" no impide que cuente.
  - "Muy duro" solo hace que esa sesión no cuente; no pierdes las anteriores. Se puede cambiar en **Editar sesión**.
  - **A medida** no cuenta para subir de nivel.
- **Cierre automático:** si vuelves a la app más de 15 minutos después de la hora en que el plan debía terminar, o si la app no estuvo abierta durante más del 10 % del trote, la sesión se cierra sola y te pregunta si la hiciste completa. Hasta que lo confirmes, no cuenta.
- **Superado por un nivel superior:** superar un nivel marca con un check todos los anteriores, incluso los de la etapa previa.
- Las insignias no se pierden aunque el historial pase de 60 sesiones. Viajan en **Historial JSON** y en **Compartir IA**, y al importar se suman a las que ya tienes.

---

## Estructura del repositorio

```
.
├── index.html            # Markup de la app
├── privacidad.html       # Política de privacidad estática
├── app.css               # Estilos
├── js/                   # Lógica de la app: 21 scripts numerados en orden de carga
│   ├── 01-datos.js       #   niveles, consejos y estado por defecto
│   ├── ...               #   uno por área (voz, plan, GPS, progreso, importar...)
│   └── 21-pwa.js         #   registro del Service Worker
├── tests/                # Pruebas en Node puro (node tests/run.js)
├── manifest.json         # Manifiesto PWA
├── sw.js                 # Service Worker (network-first para HTML, cache-first para estáticos)
├── icon.svg              # Icono vectorial fuente
├── icon-192.png          # Icono PWA
├── icon-512.png          # Icono PWA / maskable
├── apple-touch-icon.png  # Icono iOS
├── _headers              # Cabeceras de Cloudflare Pages
├── .nojekyll             # Evita el procesado de Jekyll en GitHub Pages
├── scripts/
│   └── make-icons.ps1    # Regenera los PNG desde el diseño del SVG
├── docs/
│   ├── README.md         # Índice de la documentación
│   ├── arquitectura.md   # Funcionamiento interno
│   └── despliegue.md     # Cloudflare Pages, SW y verificación
├── CHANGELOG.md          # Historial de versiones
├── VERSION               # Versión actual (SemVer)
├── README.md
├── AGENTS.md             # Instrucciones para agentes de código
└── MEMORY.md             # Decisiones y memoria técnica
```

Sin dependencias, sin `node_modules` y sin paso de compilación.

---

## Documentación

Índice completo en **[docs/README.md](docs/README.md)**.

| Documento | Para qué |
|---|---|
| [AGENTS.md](AGENTS.md) | Reglas de código y convenciones para agentes. |
| [MEMORY.md](MEMORY.md) | Decisiones, esquemas de datos y errores resueltos. |
| [docs/arquitectura.md](docs/arquitectura.md) | Cómo funciona por dentro (con diagramas). |
| [docs/despliegue.md](docs/despliegue.md) | Publicación, caché del SW y verificación. |
| [CHANGELOG.md](CHANGELOG.md) | Historial de versiones. |

### Mantenimiento

La documentación se actualiza **en el mismo commit o PR** que el cambio:

- Funcionalidad visible → `README.md` y `CHANGELOG.md`.
- Regla, convención o comando → `AGENTS.md`.
- Decisión, esquema de datos o bug resuelto → `MEMORY.md` (entrada fechada).
- Flujo interno o de publicación → `docs/`.

No se elimina documentación sin migrar antes su contenido útil. Detalle y cadencia en [docs/README.md#mantenimiento](docs/README.md#mantenimiento).

---

## Uso local

**Opción 1 — servidor estático (recomendado, habilita Service Worker y GPS):**

```bash
npx serve .
# o
python -m http.server 8080
```

Abre `http://localhost:8080`.

**Opción 2 — abrir `index.html` directamente:** funciona, pero el Service Worker y la instalación PWA quedan desactivados (`file://`).

**Pruebas** (Node puro, sin instalar nada):

```bash
node tests/run.js           # pruebas unitarias
node tests/smoke/correr.js  # prueba completa en Chrome sin ventana (Node 22 o superior)
```

> El GPS y el Wake Lock requieren un **contexto seguro** (HTTPS o `localhost`). En producción, Cloudflare Pages sirve con HTTPS automáticamente.

---

## Commits

El repositorio usa [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```
feat(pwa): añade service worker con caché offline
fix(gps): descarta precisiones mayores a 55 m
docs: corrige la tabla de niveles del README
```

Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

Un hook versionado valida cada mensaje. Actívalo una vez tras clonar:

```bash
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

---

## Despliegue en Cloudflare Pages

1. Sube el repositorio a GitHub (`paso-activo-web`).
2. En Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**.
3. Selecciona el repositorio y configura:
   - **Framework preset:** `None`
   - **Build command:** *(vacío)*
   - **Build output directory:** `/`
4. **Save and Deploy**. Cada `push` a `main` redespliega automáticamente.
5. (Opcional) Añade un dominio personalizado en **Custom domains**; el certificado HTTPS es automático.

Las cabeceras de `_headers` se aplican solas al desplegar.

---

## Privacidad

- No hay servidor ni API externa para tus datos de entrenamiento.
- Al **compartir** o **exportar**, el archivo incluye tu GPS, tu peso y tus calorías: revisa con quién lo compartes.
- **Estadísticas de uso opcionales (Google Analytics 4):** desactivadas por defecto. Solo se activan si las enciendes en **Ajustes > Estadísticas de uso anónimas**.
  - Al activarlas se envían vistas y eventos anónimos: sesión iniciada o terminada, nivel, duración y compartir.
  - **Nunca** se envían el GPS, el peso, el agua ni el historial.
  - Al desactivarlas se detiene el envío y se borran las cookies `_ga`.
- Las coordenadas GPS solo se guardan en `localStorage` del propio dispositivo.
- Al borrar los datos del sitio desaparece todo el historial.
- Detalle completo en [privacidad.html](privacidad.html) (también accesible desde **Ajustes**).

---

## Hoja de ruta

- [x] Empaquetado PWA (manifest + Service Worker + iconos).
- [ ] Publicación en Google Play como Trusted Web Activity, sin fecha: primero hay que crear la cuenta de desarrollador de Google Play ([plan](docs/spects/2026-12-08-playstore-twa.md)).
- [ ] Idiomas español e inglés, sin fecha ([plan](docs/spects/2026-12-08-i18n-es-en.md)).
- [ ] Etapa **Avanzado** (fartlek, series y tempo) e historial sin límite ([hoja de ruta 2.0](docs/spects/2026-12-08-hoja-de-ruta-2.0.md)).
- [ ] Empaquetado nativo en Android con **Capacitor** (acceso a GPS en segundo plano real y notificaciones persistentes).
- [ ] Modo "carrera libre" sin plan fijo.
- [ ] Exportación a GPX.

---

## Autor

Creado por [Edgardo Vasquez](https://edgardovasquez.cl).

---

## Licencia

Distribuido bajo la licencia [MIT](LICENSE). Puedes usar, copiar, modificar y redistribuir el código, incluso con fines comerciales, siempre que conserves el aviso de copyright y la licencia.
