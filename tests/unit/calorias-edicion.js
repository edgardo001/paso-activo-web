// Edición de distancia y kcal, CSV, resúmenes previos, exportación para IA y prompt.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/calorias-edicion.js
var state={weightKg:70,status:'idle'},APP_VERSION='x',el={editFeelRow:{addEventListener:function(){},querySelectorAll:function(){return [];}}};
function formatTime(s){return String(s);}
function formatMinLabel(m){return String(m);}







function mk(dist,gps,w){return {id:1,distanceM:dist,weightKg:w,kcal:null,kcalVo2Min:null,analisis:{tiempo_activo_s:827,distancia_m:dist,esfuerzo_vo2_ml_kg:0,kcal_estimadas:null,fases:[
 {tipo:'trote',segundos:467,distancia_m:Math.round(dist*0.63),segundos_con_gps_valido:gps?467:0,esfuerzo_vo2_ml_kg:gps?0.2*dist*0.63+3.5*467/60:7*3.5*467/60,kcal:0},
 {tipo:'caminata',segundos:360,distancia_m:Math.round(dist*0.37),segundos_con_gps_valido:gps?360:0,esfuerzo_vo2_ml_kg:gps?0.1*dist*0.37+3.5*6:4.3*3.5*6,kcal:0}]}};}
function fin(h){var a=h.analisis,t=0;a.fases.forEach(function(f){f.esfuerzo_vo2_ml_kg=round1(f.esfuerzo_vo2_ml_kg);f.kcal=kcalFromVo2Min(f.esfuerzo_vo2_ml_kg,h.weightKg);t+=f.esfuerzo_vo2_ml_kg});a.esfuerzo_vo2_ml_kg=round1(t);a.kcal_estimadas=kcalFromVo2Min(a.esfuerzo_vo2_ml_kg,h.weightKg===undefined?70:h.weightKg);h.kcalVo2Min=a.esfuerzo_vo2_ml_kg;h.kcal=a.kcal_estimadas;return h;}
var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
var h=fin(mk(1889,true,70)), k0=h.kcal; ok(applyDistanceEdit(h,1889)===false && h.kcal===k0,'misma distancia: sin cambios ('+k0+' kcal)');
h=fin(mk(1000,true,70)); k0=h.kcal; applyDistanceEdit(h,1889); var ref=fin(mk(1889,true,70)).kcal;
ok(Math.abs(h.kcal-ref)<=1,'1000->1889 m con GPS: '+k0+' -> '+h.kcal+' kcal (directo: '+ref+')'); ok(h.distanciaOriginalM===1000 && h.analisis.ritmo_medio_min_km!==null,'original guardada, ritmo '+h.analisis.ritmo_medio_min_km+', '+h.analisis.velocidad_media_kmh+' km/h');
applyDistanceEdit(h,1000); ok(h.distanciaOriginalM===undefined && Math.abs(h.kcal-k0)<=1,'volver a la original limpia la marca ('+h.kcal+')');
h=fin(mk(1000,false,70)); k0=h.kcal; applyDistanceEdit(h,2000); ok(h.kcal===k0,'sin GPS válido: kcal MET intactas ('+k0+')');
h=fin(mk(0,false,70)); h.analisis.fases.forEach(function(f){f.distancia_m=0}); k0=h.kcal; applyDistanceEdit(h,1500); ok(h.kcal===k0 && h.analisis.fases[0].distancia_m===0 && h.analisis.distancia_m===1500,'distancia 0: no inventa reparto, total 1500');
h=fin(mk(1000,true,undefined)); delete h.weightKg; k0=h.kcal; applyDistanceEdit(h,1889); ok(typeof h.kcal==='number' && h.kcal>k0,'sin peso guardado: escala kcal '+k0+' -> '+h.kcal);
h={id:2,distanceM:500}; ok(applyDistanceEdit(h,800) && h.distanceM===800,'sin analisis: solo distanceM');
ok(parseKmInput('1,89')===1890 && parseKmInput('2')===2000 && parseKmInput('')==='vacío' && parseKmInput('1,2,3')===null && parseKmInput('101')===null,'parseKmInput');
ok(csvTextCell('=SUMA("a")\nb')==='"\'=SUMA(""a"") b"','csvTextCell neutraliza fórmula, comillas y salto: '+csvTextCell('=SUMA("a")\nb'));
var hist=[{id:3,date:'c',analisis:{fases:[{tipo:'trote',ritmo_min_km:'6:32'}]}},{id:2,date:'b',notas:'ok'},{id:1,date:'a'}];
ok(previousSummaries(hist,0).length===2 && previousSummaries(hist,1).length===1 && previousSummaries(hist,1)[0].fecha==='a' && previousSummaries(hist,2).length===0 && previousSummaries([],0).length===0,'previousSummaries: primera, medio, última, vacío');
var ex=buildAiExport([hist[1]],previousSummaries(hist,1)); ok(ex.sesiones[0].notas==='ok' && ex.sesiones_anteriores_resumen.length===1 && ex.version_esquema===3 && ex.progreso && Array.isArray(ex.progreso.niveles),'export con notas y resumen previo');
ok(buildAiExport([hist[2]],[]).sesiones_anteriores_resumen===undefined,'sin anteriores: no agrega el campo');
var p=buildCoachPrompt(1); ok(/lector de voz/.test(p) && /Cuatro\. Puntos de mejora/.test(p) && !/\d:\d\d/.test(p.replace('6:33 o 13:47','')),'prompt TTS con 4 secciones');
