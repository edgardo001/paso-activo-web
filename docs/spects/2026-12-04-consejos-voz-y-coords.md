# Consejos por voz, coordenadas diferidas y licencia (v1.6.0)

- **Fecha:** 2026-12-04
- **Estado:** Implementado; falta la verificación manual en navegador y dispositivo
- **Objetivo:**
  - Completar las coordenadas de los hitos INICIO y REANUDAR, que quedaban en `null`.
  - Sumar consejos de respiración e hidratación en pantalla y decir uno por voz en cada fase.
  - Añadir la licencia MIT.

> Registro hecho al cerrar el trabajo. No hubo revisión Goldfish previa; sí dos auditorías finales (ver `MEMORY.md`, entradas del 2026-12-04).

## Checklist de tareas

- [x] T1: `backfillAnchorWaypoint()` en `handleGeoPosition`. Se probó en Node con 5 casos.
- [x] T2: `computeWaypointDistanceM` corta la cadena en REANUDAR, tenga o no coordenadas. Se probó en Node.
- [x] T3: Nuevos textos en `PHASE_TIPS` y `PRE_SESSION_TIP` en idle.
- [x] T4: `VOICE_TIPS` + `maybeSpeakVoiceTip()`: a los 40 s de la fase, si quedan más de 15 s, esperando 2,5 s tras otro aviso. Se simuló en Node.
- [x] T5: Interruptor "Consejos por voz" (`state.voiceTips`, `#chkVoiceTips`).
- [x] T6: `LICENSE` (MIT) y su mención en README y AGENTS.
- [x] T7: Documentación (README, AGENTS, MEMORY, arquitectura, CHANGELOG) y versión 1.6.0 (`VERSION`, `APP_VERSION`, `CACHE_VERSION`).
- [x] T8: Auditorías Goldfish finales. Sus hallazgos reales (aviso "Reanudando" anulado y distancia en pausa) quedaron corregidos.
- [x] T11: `buildCoachPrompt()` en el texto compartido y en `instrucciones_para_ia`. Peso (`peso_kg`, `peso_actual_kg`, `weightKg` del JSON en curso) y `agua.registrada`. Probado en Node.
- [ ] T9: Checklist de AGENTS §7 en el navegador:
  - sesión corta;
  - cambio de pestaña;
  - tema claro y oscuro;
  - GPS denegado;
  - consola limpia;
  - sin scroll a 360×640 con el drawer y su nuevo interruptor.
- [ ] T10: Salida real:
  - se oye el consejo a los 40 s;
  - "Reanudando" no se pierde;
  - el JSON trae `lat`/`lng` en INICIO y REANUDAR, con `coordsDiferidasS`;
  - compartir con Gemini o ChatGPT y revisar que la respuesta siga las 8 secciones del prompt.
