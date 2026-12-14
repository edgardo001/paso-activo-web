# Publicar la PWA en Google Play (Trusted Web Activity)

- **Fecha:** 2026-12-08 (actualizado 2026-12-14)
- **Estado:** En progreso — Fase 1 y base de Fase 2 listas (`paso-activo-android` privado + `assetlinks.json`); pendiente DNS en Cloudflare Pages, cuenta de Play Console, llave definitiva y prueba cerrada.
- **Objetivo:** tener PasoActivo en Google Play sin reescribir la app ni romper las reglas del proyecto. Es el primer paso antes de una posible app nativa (ver `2026-12-08-hoja-de-ruta-2.0.md`).

## Qué es una Trusted Web Activity (TWA)

- Es una app Android mínima que abre `https://<dominio>/` en **Chrome a pantalla completa**, sin barra de direcciones.
- El código es la misma PWA desplegada en Cloudflare Pages. Cada `git push` actualiza también la app de Play, sin publicar una versión nueva en la tienda.
- Android comprueba que la app y el dominio pertenecen al mismo dueño mediante **Digital Asset Links** (`/.well-known/assetlinks.json`). Si la verificación falla, la app abre el sitio en una pestaña de Chrome con la barra visible. Es el error más común.

## Por qué no requiere la versión 2.0

- **Datos:** la TWA usa el almacenamiento de Chrome para el mismo dominio (`localStorage`, cachés y Service Worker). En el mismo teléfono y con el mismo perfil de Chrome, el historial es el mismo de la PWA.
- **Compatibilidad:** no cambia ningún formato de datos ni de exportación.
- **Reglas de `AGENTS.md`:** este repositorio sigue sin compilación ni dependencias. El proyecto Android que genera Bubblewrap vive **fuera** de este repositorio (`edgardo001/paso-activo-android`, privado).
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
| Proyecto Android (`twa-manifest.json`, Gradle, `.aab`) | **Repositorio privado aparte** (`edgardo001/paso-activo-android`) | Es un paso de compilación con dependencias. `AGENTS.md` los prohíbe en este repositorio. |
| Llave de firma (`.keystore`) y contraseñas | **Fuera de todo repositorio**, con respaldo seguro | Si se pierde la llave de subida, hay que pedir su reemplazo a Google. Nunca debe subirse a git. |
| `/.well-known/assetlinks.json` | **Este repositorio**, desplegado en Cloudflare Pages | Debe servirse desde el mismo dominio que la PWA. |
| Página de política de privacidad | **Este repositorio** (`privacidad.html`) | Play exige una URL pública de política de privacidad. |

## Cambios en este repositorio y decisiones tomadas

1. **`/.well-known/assetlinks.json`** (creado en Fase 2):
   - dominio: **`https://pasoactivo.edgardovasquez.cl`**;
   - nombre del paquete: **`cl.edgardovasquez.pasoactivo`**;
   - `sha256_cert_fingerprints`: inicia con la huella de la llave temporal de prueba (`04:3B:22:...`); cuando generes la llave definitiva de subida y actives **Play App Signing** (Play Console > Integridad de la app), añade ambas huellas definitivas aquí y retira la temporal.
2. **`_headers`:**
   - `/privacidad.html` y `/privacidad` (por la redirección 308 de Cloudflare Pages) con `Cache-Control: public, max-age=0, must-revalidate`.
   - `/.well-known/assetlinks.json` con `Content-Type: application/json` y `Cache-Control: public, max-age=3600`.
3. **`privacidad.html`:** página estática, sin dependencias, con el estilo claro/oscuro sincronizado con la app. Debe explicar:
   - Los datos locales (`localStorage` con 6 claves, `Cache Storage` y `storage.persist()`): historial, progreso/insignias, peso, GPS, pasos y agua **se quedan en el teléfono**. Solo salen si la persona exporta/comparte o abre un hito en Google Maps.
   - Google Analytics 4 (`G-HQ7V2L86TR`) es **opcional**, solo se activa con consentimiento (`allow_google_signals: false`, `allow_ad_personalization_signals: false`) y envía vistas y 4 eventos anónimos, sin GPS, peso ni datos personales (regla 7 de `AGENTS.md`), procesando Google cookies `_ga*` e IP técnica bajo su política.
   - Cómo borrar los datos (incluido limpiar datos del sitio en Chrome si se usó la TWA).
4. **`manifest.json` e icono adaptativo:**
   - `id: "./"`, `name`, `short_name`, `start_url: "./"`, `display: "standalone"`, `theme_color` y `background_color` (`#090d16`).
   - **Inspección real en Bubblewrap 1.28.1:** `ic_launcher.xml` envuelve `ic_maskable.png` (`328×328`) con `8.5 dp` de margen en los cuatro lados (`91 dp × 91 dp` dentro del lienzo `108 dp`), de modo que el radio exterior del anillo queda en `33,41 dp < 36,0 dp` (círculo visible `72/108`) sin recorte visible. No se necesita `icon-maskable-512.png`.
