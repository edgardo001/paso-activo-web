/* ============================================================================
   PasoActivo — Service Worker
   ----------------------------------------------------------------------------
   Estrategia:
     - Navegaciones, HTML y el código de la app (app.css y js/*.js)
                            -> network-first (con fallback a caché offline).
       Nunca "congela" la app en una versión vieja cuando hay conexión, y el
       HTML nuevo nunca se mezcla con código viejo de la caché.
       PRECACHE debe listar los mismos js/*.js que index.html y que
       APP_CODE_FILES (js/01-datos.js), en el mismo orden.
     - Resto de estáticos   -> cache-first (iconos, manifest).

   Sube CACHE_VERSION al publicar cambios para invalidar la caché anterior.
   ========================================================================== */

var CACHE_VERSION = "pasoactivo-v1.10.0";

var PRECACHE = [
  "./",
  "./index.html",
  "./app.css",
  "./js/01-datos.js",
  "./js/02-dom.js",
  "./js/03-dispositivo.js",
  "./js/04-pasos.js",
  "./js/05-voz.js",
  "./js/06-plan.js",
  "./js/07-gps.js",
  "./js/08-almacen.js",
  "./js/09-calorias.js",
  "./js/10-analisis.js",
  "./js/11-analytics.js",
  "./js/12-progreso.js",
  "./js/13-progreso-ui.js",
  "./js/14-render.js",
  "./js/15-edicion.js",
  "./js/16-exportar.js",
  "./js/17-importar.js",
  "./js/18-modales.js",
  "./js/19-eventos.js",
  "./js/20-arranque.js",
  "./js/21-pwa.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(PRECACHE);
    })
    // No se llama a skipWaiting() aquí a propósito: la app muestra el aviso
    // #pwaUpdateBanner y solo activa la nueva versión cuando la persona pulsa
    // "Recargar" (mensaje SKIP_WAITING). Evita recargas y sesiones a medias.
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE_VERSION;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", function (event) {
  var request = event.request;

  if (request.method !== "GET") return;

  var url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  if (url.origin !== self.location.origin) return;

  var acceptsHtml = (request.headers.get("accept") || "").indexOf("text/html") !== -1;

  // El código de la app viaja junto con el HTML: mismo trato (network-first).
  var isAppCode = /\/(app\.(js|css)|js\/[^/]+\.js)$/.test(url.pathname);

  if (request.mode === "navigate" || acceptsHtml || isAppCode) {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          // Solo se cachean respuestas correctas: guardar un 404/500 dejaría
          // la app sirviendo un error desde caché cuando vuelva la red.
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return caches.match(request).then(function (cached) {
            return (
              cached ||
              (isAppCode ? Promise.resolve(null) : caches.match("./index.html")).then(function (fallback) {
                return (
                  fallback ||
                  new Response("Sin conexión", {
                    status: 503,
                    headers: { "Content-Type": "text/plain; charset=utf-8" }
                  })
                );
              })
            );
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;

      return fetch(request)
        .then(function (response) {
          if (response && response.ok && response.type === "basic") {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return cached || new Response("", { status: 503 });
        });
    })
  );
});
