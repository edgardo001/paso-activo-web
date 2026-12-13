// Resultado de la sesión: el contexto se captura antes de sincronizar (no dice "ya entrenaste hoy" en falso).
// Uso: node tests/ejecutar.js tests/unit/progresion-resultado.js
var store={};var localStorage={getItem:function(k){return store[k]===undefined?null:store[k]},setItem:function(k,v){store[k]=String(v)}};
var HISTORY_KEY='pasoactivo_v2_history';
function formatMinLabel(m){return String(m);}
var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
function D(y,mo,d,h){return new Date(y,mo-1,d,h||10,0,0).getTime();}
function S(key,endTs){var p=PRESETS[key];var r=Math.round(p.runMin*60)*(p.continuous?1:p.rounds);return {id:endTs,preset:p.name,plan:{nivel_clave:key,trote_planificado_s:r},analisis:{fases:[{tipo:'trote',segundos:r}]}};}
function setHist(l){store[HISTORY_KEY]=JSON.stringify(l);}
stateLoaded=true;
// Bronce ya ganado en Nivel 3 (días 1,2,3,5); sesión nueva el día 7: día nuevo.
setHist([S('lvl3',D(2026,12,1)),S('lvl3',D(2026,12,2)),S('lvl3',D(2026,12,3)),S('lvl3',D(2026,12,5))]);
syncProgressFromHistory();
var h=getHistory(); h.unshift(S('lvl3',D(2026,12,7))); setHist(h);
onSessionSaved(D(2026,12,7));
ok(state.feelingHadDayBefore===false,'primera sesión del día: hadDayBefore false');
ok(finishCtx && finishCtx.hadDayBefore===false,'finishCtx.hadDayBefore false');
clearPendingFeeling();
ok(state.feelingHadDayBefore===null && state.feelingPendingId===null,'clearPendingFeeling limpia');
// Segunda sesión el mismo día: sí lo dice.
h=getHistory(); h.unshift(S('lvl3',D(2026,12,7,18))); setHist(h);
onSessionSaved(D(2026,12,7,18));
ok(state.feelingHadDayBefore===true,'segunda sesión del mismo día: hadDayBefore true');
