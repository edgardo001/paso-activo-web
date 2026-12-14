# Publicar la PWA en Google Play (Trusted Web Activity)

- **Fecha:** 2026-12-08 (actualizado 2026-12-14)
- **Estado:** En progreso — Fase 1 (preparación web genérica); pendiente cuenta de Play Console, dominio definitivo y Fase 2 (Bubblewrap + assetlinks.json).
- **Objetivo:** tener PasoActivo en Google Play sin reescribir la app ni romper las reglas del proyecto. Es el primer paso antes de una posible app nativa (ver `2026-12-08-hoja-de-ruta-2.0.md`).

## Qué es una Trusted Web Activity (TWA)

- Es una app Android mínima que abre `https://<dominio>/` en **Chrome a pantalla completa**, sin barra de direcciones.
- El código es la misma PWA desplegada en Cloudflare Pages. Cada `git push` actualiza también la app de Play, sin publicar una versión nueva en la tienda.
- Android comprueba que la app y el dominio pertenecen al mismo dueño mediante **Digital Asset Links** (`/.well-known/assetlinks.json`). Si la verificación falla, la app abre el sitio en una pestaña de Chrome con la barra visible. Es el error más común.

## Por qué no requiere la versión 2.0

- **Datos:** la TWA usa el almacenamiento de Chrome para el mismo dominio (`localStorage`, cachés y Service Worker). En el mismo teléfono y con el mismo perfil de Chrome, el historial es el mismo de la PWA.
- **Compatibilidad:** no cambia ningún formato de datos ni de exportación.
- **Reglas de `AGENTS.md`:** este repositorio sigue sin compilación ni dependencias. El proyecto Android que genera Bubblewrap vive **fuera** de este repositorio (ver más abajo).
- **Lo que no gana:** acceso nativo. Sin podómetro del sistema, sin Health Connect y sin GPS en segundo plano. Eso queda para la opción nativa (Capacitor) de la hoja de ruta 2.0.

## Herramientas

- **Bubblewrap CLI** (`@bubblewrap/cli`, de Google): genera el proyecto Android desde `manifest.json` y produce el Android App Bundle (`.aab`) firmado.
  - Comandos útiles:
    - `bubblewrap init --manifest https://<dominio>/manifest.json`
    - `bubblewrap build`
    - `bubblewrap validate`: revisa los criterios de calidad de una TWA.
    - `bubblewrap fingerprint generateAssetLinks`
    - `bubblewrap play publish`: necesita una cuenta de servicio de Play.
  - Requisitos en el equipo: Node.js, JDK y Android SDK. Bubblewrap ofrece instalar estos dos últimos.
- **Alternativa sin terminal:** PWABuilder, que usa la misma librería con una interfaz web.

## Dónde vive cada cosa

| Pieza | Dónde | Por qué |
|---|---|---|
| Proyecto Android (`twa-manifest.json`, Gradle, `.aab`) | **Repositorio o carpeta aparte**, por ejemplo `paso-activo-android` | Es un paso de compilación con dependencias. `AGENTS.md` los prohíbe en este repositorio. |
| Llave de firma (`.keystore`) y contraseñas | **Fuera de todo repositorio**, con respaldo seguro | Si se pierde la llave de subida, hay que pedir su reemplazo a Google. Nunca debe subirse a git. |
| `/.well-known/assetlinks.json` | **Este repositorio**, desplegado en Cloudflare Pages | Debe servirse desde el mismo dominio que la PWA. |
| Página de política de privacidad | **Este repositorio** (`privacidad.html`) | Play exige una URL pública de política de privacidad. |

## Cambios necesarios en este repositorio (pequeños)

1. **`/.well-known/assetlinks.json`** (Fase 2, cuando exista dominio y llaves) con:
   - el nombre del paquete, por ejemplo `cl.edgardovasquez.pasoactivo` (decisión pendiente);
   - las huellas SHA-256 de la **llave de firma de Play** (Play Console > Integridad de la app) y de la **llave de subida**. Google recomienda ambas para poder depurar en local.
2. **`_headers`:**
   - `/privacidad.html` y `/privacidad` (por la redirección 308 de Cloudflare Pages) con `Cache-Control: public, max-age=0, must-revalidate`.
   - En Fase 2, `/.well-known/assetlinks.json` con `Content-Type: application/json` y una caché corta (no añadir antes porque Cloudflare Pages en modo SPA serviría `index.html` como JSON). Hay que comprobar después del despliegue que Cloudflare Pages sirve la carpeta `.well-known`.
3. **`privacidad.html`:** página estática, sin dependencias, con el estilo claro/oscuro sincronizado con la app. Debe explicar:
   - Los datos locales (`localStorage` con 6 claves, `Cache Storage` y `storage.persist()`): historial, progreso/insignias, peso, GPS, pasos y agua **se quedan en el teléfono**. Solo salen si la persona exporta/comparte o abre un hito en Google Maps.
   - Google Analytics 4 (`G-HQ7V2L86TR`) es **opcional**, solo se activa con consentimiento (`allow_google_signals: false`, `allow_ad_personalization_signals: false`) y envía vistas y 4 eventos anónimos, sin GPS, peso ni datos personales (regla 7 de `AGENTS.md`), procesando Google cookies `_ga*` e IP técnica bajo su política.
   - Cómo borrar los datos (incluido limpiar datos del sitio en Chrome si se usó la TWA).
4. **`manifest.json`:** revisar que esté listo para la TWA:
   - `id: "./"`, `name`, `short_name`, `start_url: "./"`, `display: "standalone"`;
   - iconos de 192 y 512, e idealmente uno *maskable* (nota Fase 2: verificar visualmente el recorte adaptativo Android de `icon-512.png`, ya que el radio exterior del anillo es 188 px frente a la zona segura adaptativa de ~156,4 px; si se recorta, generar `icon-maskable-512.png` dedicado);
   - `theme_color` y `background_color`.
