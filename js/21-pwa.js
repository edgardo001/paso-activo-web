/* ==========================================================================
   PasoActivo — 21-pwa.js
   Registro del Service Worker, banner de instalación y botón Forzar
   actualización (se ejecuta al cargar, después del arranque).
   Usa: 01-datos.js, 02-dom.js, 18-modales.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

el.btnForceUpdate.addEventListener("click", function () {
  if (forceUpdateBusy) return;
  if (!forceUpdateArmed) {
    forceUpdateArmed = true;
    el.btnForceUpdate.classList.add("danger-arm");
    setForceUpdateLabel("Toca otra vez para recargar", 3500);
    return;
  }
  clearTimeout(forceUpdateTimer);
  forceAppUpdate();
});

if (!isStandalone() && !isTwaContext()) {
  if (isIos()) {
    showInstallBanner();
    el.btnPwaInstall.addEventListener("click", openIosInstallModal);
  } else {
    window.addEventListener("beforeinstallprompt", function (e) {
      try { e.preventDefault(); } catch (err) {}
      deferredInstallPrompt = e;
      showInstallBanner();
    });
    el.btnPwaInstall.addEventListener("click", function () {
      if (!deferredInstallPrompt) {
        openIosInstallModal();
        return;
      }
      try {
        deferredInstallPrompt.prompt();
        var choice = deferredInstallPrompt.userChoice;
        if (choice && typeof choice.then === "function") {
          choice.then(function (result) {
            deferredInstallPrompt = null;
            if (result && result.outcome === "accepted") hideInstallBanner();
          }).catch(function () {});
        } else {
          deferredInstallPrompt = null;
        }
      } catch (e) {}
    });
  }

  window.addEventListener("appinstalled", function () {
    deferredInstallPrompt = null;
    hideInstallBanner();
  });
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", function () {
    try {
      navigator.serviceWorker.register("./sw.js").then(function (reg) {
        swRegistration = reg;
        try { reg.update(); } catch (e) {}
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBanner();
        }
        reg.addEventListener("updatefound", function () {
          var newSW = reg.installing;
          if (!newSW) return;
          newSW.addEventListener("statechange", function () {
            if (newSW.state === "installed" && navigator.serviceWorker.controller) {
              showUpdateBanner();
            }
          });
        });
      }).catch(function () {});
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!swUpdatePending) return;
        if (swRefreshing) return;
        swRefreshing = true;
        try { window.location.reload(); } catch (e) {}
      });
    } catch (err) {}
  });
}
