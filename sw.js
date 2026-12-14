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

// Sube sin tocar VERSION/APP_VERSION (1.10.2) mientras dure la ventana de 1 semana sin cambios en js/.
var CACHE_VERSION = "pasoactivo-v1.10.2-1";

var PRECACHE = [
  "./",
  "./index.html",
  "./privacidad.html",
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

// Cloudflare Pages redirige /index.html -> / y /privacidad.html -> /privacidad (308).
// Si una navegación offline recibe una Response con redirected === true, Chrome falla con ERR_FAILED.
function cleanRedirect(response) {
  if (!response || !response.redirected) return Promise.resolve(response);
  return response.arrayBuffer().then(function (buf) {
    var headers = new Headers(response.headers);
    headers.delete("content-encoding");
    headers.delete("content-length");
    return new Response(buf, {
      status: response.status,
      statusText: response.statusText,
      headers: headers
    });
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return fetch(url).then(function (res) {
            if (!res || !res.ok) {
              throw new Error("Precache HTTP error: " + url);
            }
            return cleanRedirect(res).then(function (clean) {
              return cache.put(url, clean);
            });
          });
        })
      );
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
            var cacheWrite = caches.open(CACHE_VERSION).then(function (cache) {
              return cleanRedirect(copy).then(function (clean) {
                return cache.put(request, clean);
              });
            }).catch(function () {});
            if (typeof event.waitUntil === "function") event.waitUntil(cacheWrite);
          }
          return response;
        })
        .catch(function () {
          return caches.match(request).then(function (cached) {
            if (cached) return cleanRedirect(cached);
            var fallbackUrl = /\/privacidad(?:\.html)?$/.test(url.pathname) ? "./privacidad.html" : "./index.html";
            return (isAppCode ? Promise.resolve(null) : caches.match(fallbackUrl)).then(function (fallback) {
              if (fallback) return cleanRedirect(fallback);
              return new Response("Sin conexión", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" }
              });
            });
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
