/* ==========================================================================
   PasoActivo — 18-modales.js
   Modales de GPS y bienvenida, aviso de sesión, instalación PWA, aviso de
   actualización y Forzar actualización (solo funciones y variables).
   Usa: 01-datos.js, 02-dom.js, 07-gps.js, 08-almacen.js, 14-render.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

function openGpsModal() {
  var wasOpen = el.gpsModal.classList.contains("open");
  updateGpsUi();
  renderModalData();
  el.gpsModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
}

function closeGpsModal() {
  var wasOpen = el.gpsModal.classList.contains("open");
  el.gpsModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
}

function showSessionToast() {
  clearTimeout(sessionToastTimer);
  el.sessionToast.classList.add("is-visible");
  sessionToastTimer = setTimeout(hideSessionToast, 9000);
}

function hideSessionToast() {
  clearTimeout(sessionToastTimer);
  sessionToastTimer = null;
  el.sessionToast.classList.remove("is-visible");
}

function openWelcomeModal() {
  var wasOpen = el.welcomeModal.classList.contains("open");
  el.welcomeModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
}

function closeWelcomeModal() {
  var wasOpen = el.welcomeModal.classList.contains("open");
  el.welcomeModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
  try { localStorage.setItem(WELCOME_KEY, "1"); } catch (e) {}
  if (!isStandalone() && !isTwaContext() && isIos()) showInstallBanner();
}

/* ========================================================================
   PWA: instalación y actualización
   ======================================================================== */
function isStandalone() {
  try {
    if (window.matchMedia("(display-mode: standalone)").matches) return true;
    if (window.matchMedia("(display-mode: fullscreen)").matches) return true;
    if (window.navigator.standalone === true) return true;
  } catch (e) {}
  return false;
}

function isIos() {
  try {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent || "");
  } catch (e) {
    return false;
  }
}

function installDismissed() {
  try { return localStorage.getItem("pasoactivo_pwa_install_dismissed") === "1"; } catch (e) { return false; }
}

function showInstallBanner() {
  if (isStandalone() || isTwaContext() || installDismissed()) return;
  if (el.welcomeModal.classList.contains("open")) return;
  el.pwaInstallBanner.classList.add("is-visible");
}

function hideInstallBanner() {
  el.pwaInstallBanner.classList.remove("is-visible");
}

function openIosInstallModal() {
  var wasOpen = el.iosInstallModal.classList.contains("open");
  el.iosInstallModal.classList.add("open");
  if (!wasOpen) pushOverlayHistory();
}

/* ========================================================================
   ACTUALIZACIÓN FORZADA (Ajustes > Forzar actualización)
   Comprueba la red antes de tocar nada: borrar la caché sin conexión dejaría
   la app sin poder abrirse offline. localStorage (historial, ajustes, sesión
   en curso) no se toca; el cronómetro usa reloj absoluto y sobrevive a la recarga.
   ======================================================================== */
var FORCE_UPDATE_LABEL = "Forzar actualización";
var forceUpdateArmed = false;
var forceUpdateBusy = false;
var forceUpdateTimer = null;

function setForceUpdateLabel(text, revertMs) {
  el.forceUpdateLabel.textContent = text;
  clearTimeout(forceUpdateTimer);
  if (revertMs) {
    forceUpdateTimer = setTimeout(function () {
      forceUpdateArmed = false;
      el.btnForceUpdate.classList.remove("danger-arm");
      el.forceUpdateLabel.textContent = FORCE_UPDATE_LABEL;
    }, revertMs);
  }
}

function failForceUpdate(text) {
  forceUpdateBusy = false;
  forceUpdateArmed = false;
  el.btnForceUpdate.disabled = false;
  el.btnForceUpdate.classList.remove("danger-arm");
  setForceUpdateLabel(text, 4000);
}

function hardReload() {
  try { window.location.reload(); } catch (e) {}
}

function forceAppUpdate() {
  forceUpdateBusy = true;
  el.btnForceUpdate.disabled = true;
  el.btnForceUpdate.classList.remove("danger-arm");
  setForceUpdateLabel("Comprobando conexión…");
  saveState();

  var online = true;
  try { online = navigator.onLine !== false; } catch (e) {}
  if (!online || typeof window.fetch !== "function") {
    if (!online) { failForceUpdate("Sin conexión: no se cambió nada"); return; }
    hardReload();
    return;
  }

  // 1) El servidor responde: sin esto no se borra nada.
  fetch("./sw.js?check=" + Date.now(), { cache: "no-store" })
    .then(function (res) {
      if (!res || !res.ok) throw new Error("http");
    })
    .then(function () {
      setForceUpdateLabel("Descargando la última versión…");
      // 2) Refrescar la caché HTTP del navegador con las versiones del servidor.
      var urls = ["./", "./index.html", "./privacidad.html", "./app.css"].concat(APP_CODE_FILES, ["./sw.js", "./manifest.json"]);
      return Promise.all(urls.map(function (u) {
        return fetch(u, { cache: "reload" }).catch(function () { return null; });
      }));
    }, function (err) {
      failForceUpdate("Sin conexión con el servidor: no se cambió nada");
      throw err;
    })
    .then(function () {
      // 3) Desregistrar el Service Worker.
      try {
        if ("serviceWorker" in navigator && navigator.serviceWorker.getRegistrations) {
          return navigator.serviceWorker.getRegistrations().then(function (regs) {
            return Promise.all(regs.map(function (r) { return r.unregister(); }));
          }).catch(function () {});
        }
      } catch (e) {}
    })
    .then(function () {
      // 4) Borrar solo las cachés de esta app.
      try {
        if (window.caches && caches.keys) {
          return caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) {
              return k.indexOf("pasoactivo") === 0;
            }).map(function (k) { return caches.delete(k); }));
          }).catch(function () {});
        }
      } catch (e) {}
    })
    .then(function () {
      setForceUpdateLabel("Recargando…");
      hardReload();
    })
    .catch(function () {
      // Fallo en la comprobación de red: ya se avisó y no se tocó nada.
    });
}

function closeIosInstallModal() {
  var wasOpen = el.iosInstallModal.classList.contains("open");
  el.iosInstallModal.classList.remove("open");
  if (wasOpen) popOverlayHistory();
}

function showUpdateBanner() {
  el.pwaUpdateBanner.classList.add("is-visible");
}
