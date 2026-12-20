# Revisión del sistema actual (observado en código/BD local)

Fecha: 2026-12-20
Alcance: lectura local, sin cambios.

## Base de datos actual (`ideal-casa-database/schema.sql` + sqlite)

- `properties` no tiene campo `destacado`/`featured` ni prioridad/posición de portada. Campos observados: id, source_reference, title_original, short_description_original, description_original, slug_original, property_type, operation, locality, price_source, active_source, built_area_m2, plot_area_m2.
- Existe `home_sections` (id, title, criteria_json, sort_order, is_published) y `agency_profile`.
- No existe tabla específica de "texto de portada" aparte de `home_sections`/`agency_profile` (pendiente confirmar dónde debe vivir el texto bajo destacados).

## Backend (`ideal-casa-backend/src`)

- `GET /api/home` usa `api.listHome()` (`api.controller.ts`).
- `listHome()` lee `home_sections` publicadas y lista propiedades por criterios (`api.service.ts`), no por campo destacado.
- Existen endpoints admin para home_sections (`/admin/home-sections`).

## Admin / Frontend

- No aparecen referencias a `destacado/featured` en `ideal-casa-admin/src` ni `ideal-casa-frontend/src` (búsqueda textual).
- La portada actual depende de secciones/criterios, no de una selección fija de 20 destacados.

## Implicación (observación)

- El requisito del intent (20 destacados + texto bajo destacados editable) no encaja tal cual con el modelo actual de `home_sections`; requiere decisión de diseño/datos antes de implementar.
