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
