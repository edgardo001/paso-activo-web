// Pasos y cadencia en la exportación y la importación.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/exportar-pasos.js
var store={};var localStorage={getItem:function(k){return store[k]||null},setItem:function(k,v){store[k]=v}};
var HISTORY_KEY='h',HIST_EDIT_NOTES_MAX=500,state={weightKg:72},APP_VERSION='x';
function formatMinLabel(m){return String(m);}



var h={id:1764795000000,date:'d',preset:'Nivel 2',durationSec:827,distanceM:1889,steps:2000,stepsByType:{run:1300,walk:700},analisis:{tiempo_activo_s:827,fases:[{tipo:'trote',segundos:467},{tipo:'caminata',segundos:360}]}};
var ex=buildAiExport([h]); var ps=ex.sesiones[0].pasos;
console.log(JSON.stringify(ps));
console.log((ps.total===2000 && ps.cadencia_media_ppm===145 && ps.por_fase.trote.cadencia_ppm===167?'OK  ':'FAIL')+' exportación de pasos y cadencia');
var e=importedSessionToEntry(JSON.parse(JSON.stringify(ex.sesiones[0])));
console.log((e.steps===2000 && e.stepsByType.run===1300 && e.stepsByType.walk===700?'OK  ':'FAIL')+' ida y vuelta de pasos');
console.log((buildAiExport([{id:2,date:'d'}]).sesiones[0].pasos===null?'OK  ':'FAIL')+' sesión sin pasos: null');
