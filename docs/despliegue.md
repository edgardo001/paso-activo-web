# Despliegue

PasoActivo es un sitio **estático puro**: no hay build, ni variables de entorno, ni runtime de servidor. Se publica subiendo los archivos tal cual.

---

## 1. Requisitos

- Repositorio en GitHub: `edgardo001/paso-activo-web`.
- Rama de producción: `main`.
- Cuenta de Cloudflare (plan gratuito suficiente).

No se necesita Node, npm ni ninguna herramienta de compilación para desplegar.

## 2. Flujo de trabajo con Git

```bash
git switch -c feat/mi-cambio
# ...editar...
git add -A
git commit -m "feat(ui): añade indicador de próxima fase"
git push -u origin feat/mi-cambio
```

Al fusionar en `main` se dispara el despliegue automático.

```mermaid
flowchart LR
    C["commit<br/>Conventional Commits"] --> P["push a GitHub"]
    P --> CF["Cloudflare Pages<br/>sin build"]
    CF --> CDN["CDN global<br/>HTTPS"]
    CDN --> SW["Service Worker<br/>network-first HTML"]
    SW --> U["Usuario con la versión nueva"]
    CF -.-> PREV["Preview por rama"]
```

### Convención de mensajes

[Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/). El hook `.githooks/commit-msg` rechaza mensajes inválidos.