5. **Notas para la siguiente versión de `js/` y Fase 2:**
   - En el próximo release que toque `js/` (v1.10.3, respetando la ventana de 1 semana de `AGENTS.md` §6), añadir `"./privacidad.html"` a `urls` de `forceAppUpdate()` en `js/18-modales.js`.
   - Al crear la cuenta de Google Play Console en Fase 2, alinear el correo público de desarrollador con `privacidad.html`.
6. **Documentación:** `docs/despliegue.md` (§3 Cabeceras y sección Google Play en Fase 2), README, `AGENTS.md`, `CHANGELOG.md` y `MEMORY.md`.

## Permisos dentro de la TWA

- **GPS:** Chrome pide el permiso igual que en la web. Bubblewrap tiene una opción para delegar la ubicación al permiso de Android. Hay que **verificar en la versión de Bubblewrap que se use** y probar con el GPS denegado (`AGENTS.md` §7).
- **Acelerómetro (pasos):** igual que en Chrome. Con la pantalla apagada sigue sin contar.
- **Wake Lock, voz, audio y MediaSession:** funcionan igual que en Chrome. Hay que probarlos con la pantalla bloqueada.

## Requisitos de Google Play

- **Cuenta de desarrollador:** pago único (US$25 al momento de escribir esto) y verificación de identidad.
- **Cuentas personales creadas después del 13-11-2023:** antes de publicar en producción, hay que hacer una **prueba cerrada con al menos 12 testers inscritos de forma continua durante 14 días** (ayuda de Play Console). Las cuentas de organización estarían exentas según guías de terceros; hay que confirmarlo con Google. Para la primera publicación conviene **contar unas 3 semanas**.
- **Ficha de la tienda:** descripción, capturas (se pueden sacar de la app a 360×640), icono de 512 e imagen destacada de 1024×500.
- **Seguridad de los datos (Data safety):** declarar honestamente:
  - ubicación, peso y actividad: se procesan **en el dispositivo** y solo se comparten cuando la persona exporta;
  - analítica: **opcional**, con consentimiento.
- **Clasificación de contenido** y **público objetivo**: adultos; no está dirigida a menores.
- **Nivel de API objetivo:** Play exige un `targetSdkVersion` reciente. Hay que actualizar Bubblewrap y volver a compilar cuando Google suba el mínimo.

## Versionado

- **Web:** sigue el SemVer de `VERSION` y `CHANGELOG`, sin cambios.
- **App Android:** tiene su propio `versionCode` (un entero que crece) y su `versionName`. Como la TWA solo carga el sitio, **solo se publica una versión nueva en Play** si cambia algo del envoltorio: icono, nombre, colores, permisos o el SDK objetivo. Se recomienda `versionName` igual a la versión web del momento, como referencia.

## Checklist

### Fase 1 — Preparación web genérica
- [x] Revisar `manifest.json` (`id`, `description`, icono *maskable*, colores).
- [x] Escribir `privacidad.html` genérica y enlazarla desde Ajustes (`index.html`).
- [x] Configurar `_headers` (`/privacidad.html` y `/privacidad`) y `sw.js` (precache + limpieza de redirecciones 308 para modo offline).
- [x] Añadir pruebas estáticas y de humo para `privacidad.html` y `manifest.json`.
- [x] Actualizar documentación viva (`README.md`, `AGENTS.md`, `MEMORY.md`, `CHANGELOG.md`, `docs/despliegue.md`, `docs/spects/README.md`).
- [x] Revisión Goldfish (EGM) de `privacidad.html` y de los cambios del repositorio (sin bloqueantes; hallazgos menores corregidos en `sw.js` y pruebas).

### Fase 2 — Dominio definitivo, Bubblewrap y Google Play (pendiente)
- [ ] Elegir el dominio definitivo y el nombre del paquete Android (ej. `cl.edgardovasquez.pasoactivo`).
- [ ] Crear la cuenta de Google Play Console (personal u organización: ver la regla de los 12 testers) y alinear el correo público de desarrollador con `privacidad.html`.
- [ ] Crear el proyecto Bubblewrap en una carpeta o repositorio aparte (`paso-activo-android`); `bubblewrap validate` y verificar visualmente el recorte del icono adaptativo (`icon-512.png` vs `icon-maskable-512.png`).
- [ ] Publicar `/.well-known/assetlinks.json` y su regla en `_headers`; verificar en producción que se sirve con `application/json`.
- [ ] Subir el `.aab` a una prueba cerrada; reunir 12 testers durante 14 días.
- [ ] Probar en la TWA: sin barra de Chrome, GPS denegado y permitido, voz y Wake Lock con la pantalla bloqueada, actualización del Service Worker y Forzar actualización.
- [ ] Ficha de la tienda, Seguridad de los datos y clasificación.
- [ ] Pedir acceso a producción y documentar el resultado en `docs/despliegue.md`, `MEMORY.md` y `CHANGELOG.md`.

## Fuentes

- [Trusted Web Activities Quick Start (Android Developers)](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2)
- [Quick start to Trusted Web Activities (Chrome)](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)
- [@bubblewrap/cli (npm)](https://npmjs.com/package/@bubblewrap/cli)
- [Adding Your Progressive Web App to Google Play (codelab)](https://developers.google.com/codelabs/pwa-in-play)
- [Requisito de pruebas para cuentas personales nuevas (Play Console)](https://support.google.com/googleplay/android-developer/answer/14151465)
