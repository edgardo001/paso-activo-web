/* ==========================================================================
   PasoActivo — 11-analytics.js
   Google Analytics 4, solo con consentimiento (AGENTS.md §4, regla 7).
   Usa: 01-datos.js.
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   ESTADÍSTICAS DE USO (Google Analytics 4) — SOLO CON CONSENTIMIENTO
   Desactivado por defecto (state.analyticsConsent). El script de Google se
   inyecta solo si la persona lo activa en Ajustes y hay conexión; sin red
   no hace nada y la app sigue 100 % offline. Nunca se envían GPS, peso ni
   datos personales: solo vistas y eventos anónimos de uso.
   ======================================================================== */
var GA_MEASUREMENT_ID = "G-HQ7V2L86TR";
var gaLoaded = false;
var gaPendingOnline = false;

function gaDisableFlagKey() { return "ga-disable-" + GA_MEASUREMENT_ID; }

function loadAnalytics() {
  if (state.analyticsConsent !== true || gaLoaded) return;
  try {
    if (location.protocol !== "https:" && location.protocol !== "http:") return;
    if (navigator.onLine === false) {
      if (!gaPendingOnline) {
        gaPendingOnline = true;
        window.addEventListener("online", function onOnline() {
          window.removeEventListener("online", onOnline);
          gaPendingOnline = false;
          loadAnalytics();
        });
      }
      return;
    }
    window[gaDisableFlagKey()] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      app_version: APP_VERSION
    });
    var sc = document.createElement("script");
    sc.async = true;
    sc.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_MEASUREMENT_ID);
    sc.addEventListener("error", function () { gaLoaded = false; });
    document.head.appendChild(sc);
    gaLoaded = true;
  } catch (e) {}
}

function disableAnalytics() {
  try { window[gaDisableFlagKey()] = true; } catch (e) {}
  // Borrar las cookies _ga* del dominio actual (y del dominio padre si aplica).
  try {
    var host = location.hostname;
    var domains = ["", host, "." + host];
    var parts = host.split(".");
    if (parts.length > 2) domains.push("." + parts.slice(-2).join("."));
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (name.indexOf("_ga") !== 0) return;
      domains.forEach(function (d) {
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
      });
    });
  } catch (e) {}
}

// Evento anónimo; no hace nada si no hay consentimiento o GA no cargó.
function trackEvent(name, params) {
  if (state.analyticsConsent !== true || !gaLoaded) return;
  try {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  } catch (e) {}
}