```bash
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

## 3. Configurar Cloudflare Pages

1. **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.**
2. Autoriza GitHub y selecciona `paso-activo-web`.
3. Configuración de build:

   | Campo | Valor |
   |---|---|
   | Framework preset | `None` |
   | Build command | *(vacío)* |
   | Build output directory | `/` |
   | Root directory | *(vacío)* |

4. **Save and Deploy.**
5. Cada `push` a `main` genera un despliegue de producción; las demás ramas generan *previews* con su propia URL.

### Cabeceras

`_headers` se aplica automáticamente:

- `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy: geolocation=(self)`.
- `index.html`, `/privacidad.html`, `/privacidad`, `app.css` y `js/*` sin caché (`must-revalidate`) para no servir código ni políticas viejas ni mezclar versiones (en Cloudflare Pages `/privacidad.html` redirige con `308` a `/privacidad`, por eso se cubren ambas rutas y `sw.js` limpia las respuestas redirigidas antes de cachearlas).
- `/.well-known/assetlinks.json` con `Content-Type: application/json` y caché de 1 hora (`max-age=3600`).
- Después de publicar un cambio en `js/`, espera una semana antes de publicar otro que toque `js/`: hasta que cada persona toca "Recargar", su Service Worker anterior sirve el código que tenga guardado (ver `AGENTS.md` §6).
- `sw.js` sin caché; iconos con caché de una semana.

## 4. Dominio personalizado y HTTPS

1. **Pages → tu proyecto → Custom domains → Set up a custom domain.**
2. Si el dominio está en Cloudflare, el registro DNS se crea solo.
3. Si está fuera, añade el `CNAME` que indique el panel.
4. El certificado TLS se emite y renueva automáticamente.

No configures HTTPS forzado manualmente: Pages ya redirige HTTP → HTTPS.

## 5. Service Worker: actualizaciones y caché

El SW es **network-first para el HTML**, así que los usuarios reciben la versión nueva en cuanto hay red. Aun así:

- **Al cambiar assets** (iconos, manifest, HTML), sube `CACHE_VERSION` en `sw.js` (`pasoactivo-v1` → `pasoactivo-v2`). El `activate` borra las cachés antiguas.
- **Si un usuario ve una versión vieja:**
  1. DevTools → Application → Service Workers → **Update on reload**.
  2. O `Unregister` + recarga forzada.
  3. En móvil: cerrar la pestaña/app y volver a abrir.

### Usuarios con una versión vieja

Si alguien reporta que no ve un cambio ya publicado, pídele que use **Ajustes > Forzar actualización** con conexión. El botón refresca los archivos, desregistra el Service Worker y borra las cachés de la app. No toca el historial ni los ajustes, que viven en `localStorage`.

### Rollback

Cloudflare Pages conserva todos los despliegues: **Deployments → elegir uno anterior → Rollback**. Para el SW, recuerda que el rollback de `sw.js` no revierte cachés ya instaladas en los dispositivos; la siguiente visita las reemplazará.

## 6. Alternativa: GitHub Pages

El repo es compatible sin cambios:

1. **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)`.**
2. `.nojekyll` ya está incluido (evita que Jekyll ignore archivos).
3. Las rutas relativas funcionan también en `https://usuario.github.io/paso-activo-web/`.

Limitación: GitHub Pages no aplica `_headers`, así que se pierden las cabeceras de seguridad y de caché fina.

## 7. Verificación tras desplegar

- [ ] Carga la URL en móvil y en escritorio.
- [ ] **Application → Manifest**: sin errores y con icono 192/512.
- [ ] **Application → Service Workers**: `activated and is running`.
- [ ] Modo avión tras la primera carga: la app abre y funciona.
- [ ] "Añadir a pantalla de inicio": icono correcto, sin recortes y sin barra del navegador.
- [ ] Permiso de ubicación concedido y denegado.
- [ ] Lighthouse (móvil): PWA instalable, sin errores de consola.
- [ ] `theme-color` cambia al alternar claro/oscuro.

## 8. Android TWA (Google Play)

El envoltorio Android vive en el repositorio privado hermano `edgardo001/paso-activo-android` (para mantener `paso-activo-web` sin compilación ni dependencias) y apunta a **`https://pasoactivo.edgardovasquez.cl`** con paquete **`cl.edgardovasquez.pasoactivo`**.

1. **Configurar dominio personalizado en Cloudflare Pages:** añadir `pasoactivo.edgardovasquez.cl` en **Custom domains** y comprobar que devuelven HTTP `200`:
   - `https://pasoactivo.edgardovasquez.cl/manifest.json`
   - `https://pasoactivo.edgardovasquez.cl/privacidad`
   - `https://pasoactivo.edgardovasquez.cl/.well-known/assetlinks.json` (con `Content-Type: application/json`)
2. **Llave definitiva de subida y Google Play App Signing:** la primera generación de `paso-activo-android` usó una llave temporal. Antes de subir a Play Console, genera una llave definitiva fuera de Git (ver `paso-activo-android/README.md`) y añade tanto su SHA-256 como la SHA-256 de **Play App Signing** (Play Console → Integridad de la app) a `sha256_cert_fingerprints` en [`.well-known/assetlinks.json`](../.well-known/assetlinks.json).
3. **Compilación y descarga en GitHub Actions:** `edgardo001/paso-activo-android` compila automáticamente `.apk` y `.aab` en GitHub Actions (descargables desde **Actions → Artifacts** o **Releases**), usando los Secrets del repositorio para firmar los builds de producción.
4. **URL interna y cambio de dominio:** la URL que abre el APK queda compilada en `paso-activo-android` desde `app/build.gradle` (`hostName`, `launchUrl`, `webManifestUrl`), `app/src/main/res/values/strings.xml` (`assetStatements`) y `twa-manifest.json` (consumidos por `AndroidManifest.xml`). Cambiar el dominio requiere recompilar el APK/AAB. Ten en cuenta que `localStorage` y el Service Worker se aíslan por origen: si la app web ya se usaba en otro subdominio del mismo proyecto (p. ej. `paso-activo.edgardovasquez.cl`), usar ese mismo dominio en la TWA comparte historial y ajustes.
5. **Actualizaciones y caché de Asset Links:** cada `git push` a `main` en `paso-activo-web` actualiza la app TWA automáticamente vía web/Service Worker; solo hace falta recompilar y subir un `.aab` nuevo en `paso-activo-android` si cambian URL, icono, nombre, colores, permisos o `targetSdkVersion`. Si tras actualizar `assetlinks.json` sigue viéndose la barra de Chrome en Android, fuerza la detención y borra la caché/almacenamiento de la app (o reinstala) con Chrome como navegador predeterminado.

## 9. Referencia

La estructura y el enfoque de despliegue estático toman como referencia [edgardo001/ui-templates](https://github.com/edgardo001/ui-templates).
