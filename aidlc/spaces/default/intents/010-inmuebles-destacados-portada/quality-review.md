# Revisión técnica — Intent 010

Fecha: 2026-12-20
Fase: TECHNICAL_REVIEW

## Alcance revisado

- Esquema/BD/migración: `ideal-casa-database/schema.sql`, `ideal-casa-database/scripts/migrate.py`, BD local `ideal-casa-database/data/ideal-casa.sqlite`.
- Backend: `ideal-casa-backend/src/api/api.service.ts`, `api.controller.ts`.
- Frontend: `ideal-casa-frontend/src/app/pages/property-list/*`, `core/api/*`.
- Admin: `ideal-casa-admin/src/app/features/home-sections/home-sections-page.ts`, `core/api/admin-api.service.ts`, `core/models/admin.models.ts`.

## Resultados observados

- Build backend OK (`npm run build` en `ideal-casa-backend`).
- Build frontend OK (`npm run build` en `ideal-casa-frontend`); warning de presupuesto CSS (12.78 kB / 12 kB), no falla.
- Build admin OK (`npm run build` en `ideal-casa-admin`).
- API local verificada (backend dist + sqlite local): `GET /api/v1/home` devolvió 14 destacados en orden del copy y `featuredText` 2946 chars.
- Endpoints admin verificados: `GET /api/v1/admin/home-featured-text` OK; `GET /api/v1/admin/featured-properties` devolvió 14 destacados de 447.
- SSR/navegador local verificado: portada `/` renderizó 14 `.property-card`, heading "Inmuebles en portada" y texto bajo destacados. Layout en cuadrícula (4 por fila en desktop).

## Hallazgos / riesgos

- Criterio original decía 20 destacados; usuario confirmó usar los 14 del copy aportado (decisión registrada).
- Ref 14379: discrepancia BD vs copy (alquiler/0 € en copy; venta/11111/título-slug inconsistentes en BD). Usuario decidió solo destacarla y no corregir datos.
- No se añadieron tests automatizados nuevos para esta funcionalidad.
- `npm test -- --runInBand` en backend falla por spec preexistente roto (`src/app.controller.spec.ts` importa `./app.controller` inexistente), no por este cambio.
- `GET /api/home` cambió de forma de respuesta (antes secciones, ahora destacados+featuredText); no se identificaron otros consumidores en este repo, pero es un cambio de contrato.
- La verificación de navegador fue local (SSR dev/build local), no contra despliegue público.
