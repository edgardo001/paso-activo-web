// Períodos y fechas que cruzan el cambio de hora de Chile.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/periodo-cambio-hora.js

var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
// Inicio del horario de verano en Chile: 2026-09-06, el reloj salta de 00:00 a 01:00
var now=new Date(2026,8,10,12,0).getTime();
var f=addLocalDays(now,-6), d=new Date(f);
ok(d.getDate()===4 && d.getHours()===0,'7 días cruzando el cambio de hora: empieza el 4-sep a las '+d.getHours()+':00');
var r=filterSessionsByRange([{id:new Date(2026,8,6,23,30).getTime()},{id:new Date(2026,8,7,0,30).getTime()}],'range','2026-09-06','2026-09-06',now);
ok(r.list.length===1,'rango de 1 día en el día del cambio: incluye 23:30, excluye el 7-sep 00:30');
ok(toDateInputValue(addLocalDays(new Date(2026,8,6,1,30).getTime(),-1))==='2026-09-05','restar un día cerca de medianoche da la fecha correcta');
