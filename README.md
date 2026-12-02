# PasoActivo — Intervalos & GPS

Entrenador de intervalos de running **100 % privado y offline-first**. Alterna trote suave y caminata rápida en sesiones guiadas por voz y sonido, sin backend, sin cuentas, sin publicidad y sin telemetría externa: **todos los datos se quedan en tu dispositivo**.

Pensado tanto para trayectos lineales (*run commuting*) como para rutas de ida y vuelta desde casa.

**Versión 1.0.0** · [Historial de cambios](CHANGELOG.md)

---

## Características

- **Motor de tiempo absoluto (`Date.now()`)** que sobrevive al bloqueo de pantalla y a la suspensión del navegador.
- **6 niveles progresivos** y **modo A medida**.
- **Modo Ida y Vuelta**: aviso de voz y tono al 50 % del recorrido ("Mitad del camino. Date la vuelta hacia casa"), con hito GPS `PUNTO_RETORNO`.
- **Audio en segundo plano** con `AudioContext`, `speechSynthesis` (voz en español) y un bucle WAV silencioso enlazado a la `MediaSession API` para mantener la sesión viva con la pantalla bloqueada.
- **Wake Lock** para impedir que se apague la pantalla durante la sesión.
- **Telemetría GPS** con filtro de precisión (≤ 55 m) y distancia acumulada por **fórmula de Haversine**.
- **Historial local** de las últimas 15 sesiones y exportación a **CSV**, **JSON** y portapapeles, con enlaces directos a Google Maps por hito.
- **Modo claro / oscuro** con sincronización de `theme-color`.
- **PWA instalable**: funciona sin señal después de la primera carga.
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
├── index.html            # Aplicación completa (HTML + CSS + JS en un solo archivo)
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

- No hay servidor ni API externa.
- No se recogen analíticas ni identificadores.
- Las coordenadas GPS solo se guardan en `localStorage` del propio dispositivo.
- Al borrar los datos del sitio desaparece todo el historial.

---

## Hoja de ruta

- [x] Empaquetado PWA (manifest + Service Worker + iconos).
- [ ] Empaquetado nativo en Android con **Capacitor** (acceso a GPS en segundo plano real y notificaciones persistentes).
- [ ] Modo "carrera libre" sin plan fijo.
- [ ] Exportación a GPX.
