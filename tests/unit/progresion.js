// Progresión: sesiones válidas, días, insignias, rotación y cambio de hora.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/progresion.js
var store={};var localStorage={getItem:function(k){return store[k]===undefined?null:store[k]},setItem:function(k,v){store[k]=String(v)}};
var HISTORY_KEY='pasoactivo_v2_history';
function formatMinLabel(m){return String(m);}




var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
function D(y,mo,d,h){return new Date(y,mo-1,d,h||10,0,0).getTime();}
function S(key,endTs,runSec,extra){var p=PRESETS[key];var e={id:endTs,preset:p.name,plan:{nivel_clave:key,trote_planificado_s:Math.round(p.runMin*60)*(p.continuous?1:p.rounds)},analisis:{fases:[{tipo:'trote',segundos:runSec===undefined?Math.round(p.runMin*60)*(p.continuous?1:p.rounds):runSec}]}};for(var k in extra)e[k]=extra[k];return e;}
function setHist(l){store[HISTORY_KEY]=JSON.stringify(l);}
function prog(now){return computeProgress(syncProgressFromHistory(),now);}

// 1. 3 sesiones en 3 días seguidos: sin bronce, faltan días; una sesión más el día 5 -> bronce
store={}; setHist([S('lvl1',D(2026,12,1)),S('lvl1',D(2026,12,2)),S('lvl1',D(2026,12,3))]);
var pr=prog(D(2026,12,3,20)); ok(!pr.levels.lvl1.insignia && pr.levels.lvl1.faltanDias===2,'3 días seguidos: sin bronce, faltan 2 días ('+levelStatusText(pr.levels.lvl1)+')');
setHist([S('lvl1',D(2026,12,5)),S('lvl1',D(2026,12,1)),S('lvl1',D(2026,12,2)),S('lvl1',D(2026,12,3))]);
pr=prog(D(2026,12,5,20)); ok(pr.levels.lvl1.insignia==='bronce','día 5: bronce (no queda bloqueado)');
ok(pr.sugerido==='lvl2','sugerido: Nivel 2');
// 2. dos sesiones el mismo día cuentan 1
store={}; setHist([S('lvl2',D(2026,12,1,9)),S('lvl2',D(2026,12,1,18))]); pr=prog(D(2026,12,1,20)); ok(pr.levels.lvl2.dias===1,'mismo día cuenta una vez');
// 3. 89% trote no cuenta; 90% sí; muy duro no; cerrada al reabrir no; A medida no
store={}; var plan=PRESETS.lvl3.runMin*60*4;
setHist([S('lvl3',D(2026,12,1),Math.floor(plan*0.89)),S('lvl3',D(2026,12,2),Math.ceil(plan*0.9)),S('lvl3',D(2026,12,3),plan,{sensacion:'muy_duro'}),S('lvl3',D(2026,12,4),plan,{cerradaAlReabrir:true}),{id:D(2026,12,5),preset:'A medida',plan:{nivel:'A medida'},analisis:{fases:[{tipo:'trote',segundos:999}]}}]);
pr=prog(D(2026,12,5,20)); ok(pr.levels.lvl3.dias===1,'solo cuenta la del 90 % (89 %, muy duro, cerrada al reabrir y A medida no)');
ok(sessionValidity({id:1,preset:'Nivel 1'}).reason==='sin_analisis','sin análisis: no válida (no se inventa)');
// 4. entrada antigua sin nivel_clave: se mapea por nombre y trote desde PRESETS
store={}; setHist([{id:D(2026,12,1),preset:'Nivel 4',analisis:{fases:[{tipo:'trote',segundos:960}]}}]); pr=prog(D(2026,12,1,20)); ok(pr.levels.lvl4.dias===1,'entrada antigua por nombre');
// 5. plata/oro exigen bronce; Intermedio 8 días seguidos -> sin plata
store={}; var l=[]; for(var i=1;i<=8;i++) l.push(S('int1',D(2026,12,i))); setHist(l); pr=prog(D(2026,12,8,20));
ok(pr.levels.int1.insignia===null,'Intermedio: 8 días seguidos (< 10 días) sin bronce ni plata');
l.push(S('int1',D(2026,12,10))); setHist(l); pr=prog(D(2026,12,10,20)); ok(pr.levels.int1.insignia==='plata','con 9 días en un lapso de 10: plata');
for(var j=11;j<=13;j++) l.push(S('int1',D(2026,12,j))); setHist(l); pr=prog(D(2026,12,13,20)); ok(pr.levels.int1.insignia==='oro','12 días: oro');
// 6. superado por nivel superior y etapa
ok(pr.levels.lvl1.superadoPorSuperior && pr.levels.lvl6.superadoPorSuperior && !pr.levels.int2.superadoPorSuperior,'niveles anteriores superados por Intermedio 1');
ok(pr.sugerido==='int2' && pr.etapaActual==='intermedio' && pr.stages[0].superados===6,'sugerido Intermedio 2, etapa intermedio, Principiante 6/6');
// 7. rotación: el registro conserva días de sesiones que ya no están
setHist([]); pr=prog(D(2026,12,13,20)); ok(pr.levels.int1.insignia==='oro','historial vacío (rotado): el oro se conserva');
// 8. eliminación: quita el día
store={}; setHist([S('lvl5',D(2026,12,1))]); prog(D(2026,12,1,20)); removeSessionFromProgress(D(2026,12,1)); setHist([]); pr=prog(D(2026,12,1,20)); ok(pr.levels.lvl5.dias===0,'sesión eliminada: su día sale del registro');
// 9. cambio de sensación a muy duro: el día se recalcula
store={}; var e1=S('lvl2',D(2026,12,1)); setHist([e1]); prog(D(2026,12,1,20)); e1.sensacion='muy_duro'; setHist([e1]); pr=prog(D(2026,12,1,20)); ok(pr.levels.lvl2.dias===0,'editar a muy duro quita el día');
// 10. cambio de hora en Chile (sept 2026: 6 sept 00:00 -> 01:00). 3 sesiones 4-8 sept: lapso 5 días
store={}; setHist([S('lvl1',D(2026,9,4,23)),S('lvl1',D(2026,9,6,0)),S('lvl1',D(2026,9,8,0))]); pr=prog(D(2026,9,8,20)); ok(pr.levels.lvl1.insignia==='bronce','cambio de hora: 4 al 8 de septiembre = 5 días');
// 11. registro saneado e importación
var bad={niveles:{lvl1:{'2026-02-31':1,'2026-12-01':'abc','2026-12-02':5},custom:{'2026-12-01':1},hack:{}}};
var c=sanitizeProgressRegistry(bad); ok(JSON.stringify(c.niveles)==='{"lvl1":{"2026-12-02":5}}','registro saneado: '+JSON.stringify(c.niveles));
var base=emptyProgress(); base.niveles.lvl1={'2026-12-02':9}; var add=mergeProgressRegistry(base,{niveles:{lvl1:{'2026-12-02':5,'2026-12-03':6}}}); ok(add===1 && base.niveles.lvl1['2026-12-02']===9,'unión: solo agrega días que faltan');
// 12. continuo: trote planificado
ok(plannedRunSecOf({}, 'int4')===1500,'continuo Intermedio 4: 25 min');
