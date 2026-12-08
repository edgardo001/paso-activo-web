/* ==========================================================================
   PasoActivo — 07-gps.js
   GPS: seguimiento, filtro de precisión, Haversine e hitos (waypoints).
   Usa: 01-datos.js, 02-dom.js. Dentro de funciones también llama a
   08-almacen.js (posteriores: nunca al cargar).
   Reglas: script clásico ES5 que comparte el ámbito global con los demás
   archivos de js/ (AGENTS.md §4, regla de carga): lo que se ejecuta al cargar
   solo puede usar nombres de este archivo o de uno anterior.
   ========================================================================== */
"use strict";

/* ========================================================================
   GPS GEOLOCATION & HAVERSINE TELEMETRY
   ======================================================================== */
function haversineMeters(lat1, lon1, lat2, lon2) {
  var R = 6371000;
  var toRad = function (deg) { return (deg * Math.PI) / 180; };
  var dLat = toRad(lat2 - lat1);
  var dLon = toRad(lon2 - lon1);
  var a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function updateGpsUi() {
  el.btnGpsModal.classList.remove("gps-ok", "gps-err");
  if (state.gpsStatus === "ok") {
    el.btnGpsModal.classList.add("gps-ok");
    el.gpsStatusText.textContent = state.gpsAccuracy ? Math.round(state.gpsAccuracy) + "m" : "GPS OK";
    el.modalGpsState.textContent = "Señal GPS activa (±" + Math.round(state.gpsAccuracy || 0) + " m)";
  } else if (state.gpsStatus === "err") {
    el.btnGpsModal.classList.add("gps-err");
    el.gpsStatusText.textContent = "Sin GPS";
    el.modalGpsState.textContent = "GPS no disponible o permiso denegado";
  } else {
    el.gpsStatusText.textContent = "GPS";
    el.modalGpsState.textContent = "GPS en espera";
  }

  if (state.lastCoords) {
    el.modalGpsCoords.textContent =
      state.lastCoords.lat.toFixed(5) + ", " + state.lastCoords.lng.toFixed(5);
  }
}

function computeWaypointDistanceM(waypoints) {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return 0;
  var total = 0;
  var prev = null;
  for (var i = 0; i < waypoints.length; i++) {
    var w = waypoints[i];
    // PAUSA -> REANUDAR es lo recorrido en pausa: no es distancia de la sesión.
    // Se corta la cadena en REANUDAR aunque no tenga coordenadas.
    if (w && w.event === "REANUDAR") {
      prev = typeof w.lat === "number" && typeof w.lng === "number" ? w : null;
      continue;
    }
    if (w && typeof w.lat === "number" && typeof w.lng === "number") {
      if (prev) {
        var segDist = haversineMeters(prev.lat, prev.lng, w.lat, w.lng);
        if (segDist >= 2) total += segDist;
      }
      prev = w;
    }
  }
  return total;
}

// INICIO y REANUDAR se registran justo después de vaciar lastCoords, así que
// casi siempre quedan sin coordenadas. El primer fix válido que llega poco
// después completa ese hito (solo si sigue siendo el último registrado).
var ANCHOR_BACKFILL_MAX_MS = 30000;
var ANCHOR_BACKFILL_EARLY_MS = 5000;
function backfillAnchorWaypoint(lat, lng, accuracy, fixTs) {
  var n = state.waypoints.length;
  if (n === 0) return;
  var wp = state.waypoints[n - 1];
  if (!wp || (wp.event !== "INICIO" && wp.event !== "REANUDAR")) return;
  if (typeof wp.lat === "number" && typeof wp.lng === "number") return;
  var wpTs = Date.parse(wp.timestamp);
  if (isNaN(wpTs)) return;
  var lag = fixTs - wpTs;
  if (lag < -ANCHOR_BACKFILL_EARLY_MS || lag > ANCHOR_BACKFILL_MAX_MS) return;
  wp.lat = lat;
  wp.lng = lng;
  wp.accuracyM = Math.round(accuracy);
  wp.coordsDiferidasS = Math.max(0, Math.round(lag / 1000));
}

function handleGeoPosition(pos) {
  try {
    var c = pos.coords;
    var fixTs = pos.timestamp || Date.now();
    state.gpsStatus = "ok";
    state.gpsAccuracy = c.accuracy;

    if (c.accuracy <= 55) {
      if (state.status === "running" && state.lastCoords) {
        var d = haversineMeters(state.lastCoords.lat, state.lastCoords.lng, c.latitude, c.longitude);
        var dtSec = state.lastCoords.ts ? Math.max(1, (fixTs - state.lastCoords.ts) / 1000) : 10;
        var maxJump = Math.min(5000, 45 + dtSec * 12);
        if (d >= 2 && d <= maxJump) {
          state.distanceMeters += d;
          state.lastCoords = { lat: c.latitude, lng: c.longitude, ts: fixTs };
          gpsOutlierStreak = 0;
        } else if (d > maxJump) {
          gpsOutlierStreak += 1;
          if (gpsOutlierStreak >= 2 && c.accuracy <= 30) {
            state.lastCoords = { lat: c.latitude, lng: c.longitude, ts: fixTs };
            gpsOutlierStreak = 0;
          }
        }
      } else {
        state.lastCoords = { lat: c.latitude, lng: c.longitude, ts: fixTs };
        gpsOutlierStreak = 0;
        if (state.status === "running") backfillAnchorWaypoint(c.latitude, c.longitude, c.accuracy, fixTs);
      }
    }
    updateGpsUi();
    saveState();
  } catch (e) {}
}

function handleGeoError() {
  state.gpsStatus = "err";
  updateGpsUi();
}

function startGeoWatch() {
  try {
    if (!("geolocation" in navigator)) {
      handleGeoError();
      return;
    }
    if (geoWatchId !== null) return;
    geoWatchId = navigator.geolocation.watchPosition(handleGeoPosition, handleGeoError, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 10000
    });
  } catch (e) {
    handleGeoError();
  }
}

