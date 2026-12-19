# Diseño técnico — Intent 007: Datos de la inmobiliaria

**Fase actual: DESIGN (diseño)**

## 1. Resumen y decisiones aplicadas
- DEC-001 (fila única) → tabla `agency_profile` con `id` limitado a 1; no hay endpoints de crear/borrar.
- DEC-002 (campos mínimos) → 8 columnas de texto: `name`, `street_address`, `postal_code`, `locality`, `province`, `phone`, `email`, `opening_hours`, más `updated_at`.
- DEC-003 (datos inventados) → fila de siembra de `intent.md` §2 (email de ejemplo `hola@ideal-casa.es` para que supere `@IsEmail` al guardar sin cambios).
- DEC-004 (solo tarjeta de contacto) → se toca únicamente la tarjeta `#contact` de `PropertyListPage`; sin cambios en detalle, cabecera ni pie.
- DEC-005 (mismo DEV del 006) → MySQL dedicado de Dokploy y apps existentes; `/api/v1/admin/*` con basic auth de Traefik y `/docs` no publicado, heredados del 006.

Todo reutiliza patrones ya presentes: adaptador dual SQLite/MySQL (`ideal-casa-backend/src/database/db.adapter.ts`), `ApiController`/`ApiService` únicos, sobre `{ data: ... }`, `assertKeys` + merge parcial estilo `updateHomeSection`, páginas admin con signals y `describeHttpError`, y carga pública con `catchError(() => of(null))` estilo categorías/filtros.

## 2. Modelo de datos
### 2.1 SQLite (local y semilla standalone)
Migración aditiva `002_agency_profile` en `ideal-casa-database/scripts/migrations/002_agency_profile.sql`:

```sql
CREATE TABLE IF NOT EXISTS agency_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  street_address TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  locality TEXT NOT NULL,
  province TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  opening_hours TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO agency_profile
  (id, name, street_address, postal_code, locality, province, phone, email, opening_hours)
VALUES (1, 'Ideal Casa', 'Calle Ejemplo, 1', '29400', 'Ronda', 'Málaga',
        '952 000 000', 'hola@ideal-casa.es', 'Lunes a viernes, 10:00–13:30 y 17:00–20:00');
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('002_agency_profile');
```

- `schema.sql` se sincroniza con el mismo bloque (tabla + fila + versión), como se hizo con `001_backend_catalog`.
- Aplicación a `data/ideal-casa.sqlite` con un script nuevo `scripts/apply_agency_migration.py` que clona las garantías de `apply_backend_migration.py` (copia previa con estampa, guarda por `schema_migrations`, transacción, rutas `--database`), sin tocar el script de la 001.
- Semilla standalone: tras migrar la local, se regenera `deploy/seed/ideal-casa.sqlite` copiando la SQLite local migrada (fuera de Git, permisos actuales) y verificando que los conteos de tablas previas no cambian. No sincroniza ediciones hechas solo en dev (la semilla ya divergía: 447 locales frente a 448 en dev).

