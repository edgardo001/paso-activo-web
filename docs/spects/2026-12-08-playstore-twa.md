# Publicar la PWA en Google Play (Trusted Web Activity)

- **Fecha:** 2026-12-08
- **Estado:** Deseable, **sin fecha**, no iniciada. El usuario debe crear primero la cuenta de desarrollador de Google Play (pago único; ver "Requisitos de Google Play").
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
| Página de política de privacidad | **Este repositorio** (por ejemplo `privacidad.html`) | Play exige una URL pública de política de privacidad. |

## Cambios necesarios en este repositorio (pequeños)

1. **`/.well-known/assetlinks.json`** con:
   - el nombre del paquete, por ejemplo `cl.edgardovasquez.pasoactivo` (decisión pendiente);
   - las huellas SHA-256 de la **llave de firma de Play** (Play Console > Integridad de la app) y de la **llave de subida**. Google recomienda ambas para poder depurar en local.
2. **`_headers`:** `Content-Type: application/json` para `/.well-known/assetlinks.json` y una caché corta. Hay que comprobar después del despliegue que Cloudflare Pages sirve la carpeta `.well-known`.
3. **`privacidad.html`:** página estática, sin dependencias, con el mismo estilo de la app. Debe explicar:
   - Los datos (historial, peso, GPS, pasos y agua) **se quedan en el teléfono**. Solo salen si la persona exporta o comparte.
   - Google Analytics 4 es **opcional**, solo se activa con consentimiento y envía eventos anónimos, sin GPS, peso ni datos personales (regla 7 de `AGENTS.md`).
   - Cómo borrar los datos.
4. **`manifest.json`:** revisar que esté listo para la TWA:
   - `name`, `short_name`, `start_url: "./"`, `display: "standalone"`;
   - iconos de 192 y 512, e idealmente uno *maskable*;
   - `theme_color` y `background_color`.
5. **Documentación:** `docs/despliegue.md` (sección "Google Play"), README (cómo instalarla desde Play), CHANGELOG y MEMORY.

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

## Checklist (cuando se decida empezar)

- [ ] Elegir el dominio definitivo y el nombre del paquete Android.
- [ ] Crear la cuenta de Google Play Console (personal u organización: ver la regla de los 12 testers).
- [ ] Revisar `manifest.json` (icono *maskable*, colores).
- [ ] Escribir `privacidad.html` y enlazarla desde Ajustes.
- [ ] Crear el proyecto Bubblewrap en una carpeta o repositorio aparte; `bubblewrap validate`.
- [ ] Publicar `/.well-known/assetlinks.json` y `_headers`; verificar que se sirve con `application/json`.
- [ ] Subir el `.aab` a una prueba cerrada; reunir 12 testers durante 14 días.
- [ ] Probar en la TWA: sin barra de Chrome, GPS denegado y permitido, voz y Wake Lock con la pantalla bloqueada, actualización del Service Worker y Forzar actualización.
- [ ] Ficha de la tienda, Seguridad de los datos y clasificación.
- [ ] Pedir acceso a producción.
- [ ] Documentar el resultado en `docs/despliegue.md`, MEMORY y CHANGELOG.
- [ ] Revisión Goldfish (EGM) de `privacidad.html` y de los cambios del repositorio.

## Fuentes

- [Trusted Web Activities Quick Start (Android Developers)](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2)
- [Quick start to Trusted Web Activities (Chrome)](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)
- [@bubblewrap/cli (npm)](https://npmjs.com/package/@bubblewrap/cli)
- [Adding Your Progressive Web App to Google Play (codelab)](https://developers.google.com/codelabs/pwa-in-play)
- [Requisito de pruebas para cuentas personales nuevas (Play Console)](https://support.google.com/googleplay/android-developer/answer/14151465)