function stopGeoWatch() {
  try {
    if (geoWatchId !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(geoWatchId);
    }
  } catch (e) {}
  geoWatchId = null;
}

function pingSingleGps() {
  try {
    if (!("geolocation" in navigator)) {
      handleGeoError();
      return;
    }
    el.gpsStatusText.textContent = "...";
    navigator.geolocation.getCurrentPosition(handleGeoPosition, handleGeoError, {
      enableHighAccuracy: true,
      timeout: 8000
    });
    startGeoWatch();
  } catch (e) {
    handleGeoError();
  }
}

function recordWaypoint(eventType, seg, elapsedSec, extra) {
  var prevDist = state.waypoints.length > 0 ? state.waypoints[state.waypoints.length - 1].cumDistM : 0;
  var splitDist = Math.max(0, state.distanceMeters - prevDist);
  state.waypoints.push({
    idx: state.waypoints.length + 1,
    event: eventType,
    phase: seg ? seg.label : "FIN",
    round: seg ? seg.round : state.rounds,
    elapsedSec: elapsedSec,
    timestamp: new Date().toISOString(),
    lat: state.lastCoords ? state.lastCoords.lat : null,
    lng: state.lastCoords ? state.lastCoords.lng : null,
    accuracyM: state.gpsAccuracy ? Math.round(state.gpsAccuracy) : null,
    splitDistM: Math.round(splitDist),
    cumDistM: Math.round(state.distanceMeters)
  });
  if (extra) {
    var wpNew = state.waypoints[state.waypoints.length - 1];
    for (var ek in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, ek)) wpNew[ek] = extra[ek];
    }
  }
  // Persistir de inmediato: sin esto, recargar la página a mitad de sesión
  // (p. ej. con GPS denegado) descartaría los hitos ya registrados.
  saveState();
}
