// Filtro de sesiones por período para exportar.
// Corre dentro del contexto de la app (tests/cargar.js): usa sus funciones como globales.
// Uso: node tests/ejecutar.js tests/unit/periodo-exportar.js
var ok=function(c,m){console.log((c?'OK  ':'FAIL')+' '+m);};
var now=new Date(2026,11,8,20,0).getTime(), D=86400000;
var hist=[{id:'en_curso',en_curso:true},{id:new Date(2026,11,8,7,30).getTime()},{id:new Date(2026,11,7,19,0).getTime()},{id:new Date(2026,11,2,0,5).getTime()},{id:new Date(2026,11,1,23,59).getTime()},{id:new Date(2026,10,1,8,0).getTime()}];
function n(r,f,t){return filterSessionsByRange(hist,r,f,t,now);}
ok(n('all').list.length===6 && n('all').periodo===null,'todo: 6, sin periodo');
ok(n('1').list.length===2,'hoy: en curso + la de esta mañana');
ok(n('7').list.length===4 && n('7').periodo==='Últimos 7 días','7 días: desde el 2-dic 00:00 (incluye 00:05, excluye 1-dic 23:59)');
ok(n('30').list.length===5,'30 días: excluye la de noviembre 1');
ok(n('range','2026-12-01','2026-12-07').list.length===3,'rango 1-7 dic inclusivo: 3');
ok(n('range','2026-12-07','2026-12-01').list.length===3,'rango invertido se corrige');
ok(n('range','','2026-12-07').error!==null && n('range','','2026-12-07').list.length===0,'rango incompleto: error');
ok(n('range','2026-12-07','2026-12-01').periodo==='Del 2026-12-01 al 2026-12-07','descripción del rango');
// DST Chile 2026-09-06 (00:00 -> 01:00, día de 23 h) y 2027-04-04 (día de 25 h)
