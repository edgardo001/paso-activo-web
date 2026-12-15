# Especificaciones y Checklists de Tareas (`docs/spects/`)

Carpeta destinada a registrar **planes y checklists de tareas** antes de comenzar cualquier implementación, de modo que:
- Se sepa exactamente en qué paso va el trabajo en todo momento.
- Si una sesión se interrumpe o cambia de agente, el siguiente agente pueda retomar desde el último ítem marcado sin perder contexto.

## Convención de archivos

- Nombre del archivo: `AAAA-MM-DD-nombre-corto.md` (ejemplo: `2026-12-03-mejoras-egm.md`).
- Estados del checklist:
  - `[ ]` Pendiente
  - `[/]` En progreso
  - `[x]` Completado (indicar brevemente qué se verificó o modificó si ayuda a retomar)

## Flujo obligatorio (Ciclo EGM)

1. **Planificación + revisión previa con EGM (antes de tocar código)**: crear el archivo en `docs/spects/` con el objetivo, alcance y checklist atómico de tareas, y auditarlo con un subagente **Goldfish** (contexto fresco).
2. **Ejecución por tareas**: actualizar el checklist a medida que cada tarea pasa a `[/]` o `[x]`.
3. **Auditoría final con EGM (al cerrar)**: auditar el código implementado con un subagente **Goldfish** (contexto fresco) para detectar regresiones o mejoras antes de dar por terminado el trabajo, y actualizar `MEMORY.md` / `CHANGELOG.md` si corresponde.

## Plantilla rápida

```markdown
# <Título de la iniciativa>

- **Fecha:** AAAA-MM-DD
- **Estado:** En progreso | Completado
- **Objetivo:** Breve descripción del cambio y criterios de aceptación.

## Checklist de tareas

- [ ] Tarea 1
- [ ] Tarea 2
- [ ] Verificación final y documentación
```

## Índice

| Archivo | Estado | Resumen |
|---|---|---|
| [2026-12-03-calorias.md](2026-12-03-calorias.md) | Implementado y auditado | Cálculo de calorías derivado de los hitos. |
| [2026-12-03-mejoras-egm.md](2026-12-03-mejoras-egm.md) | Pendiente de ejecución | Mejoras propuestas por la primera revisión EGM. |
| [2026-12-03-plan-botella-agua.md](2026-12-03-plan-botella-agua.md) | Corregido tras revisión | Botella de agua y rellenos. |
| [2026-12-03-viewport-android-arranque.md](2026-12-03-viewport-android-arranque.md) | Falta confirmar en el dispositivo | Botones ocultos bajo la barra de Android. |
| [2026-12-04-consejos-voz-y-coords.md](2026-12-04-consejos-voz-y-coords.md) | Falta verificación manual | Consejos por voz y coordenadas diferidas. |
| [2026-12-08-historial-edicion-prompt-tts.md](2026-12-08-historial-edicion-prompt-tts.md) | Falta verificación en el teléfono | Historial JSON, edición de sesiones, prompt para voz y pasos. |
| [2026-12-08-progresion-niveles.md](2026-12-08-progresion-niveles.md) | Completado (v1.10.0) | Etapas, insignias y "¿Cómo te sentiste?". |
| [2026-12-08-playstore-twa.md](2026-12-08-playstore-twa.md) | En progreso — Fase 2 lista (`paso-activo-android` + `assetlinks.json`); falta DNS, cuenta Play y llave definitiva | Publicar la PWA en Google Play como TWA. |
| [2026-12-08-separar-app-js.md](2026-12-08-separar-app-js.md) | Completado (v1.10.1) | Separar `app.js` en `js/` y llevar las pruebas al repositorio. |
| [2026-12-08-i18n-es-en.md](2026-12-08-i18n-es-en.md) | Sin fecha | Idiomas español e inglés (i18n), sin romper datos ni exportaciones. |
| [2026-12-08-hoja-de-ruta-2.0.md](2026-12-08-hoja-de-ruta-2.0.md) | Solo documentación | Qué justificaría una 2.0, almacenamiento y respaldo. |
| [2026-12-15-twa-ux-playstore.md](2026-12-15-twa-ux-playstore.md) | Completado (v1.10.3) | Botón Atrás (`popstate`), ocultar banner PWA en TWA y `./privacidad.html` en `forceAppUpdate()`. |
