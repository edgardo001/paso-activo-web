// Campos de progresión en la exportación y la importación.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/progresion-export-import.js
var store={};var localStorage={getItem:function(k){return store[k]||null},setItem:function(k,v){store[k]=v}};
var HISTORY_KEY='h',HIST_EDIT_NOTES_MAX=500,state={weightKg:72},APP_VERSION='x';
function formatMinLabel(m){return String(m);}







var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
var h={id:1765190000000,date:'d',preset:'Intermedio 3',durationSec:2600,distanceM:4000,sensacion:'justo',cerradaAlReabrir:true,
  plan:{nivel:'Intermedio 3',nivel_clave:'int3',trote_planificado_s:1200,duracion_planificada_s:2400},
  analisis:{tiempo_activo_s:2400,fases:[{tipo:'trote',segundos:1200}]},waypoints:[]};
var ex=buildAiExport([h]); var s=ex.sesiones[0];
ok(s.sensacion==='justo' && s.cerrada_al_reabrir===true && s.plan.nivel_clave==='int3','exporta sensación, cierre tardío y clave');
var e=importedSessionToEntry(JSON.parse(JSON.stringify(s)));
ok(e.sensacion==='justo' && e.cerradaAlReabrir===true && e.plan.nivel_clave==='int3' && e.plan.trote_planificado_s===1200,'ida y vuelta conserva los campos nuevos');
var bad=JSON.parse(JSON.stringify(s)); bad.sensacion='genial'; bad.plan.nivel_clave='custom'; bad.plan.trote_planificado_s=-5;
var eb=importedSessionToEntry(bad); ok(!eb.sensacion && !eb.plan.nivel_clave && !eb.plan.trote_planificado_s,'valores inválidos se descartan');
var txt='Resumen...\n'+JSON.stringify({sesiones:[s],progreso:{registro:{niveles:{int3:{'2026-12-01':123}}}}});
var d=parseImportData(txt); ok(d && d.items.length===1 && d.registro && d.registro.niveles.int3,'parseImportData trae el registro');
ok(Array.isArray(parseImportText(txt)),'parseImportText sigue devolviendo la lista');
ok(ex.progreso && ex.progreso.etapa_actual==='Principiante' && ex.progreso.niveles.length===12,'progreso en la exportación: '+ex.progreso.etapa_actual);
