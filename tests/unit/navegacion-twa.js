// Pruebas de navegación con botón Atrás (popstate) y detección de contexto TWA.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/navegacion-twa.js
var ok = function (c, m) { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); };

var pushCalls = 0;
var backCalls = 0;
var replaceCalls = 0;
window.history = {
  pushState: function () { pushCalls += 1; },
  back: function () { backCalls += 1; },
  replaceState: function () { replaceCalls += 1; }
};

overlayHistoryDepth = 0;
closingFromPopstate = false;
ignoringPopstateCount = 0;
replacingOverlay = false;

pushOverlayHistory();
ok(pushCalls === 1 && overlayHistoryDepth === 1, 'pushOverlayHistory suma profundidad tras pushState');

popOverlayHistory();
ok(backCalls === 1 && overlayHistoryDepth === 0 && ignoringPopstateCount === 1, 'popOverlayHistory retrocede e ignora el popstate propio');

// Si history.pushState falla, overlayHistoryDepth no debe aumentar.
window.history.pushState = function () { throw new Error('blocked'); };
pushOverlayHistory();
ok(overlayHistoryDepth === 0, 'pushOverlayHistory no incrementa profundidad si pushState lanza error');

// replaceOverlayHistory no llama a history.back() cuando ya hay entrada abierta.
window.history.pushState = function () { pushCalls += 1; };
overlayHistoryDepth = 1;
backCalls = 0;
var replacedOrder = [];
replaceOverlayHistory(
  function () { popOverlayHistory(); replacedOrder.push('close'); },
  function () { pushOverlayHistory(); replacedOrder.push('open'); }
);
ok(backCalls === 0 && replaceCalls === 1 && overlayHistoryDepth === 1 && replacedOrder.join(',') === 'close,open',
  'replaceOverlayHistory reemplaza sin history.back ni desincronizar profundidad');

// isTwaContext: referrer android-app:// y persistencia en sessionStorage.
var sStore = {};
window.sessionStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(sStore, k) ? sStore[k] : null; },
  setItem: function (k, v) { sStore[k] = String(v); }
};
document.referrer = 'https://google.com/';
ok(isTwaContext() === false, 'isTwaContext es false en navegador normal');
document.referrer = 'android-app://cl.edgardovasquez.pasoactivo';
ok(isTwaContext() === true && sStore.pasoactivo_twa === '1', 'isTwaContext detecta android-app:// y guarda marca en sessionStorage');
document.referrer = '';
ok(isTwaContext() === true, 'isTwaContext mantiene true tras recarga aunque document.referrer quede vacío');
