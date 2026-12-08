// Contador de pasos con señales simuladas del acelerómetro.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/pasos.js
var now=0; Date.now=function(){return now;};
var document={hidden:false}, window={}, state={status:'running',steps:0,stepsByType:{},stepsSensorOk:false};
function saveState(){} function getElapsedSec(){return Math.floor(now/1000);} function getSegmentAt(t){return {seg:{type:t<60?'walk':'run'}};}


var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
function sim(hz,amp,secs,noise,seed){ var r=seed||1; function rnd(){r=(r*16807)%2147483647;return r/2147483647-0.5;}
  var c0=state.steps; for(var i=0;i<secs*60;i++){ var t0=now/1000; var m=9.81+amp*Math.sin(2*Math.PI*hz*t0)+noise*rnd();
  onDeviceMotion({accelerationIncludingGravity:{x:0,y:0,z:m}}); now+=1000/60; } return state.steps-c0; }
stepDet.sinceTs=0;
var walk=sim(2.0,3,60,0.8); ok(Math.abs(walk-120)<=6,'caminar 120 pasos/min (60 s): '+walk);
var cad=currentCadence(); ok(cad!==null && Math.abs(cad-120)<=8,'cadencia caminando: '+cad+' por min');
var run=sim(2.8,8,60,1.5); ok(Math.abs(run-168)<=8,'trotar 168 pasos/min (60 s): '+run);
ok(state.stepsByType.walk>0 && state.stepsByType.run>0,'pasos por fase: '+JSON.stringify(state.stepsByType));
var still=sim(0,0,30,0.4); ok(still===0,'quieto con ruido: '+still);
state.status='paused'; var p=sim(2,3,20,0.8); ok(p===0,'en pausa no cuenta: '+p);
state.status='running'; document.hidden=true; var hid=sim(2,3,20,0.8); ok(hid===0,'pestaña oculta no cuenta: '+hid);
ok(formatSteps(12345)==='12.345','formato de miles');
