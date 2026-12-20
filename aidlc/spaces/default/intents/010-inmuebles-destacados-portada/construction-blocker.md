# Construcción — Intent 010 (resuelto con alcance confirmado)

Fecha: 2026-12-20
Fase: CONSTRUCTION

## Decisiones confirmadas por usuario

- Usar los 14 inmuebles del copy aportado por el usuario (no completar a 20).
- Ref 14379: solo destacarla; no corregir datos en BD. Discrepancia queda documentada.

## Evidencia

- Captura/mapeo: `portada-legacy-captura-usuario.md` (14 inmuebles, texto portada, mapeo 14/14 a BD, discrepancia ref 14379).
- Revisión sistema actual: `revision-sistema-actual.md`.
- BD/esquema: `ideal-casa-database/schema.sql` (`is_featured`, `featured_position`, `site_content`).
- Migración: `ideal-casa-database/scripts/migrate.py` (marca 14 refs del copy y guarda `home_featured_text`).
- BD local aplicada: 14 destacados + `home_featured_text`.
- Backend: `ideal-casa-backend/src/api/api.service.ts`, `api.controller.ts` (home destacados + texto + endpoints admin).
- Frontend: `ideal-casa-frontend/src/app/pages/property-list/*` (portada muestra destacados en cuadrícula 4 por fila + texto bajo destacados).
- Admin: `ideal-casa-admin/src/app/features/home-sections/home-sections-page.ts` (+ API/modelos) edita texto y toggle destacado.
- Builds OK: `npm run build` en ideal-casa-backend, ideal-casa-frontend, ideal-casa-admin.
- API local verificada (dist): `GET /api/v1/home` devolvió 14 destacados en orden y `featuredText` 2946 chars; admin endpoints OK (14/447).
- SSR/navegador local verificado: portada `/` renderizó 14 `.property-card`, heading "Inmuebles en portada" y texto bajo destacados.

## Notas pendientes (no bloqueantes de este gate)

- No se añadieron tests automatizados nuevos de esta funcionalidad.
- Test unitario backend preexistente roto: `src/app.controller.spec.ts` importa módulo inexistente.
- `GET /api/home` cambió de forma (antes secciones); confirmar consumidores externos si existen.
- Criterio original del intent mencionaba 20; el alcance confirmado por usuario es 14 del copy.
