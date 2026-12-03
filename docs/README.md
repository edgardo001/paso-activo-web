# Documentación de PasoActivo

Índice central. Si vienes por primera vez, empieza por el README; si vas a tocar código, sigue por AGENTS.

---

## Contenido

| Documento | Qué encontrarás | Cuándo leerlo |
|---|---|---|
| [README](../README.md) | Qué es PasoActivo, características, niveles, uso local y despliegue básico. | Primera visita. |
| [AGENTS](../AGENTS.md) | Reglas duras de código, arquitectura, checklist y convenciones de commit. | Antes de modificar código. |
| [MEMORY](../MEMORY.md) | Decisiones, esquemas de `localStorage`, errores ya resueltos y bitácora. | Antes de cambiar datos o resolver un bug. |
| [arquitectura](arquitectura.md) | Flujo de datos, motor de tiempo, plan, GPS, audio y PWA, con diagramas Mermaid. | Para entender el *cómo*. |
| [despliegue](despliegue.md) | Flujo Git, Cloudflare Pages, dominio, rollback y verificación posterior. | Para publicar o depurar producción. |
| [spects/](spects/README.md) | Planes y checklists de tareas activas/completadas (`AAAA-MM-DD-*.md`). | Antes de implementar o al retomar tras una interrupción. |
| [CHANGELOG](../CHANGELOG.md) | Historial de versiones (Keep a Changelog + SemVer). | Para saber qué cambió y cuándo. |
| [VERSION](../VERSION) | Versión actual, en texto plano. | Al publicar una versión. |

## Mapa por tarea

```mermaid
flowchart LR
    START["¿Qué necesito?"] --> A["Usar la app"]
    START --> B["Cambiar código"]
    START --> C["Publicar"]
    START --> D["Entender una decisión"]
    START --> E["Saber qué cambió"]
    A --> R["README"]
    B --> G["AGENTS"]
    B --> AR["docs/arquitectura.md"]
    C --> DP["docs/despliegue.md"]
    D --> M["MEMORY"]
    E --> CL["CHANGELOG"]
```

---

## Mantenimiento

La documentación es parte del producto, no un extra. **Toda modificación real del proyecto debe actualizar los documentos afectados en el mismo commit o PR.**

### Qué va en cada documento

| Si cambias… | Actualiza |
|---|---|
| Una funcionalidad visible para el usuario | `README.md` (+ `CHANGELOG.md` si hay versión) |
| Una regla, convención o comando | `AGENTS.md` |
| Una decisión técnica, un esquema de datos o resuelves un bug | `MEMORY.md` (entrada fechada) |
| Un flujo interno o de despliegue | `docs/arquitectura.md` o `docs/despliegue.md` |
| La versión | `VERSION`, `APP_VERSION`, `CACHE_VERSION`, `CHANGELOG.md` |

### Reglas

1. **Nada se borra sin migrar**: si eliminas un documento (p. ej. `RESUMEN.md`), su contenido útil debe existir antes en otro sitio.
2. **MEMORY es acumulativa**: se añaden entradas; no se reescribe el historial.
3. **Fechas explícitas** en decisiones y bitácora (`AAAA-MM-DD`).
4. **Enlaces relativos** siempre, para que funcionen en GitHub y en el sitio publicado.
5. **Cada bump de versión** cierra su sección en el `CHANGELOG.md`; no dejes cambios sin registrar.
6. **Revisión periódica** (al cerrar una versión y, como mínimo, trimestral): enlaces rotos, capturas y tablas desactualizadas, pasos que ya no existen.

### Cadencia sugerida

| Momento | Revisión |
|---|---|
| Cada commit | Documento afectado por el cambio. |
| Cada `feat` / `fix` relevante | `CHANGELOG.md` (sección *Unreleased*). |
| Cada release | `VERSION`, `APP_VERSION`, `CACHE_VERSION`, entrada fechada en `CHANGELOG.md` y tag. |
| Trimestral | Pasada completa de `README`, `AGENTS`, `MEMORY` y `docs/`. |
