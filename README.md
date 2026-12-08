# PasoActivo — Intervalos & GPS

Entrenador de intervalos de running **100 % privado y offline-first**. Alterna trote suave y caminata rápida en sesiones guiadas por voz y sonido, sin backend, sin cuentas, sin publicidad y sin telemetría externa: **todos los datos se quedan en tu dispositivo**.

Pensado tanto para trayectos lineales (*run commuting*) como para rutas de ida y vuelta desde casa.

**Versión 1.0.0** · [Historial de cambios](CHANGELOG.md)

---

## Características

- **Motor de tiempo absoluto (`Date.now()`)** que sobrevive al bloqueo de pantalla y a la suspensión del navegador.
- **6 niveles progresivos** y **modo A medida**.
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

| Nivel | Trote | Caminata | Rondas |
|-------|-------|----------|--------|
| 1 | 1 min | 2 min | 5 |
| 2 | 2 min | 2 min | 4 |
| 3 | 3 min | 1.5 min | 4 |
| 4 | 4 min | 1.5 min | 4 |
| 5 | 5 min | 1 min | 4 |
| 6 | 8 min | 1 min | 3 |

Los niveles 1–6 incluyen 5 min de calentamiento y 5 min de enfriamiento (omitibles). El modo **A medida** empieza directamente en el bloque de trote configurado.

---

## Estructura del repositorio

```
.
├── index.html            # Markup de la app
├── app.css               # Estilos
├── app.js                # Lógica de la app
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

---

## Hoja de ruta

- [x] Empaquetado PWA (manifest + Service Worker + iconos).
- [ ] Empaquetado nativo en Android con **Capacitor** (acceso a GPS en segundo plano real y notificaciones persistentes).
- [ ] Modo "carrera libre" sin plan fijo.
- [ ] Exportación a GPX.

---

## Autor

Creado por [Edgardo Vasquez](https://edgardovasquez.cl).

---

## Licencia

Distribuido bajo la licencia [MIT](LICENSE). Puedes usar, copiar, modificar y redistribuir el código, incluso con fines comerciales, siempre que conserves el aviso de copyright y la licencia.