5. **Notas para la siguiente versión de `js/` y Play Console:**
   - En el próximo release que toque `js/` (pasada la ventana de 1 semana tras el 2026-12-13, `AGENTS.md` §6), añadir `"./privacidad.html"` a `urls` de `forceAppUpdate()` en `js/18-modales.js`.
   - Al crear la cuenta de Google Play Console, alinear el correo público de desarrollador con `privacidad.html`.
6. **Documentación:** `docs/despliegue.md` (§3 Cabeceras y §8 Android TWA), README, `AGENTS.md`, `CHANGELOG.md` y `MEMORY.md`.

## Permisos dentro de la TWA

- **GPS (`locationDelegation` desactivada en Bubblewrap 1.28.1):** en Bubblewrap 1.28.1 `DelegationService` usa `android:enabled="@bool/enableNotification"`. Con `enableNotifications: false`, el servicio queda desactivado y `locationDelegation` solo añade ~1 MB de `play-services-location` sin efecto (y activar notificaciones inyectaría permisos que contradicen `privacidad.html`). Se dejó `features: {}` para que Chrome gestione el permiso GPS igual que en la web; seguir probando con GPS denegado (`AGENTS.md` §7).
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
- **Nivel de API objetivo:** Play exige un `targetSdkVersion` reciente. El proyecto generado ya compila con `compileSdkVersion 36` y `targetSdkVersion 36`.

## Versionado

- **Web:** sigue el SemVer de `VERSION` y `CHANGELOG`, sin cambios.
- **App Android:** tiene su propio `versionCode` (un entero que crece) y su `versionName`. Como la TWA solo carga el sitio, **solo se publica una versión nueva en Play** si cambia algo del envoltorio: icono, nombre, colores, permisos o el SDK objetivo. Se recomienda `versionName` igual a la versión web del momento, como referencia (`versionCode: 1`, `appVersion: "1.10.2"`).

## Checklist

### Fase 1 — Preparación web genérica
- [x] Revisar `manifest.json` (`id`, `description`, icono *maskable*, colores).
- [x] Escribir `privacidad.html` genérica y enlazarla desde Ajustes (`index.html`).
- [x] Configurar `_headers` (`/privacidad.html` y `/privacidad`) y `sw.js` (precache + limpieza de redirecciones 308 para modo offline).
- [x] Añadir pruebas estáticas y de humo para `privacidad.html` y `manifest.json`.
- [x] Actualizar documentación viva (`README.md`, `AGENTS.md`, `MEMORY.md`, `CHANGELOG.md`, `docs/despliegue.md`, `docs/spects/README.md`).
- [x] Revisión Goldfish (EGM) de `privacidad.html` y de los cambios del repositorio (sin bloqueantes; hallazgos menores corregidos en `sw.js` y pruebas).

### Fase 2 — Dominio definitivo, Bubblewrap y Google Play
- [x] Elegir el dominio definitivo (`https://pasoactivo.edgardovasquez.cl`) y el nombre del paquete Android (`cl.edgardovasquez.pasoactivo`).
- [x] Crear el repositorio privado aparte `edgardo001/paso-activo-android` con Bubblewrap, verificar firma inicial (`apksigner verify` / `jarsigner`), retirar `locationDelegation` y confirmar compilación limpia con `./gradlew assembleRelease bundleRelease`, e inspeccionar visualmente `ic_maskable.png` (sin recorte visible con el padding de `ic_launcher.xml`).
- [x] Publicar `/.well-known/assetlinks.json` y su regla en `_headers` (validado en `tests/run.js`).
- [x] Configurar el dominio personalizado `pasoactivo.edgardovasquez.cl` en Cloudflare Pages y verificar en producción que `/.well-known/assetlinks.json` responde con `200` y `application/json`. *(Nota 2026-12-14: se verificó además que `https://paso-activo.edgardovasquez.cl` apunta al mismo proyecto y sirve los mismos archivos; pendiente decidir si se consolida la TWA en ese origen para compartir `localStorage`/SW. También se añadió temporalmente a `assetlinks.json` la huella de prueba `v1.10.2-b1` hasta configurar la llave definitiva.)*
- [ ] Crear la cuenta de Google Play Console (personal u organización: ver la regla de los 12 testers), generar la llave definitiva de subida fuera de Git, actualizar `sha256_cert_fingerprints` (llave definitiva + Play App Signing) y alinear el correo público de desarrollador con `privacidad.html`.
- [ ] Ejecutar `bubblewrap update` y `bubblewrap build` una vez activo el dominio; validar con `bubblewrap validate`.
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
