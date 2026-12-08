// Importación: lectura, saneo, duplicados y límite del historial.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/importar.js
var store={};var localStorage={getItem:function(k){return store[k]||null},setItem:function(k,v){store[k]=v}};
var HISTORY_KEY='h',HIST_EDIT_NOTES_MAX=500,state={weightKg:72},APP_VERSION='x';
function formatMinLabel(m){return String(m);}







var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
// sesión real del teléfono -> export -> import (ida y vuelta)
var phone={id:1764795000000,date:'3-12-2026, 19:30:00',startTime:'19:16',endTime:'19:30',preset:'Nivel 2',durationSec:827,distanceM:1889,waypointsCount:2,plannedDurationSec:960,completedFull:false,waterMlConsumidos:0,waterMlTotal:500,waterRellenos:0,weightKg:72,kcal:134,kcalVo2Min:372.2,kcalMethod:'gps',notas:'sin dolor',editadoEn:'2026-12-03T23:00:00Z',distanciaOriginalM:1800,
 plan:{nivel:'Nivel 2',duracion_planificada_s:960},analisis:{esfuerzo_vo2_ml_kg:372.2,metodo_kcal:'gps',fases:[{tipo:'trote'}]},
 waypoints:[{idx:1,event:'INICIO',phase:'TROTE SUAVE',round:1,elapsedSec:0,timestamp:'2026-12-03T22:16:00Z',lat:-33.4,lng:-70.6,accuracyM:4,splitDistM:0,cumDistM:0,coordsDiferidasS:2},
            {idx:2,event:'FIN_SESION',phase:'FIN',round:4,elapsedSec:827,timestamp:'x',lat:'javascript:alert(1)',lng:-70.61,accuracyM:3,splitDistM:1889,cumDistM:1889}]};
var exportText='PasoActivo resumen...\n\n'+JSON.stringify(buildAiExport([phone,{id:'en_curso',en_curso:true}]),null,2);
var items=parseImportText(exportText); ok(items && items.length===2,'lee el .txt con texto antes del JSON');
var r=mergeImportedSessions(items); ok(r.added===1 && r.invalid===1,'importa 1, descarta la sesión en curso');
var h=getHistory()[0];
['id','preset','durationSec','distanceM','completedFull','waterMlConsumidos','waterMlTotal','weightKg','kcal','kcalVo2Min','kcalMethod','notas','editadoEn','distanciaOriginalM','plannedDurationSec'].forEach(function(k){ if(JSON.stringify(h[k])!==JSON.stringify(phone[k])) console.log('FAIL campo',k,h[k],phone[k]); });
ok(h.waypoints.length===2 && h.waypoints[0].coordsDiferidasS===2 && h.waypoints[1].lat===null,'hitos saneados (lat no numérica -> null)');
ok(typeof h.importadoEn==='string','marca importadoEn');
r=mergeImportedSessions(items); ok(r.added===0 && r.dup===1,'reimportar: duplicado, no se agrega');
ok(parseImportText('no es json')===null && parseImportText('{"foo":1}')===null,'formato no reconocido');
ok(parseImportText(JSON.stringify([phone])).length===1 && importedSessionToEntry(phone).distanceM===1889,'arreglo de entradas en bruto');
// límite
store={}; var many=[];for(var i=1;i<=65;i++)many.push({id:i*1000,date:'d',preset:'p',durationSec:1,distanceM:1});
r=mergeImportedSessions(many); ok(r.added===60 && r.skipped===5 && getHistory().length===60 && getHistory()[0].id===65000,'historial vacío + 65: entran 60, quedan fuera 5');
store={}; var locals=[];for(var i=1;i<=60;i++)locals.push({id:(i+100)*1000,date:'d',preset:'local',durationSec:1,distanceM:1}); saveHistoryList(locals.slice().reverse());
var older=[],newer=[];for(var i=1;i<=10;i++){older.push({id:i*10,date:'d',preset:'p',durationSec:1,distanceM:1});newer.push({id:(i+900)*1000,date:'d',preset:'p',durationSec:1,distanceM:1});}
r=mergeImportedSessions(older); ok(r.added===0 && r.skipped===10 && getHistory().every(function(h){return h.preset==='local'}),'60 locales + 10 antiguas: no entra ninguna, mensaje honesto');
r=mergeImportedSessions(newer); ok(r.added===0 && r.skipped===10 && getHistory().length===60 && getHistory().every(function(h){return h.preset==='local'}),'60 locales + 10 nuevas: tus sesiones no se tocan');
store={}; var bad={id:5,date:'d',analisis:{tiempo_activo_s:'x',fases:[null,{tipo:'trote',segundos:'60',distancia_m:100}]},plan:{nivel:'N',enorme:'x'}};
var e=importedSessionToEntry(bad); ok(e.analisis.fases.length===1 && e.analisis.fases[0].segundos===0 && e.analisis.tiempo_activo_s===0 && e.plan.enorme===undefined,'analisis y plan saneados');
var bigw=[];for(var i=0;i<2001;i++)bigw.push({idx:i});ok(importedSessionToEntry({id:6,waypoints:bigw})===null,'más de 2000 hitos: rechazada');
