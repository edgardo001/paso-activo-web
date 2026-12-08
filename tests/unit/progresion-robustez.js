// Registro de progreso robusto, trote no observado y porcentaje truncado.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/progresion-robustez.js
var store={};var localStorage={getItem:function(k){return store[k]===undefined?null:store[k]},setItem:function(k,v){store[k]=String(v)}};
var HISTORY_KEY='pasoactivo_v2_history';
function formatMinLabel(m){return String(m);}




var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
// pct con floor: 89,6 % muestra 89
var p=PRESETS.lvl1, plan=Math.round(p.runMin*60)*p.rounds;
var v=sessionValidity({id:1,preset:p.name,plan:{nivel_clave:'lvl1',trote_planificado_s:plan},analisis:{fases:[{tipo:'trote',segundos:plan*0.896}]}});
ok(!v.ok && v.pct===89,'89,6 % no cuenta y se muestra 89 % ('+v.pct+')');
ok(!isFeel('toString') && isFeel('justo') && !isFeel(null),'isFeel rechaza claves heredadas');
// clave futura se conserva, custom no
store={}; store[PROGRESS_KEY]=JSON.stringify({version:1,niveles:{adv1:{'2026-12-01':7},custom:{'2026-12-01':1}}});
var r=syncProgressFromHistory(); ok(r.niveles.adv1 && !r.niveles.custom,'clave de nivel futura se conserva tras sincronizar');
// versión futura: no se sobrescribe
store={}; var fut=JSON.stringify({version:2,niveles:{lvl1:{'2026-12-01':7}}}); store[PROGRESS_KEY]=fut;
store[HISTORY_KEY]='[]'; syncProgressFromHistory(); ok(store[PROGRESS_KEY]===fut,'registro de versión futura no se sobrescribe');
progressReadOnly=false;
// dañado: copia de respaldo
store={}; store[PROGRESS_KEY]='{roto'; loadProgress(); ok(store[PROGRESS_KEY+'_bak']==='{roto','registro dañado: queda copia _bak');
// trote no observado

var segments=[{type:'warmup',startSec:0,endSec:300},{type:'run',startSec:300,endSec:600},{type:'walk',startSec:600,endSec:900},{type:'run',startSec:900,endSec:1200},{type:'cooldown',startSec:1200,endSec:1500}];
var now=Date.now(); var state={startTimestamp:now-1500e3,totalPausedMs:0,lastAliveTs:now-600e3};
ok(unobservedRunSec()===300,'app inactiva desde el seg 900: 300 s de trote sin ver ('+unobservedRunSec()+')');
state.lastAliveTs=now-30e3; ok(unobservedRunSec()===0,'último latido hace 30 s: nada sin ver');
state={startTimestamp:now-1560e3,totalPausedMs:60e3,lastAliveTs:now-1000e3}; ok(unobservedRunSec()===400,'con pausa de 60 s: desde el seg 500 quedan 400 s de trote ('+unobservedRunSec()+')');
