// Protección del arranque: saveState() no escribe hasta que loadState() corrió
// (stateLoaded), para no pisar la sesión guardada con el estado por defecto.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/arranque.js
var ok = function (c, m) { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); };

store = {};
var guardado = JSON.stringify({ weightKg: 77, preset: 'lvl3', status: 'idle' });
store[STORAGE_KEY] = guardado;

ok(stateLoaded === false, 'al cargar los scripts, stateLoaded es false');
state.weightKg = null;
saveState();
ok(store[STORAGE_KEY] === guardado, 'antes de loadState, saveState no pisa el estado guardado');

loadState();
ok(stateLoaded === true, 'loadState activa stateLoaded');
ok(state.weightKg === 77 && state.preset === 'lvl3', 'loadState recupera el peso y el nivel guardados');

state.weightKg = 80;
saveState();
ok(JSON.parse(store[STORAGE_KEY]).weightKg === 80, 'después de loadState, saveState sí guarda');

// Sin estado guardado (primera vez): loadState igual habilita el guardado.
store = {};
stateLoaded = false;
loadState();
saveState();
ok(stateLoaded === true && store[STORAGE_KEY] !== undefined, 'primera vez (sin estado guardado): se puede guardar');
