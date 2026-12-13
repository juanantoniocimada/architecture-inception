# Evidencia de INTENT — Intent 004

Fecha: 2026-12-11

Verificación del gate `intent-context-scope`: objetivo, contexto, alcance y preguntas abiertas documentados.

## Objetivo

`intent.md` (§ Intención y § Resultado esperado) define una SPA de administración exploratoria para revisar el catálogo, editar inmuebles e imágenes y gestionar las operaciones administrativas acordadas usando la API local. Se declara explícitamente como experimento, no como solución definitiva.

## Contexto

`intent.md` (§ Contexto y § Evidencia observada) recoge:

- El repositorio `ideal-casa-admin` (Angular 22, SPA sin SSR) y su estado inicial.
- Los endpoints administrativos disponibles en `ideal-casa-backend`.
- El frontal público `ideal-casa-frontend` como medio de comprobación.
- La ausencia de `DELETE` para inmuebles y el comportamiento de las imágenes.
- La revisión estática de `API.md` y `src/api/api.controller.ts`, sin modificar datos.

## Alcance

`intent.md` (§ Alcance confirmado y § Fuera de alcance) enumera las capacidades incluidas (dashboard, navegación, tabla paginada, detalle, alta/edición, estado y descripciones, imágenes, filtros, secciones de portada, desactivación reversible) y excluye autenticación, roles, SSR/SEO y consolidación como producto definitivo.

## Preguntas abiertas y decisiones

`intent.md` (§ Decisiones resueltas y § Decisiones pendientes) y `decisions.json` confirman:

- **DEC-001** RESOLVED: eliminar desactiva mediante PATCH y permite reactivar; no hay borrado definitivo.
- **DEC-002** RESOLVED: se incluye la gestión de secciones de portada.
- No quedan decisiones pendientes en DISCOVERY ni preguntas abiertas registradas para esta fase.

## Resultado

El contenido requerido por `intent-context-scope` está documentado y es coherente con la evidencia de DISCOVERY (`discovery-evidence.md`). Gate apto para PASS con evidencia `file:intent.md` / este documento.