### 2.2 MySQL (dev)
- NO se relanza `convert-sqlite-to-mysql.py` sobre la BD completa: ese script emite `DROP TABLE IF EXISTS` por tabla y borraría datos vivos de dev.
- Procedimiento: generar un volcado con el mismo conversor desde una SQLite temporal que contenga **solo** `agency_profile` migrada; transformar el resultado a forma idempotente y no destructiva (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`, retirar el `DROP TABLE`); revisar el SQL resultante antes de aplicarlo; aplicarlo al MySQL `bd` de Dokploy por el acceso interno ya usado en el intent 006, con credenciales solo desde `deploy/.env` (nunca en Git ni en el intent).
- El conversor traduce `TEXT` no indexado a `LONGTEXT`, el PK entero a `BIGINT AUTO_INCREMENT` y no porta `CHECK (id=1)` ni el default `CURRENT_TIMESTAMP` (limitación ya existente en el 006): en MySQL el singleton lo garantiza el servicio (solo lee/actualiza `id=1`, sin POST), y `updated_at` se escribe siempre desde SQL (`updated_at = CURRENT_TIMESTAMP` en el UPDATE; el INSERT de siembra fija las 8 columnas y usa el valor por defecto del volcado o `NOW()` si falta).
- Reaplicar la migración en dev no duplica ni sobrescribe la fila (guarda por `schema_migrations` si la tabla existe + `INSERT IGNORE`).

## 3. Backend (`ideal-casa-backend/src/api/`)
- Rutas en `ApiController`, junto a las de home-sections:
  - `GET /api/v1/agency` (público) → `{ data: getAgency() }`.
  - `GET /api/v1/admin/agency` → mismo servicio, mismo sobre (patrón `adminFilters`).
  - `PATCH /api/v1/admin/agency` con `UpdateAgencyDto`.
- `ApiService.getAgency()`: `SELECT ... WHERE id = 1` con alias camelCase (patrón `listHomeSections`); si no hay fila, `NotFoundException('Datos de la inmobiliaria no disponibles.')` (no debe ocurrir tras migrar; el frontal degrada sin romper).
- `ApiService.updateAgency(input)`: `assertKeys` con las 8 claves; merge con la fila actual (patrón `updateHomeSection`); normalización con `trim` y validación de no vacío tras trim; `UPDATE agency_profile SET ..., updated_at = CURRENT_TIMESTAMP WHERE id = 1`; devuelve `getAgency()`.
- `UpdateAgencyDto extends` campos opcionales: `@IsOptional() @IsString() @MaxLength(n)` en los 8 campos y `@IsEmail()` en `email`. Límites: name 120, street_address 160, postal_code 10, locality 80, province 80, phone 30, email 160, opening_hours 160. El DTO aplica `@Transform` de trim cuando exista patrón en el DTO actual; en cualquier caso el servicio re-valida tras trim (defensa en profundidad, no se confía solo en el DTO).
- Sin cambios en `DbAdapter`: el SQL usa placeholders `?` compatibles con ambos motores; ojo a no usar sintaxis exclusiva de un motor (sin `ON DUPLICATE KEY` ni `INSERT OR IGNORE` en el servicio).

## 4. Frontal admin (`ideal-casa-admin`)
- Modelo `AgencyProfile`/`AgencyWrite` en `core/models/admin.models.ts` (8 campos string; `id` y `updated_at` solo lectura en la respuesta).
- `AdminApiService`: `getAgency()` (`GET /admin/agency`) y `updateAgency(body)` (`PATCH /admin/agency` con el formulario completo, sin merge previo porque el formulario ya contiene los valores precargados).
- Página `features/agency/agency-page.ts` (standalone, signals `loading/saving/error/message` como `home-sections-page.ts`): al abrir, precarga y rellena los 8 inputs; guardar deshabilita el botón; éxito → mensaje y formulario con lo guardado; error → `describeHttpError` conservando lo tecleado.
- Ruta lazy `/agency` en `app.routes.ts`, enlace «Inmobiliaria» en la sidebar de `app.html` y quick-link en el dashboard. Sin tocar el resto de pantallas.

## 5. Frontal público (`ideal-casa-frontend`)
- Modelo `AgencyProfile` en `core/api/api.models.ts`; `PropertyApiService.getAgency()` con `map(response => response.data)` (patrón `getCategories`).
- `PropertyListPage`: tercera entrada en el `forkJoin` inicial con `catchError(() => of(null))`; estado `agency: AgencyProfile | null`.
- Plantilla: en la tarjeta `#contact` se sustituye el `<span class="contact-note">Datos de contacto no disponibles en la API.</span>` por, si hay datos, nombre en el encabezado de la tarjeta, dirección completa en líneas (`street_address` / `postal_code locality (province)`), teléfono con `href="tel:..."`, email con `mailto:` y horario; si no hay datos, texto genérico «Consulta con Ideal Casa…» sin mencionar la API y sin bloquear el listado (criterio V-01/HU-03-02).
- No se toca `PropertyDetailPage` ni el `<footer>` (DEC-004).

## 6. Secuencia de despliegue a cert (dev)
Orden seguro (la migración es aditiva y el backend nuevo degrada sin tabla, pero se evita el hueco):
1. Commits/pushes previos en backend, frontal y admin (E0 del 006: sin commitear no hay despliegue desde Git).
2. Aplicar la migración MySQL (§2.2) en el servicio `bd` de Dokploy; verificar fila única por SQL de conteo.
3. Redesplegar backend en Dokploy (pipeline `done`); verificar `GET /api/v1/agency` = 200 público y `GET/PATCH /api/v1/admin/agency` = 401 sin credencial / 200 con credencial, `/docs` = 404.
4. Redesplegar frontal público y admin; verificar en sus URL dev que la home muestra los datos y que editar en el admin dev se refleja en la home (V-04).
5. Rollback: el código revierte por redespliegue anterior; la tabla nueva es aditiva (un backend viejo la ignora), y retirarla sería `DROP TABLE agency_profile` + borrar la versión de `schema_migrations`, documentado en `deploy/README.md` si se toca en CONSTRUCTION.

## 7. Verificación (según phases/construction.md)
- Local primero (HU-04-01): builds de los tres componentes y smoke con backend contra la SQLite migrada; demostración home/admin con capturas V-01/V-02 y vídeo V-03 en `visual-evidence/`, **solo tras autorización del usuario** (el usuario ya pidió «mostrarlo antes en local»; aun así se confirmará antes de arrancar servicios/capturar y antes de cualquier suite de tests).
- Dev después (HU-04-02): evidencias HTTP y capturas V-04 en las URL dev.
- Regresión local: sin `DB_*` el backend sigue contra SQLite (criterio 7).

## 8. Riesgos del diseño
- El conversor MySQL no porta CHECK ni defaults de fecha (§2.2): mitigado en servicio y siembra explícita.
- Regenerar la semilla standalone desde la local no incluye ediciones solo-dev: aceptado y documentado (§2.1).
- El `PATCH` en local no tiene auth (backend exploratorio, como el resto de `/admin/*`): la protección real en dev es el basic auth de borde del 006; nunca se publica un endpoint de escritura fuera de `/admin/`.
