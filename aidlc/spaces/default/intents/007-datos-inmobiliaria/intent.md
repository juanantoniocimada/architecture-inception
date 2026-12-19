# Intent 007 — Datos de la inmobiliaria en BD, editables en admin y visibles en la home

> **Áreas:** Base de datos, Backend, Admin, Frontal público, Despliegue DEV
> **Vídeo final obligatorio:** true

**Fase actual: BUSINESS_VALIDATION (validación funcional)**

## 1. Intención
Crear en la base de datos una tabla con los datos de contacto de la inmobiliaria (calle, dirección completa, teléfono, email, horario, etc.), sembrada con datos inventados de ejemplo, con endpoint público de lectura y endpoint de modificación protegido para el frontal admin, mostrarlos en la home del frontal público, mostrándolo antes en local y desplegándolo después al entorno cert (dev).

## 2. Contexto
### Confirmado por el usuario (2026-12-13)
- Tabla de datos de la inmobiliaria en BD: calle, dirección, etc. Datos inventados por el asistente (son datos de ejemplo, no los reales).
- Endpoint para poder modificar estos datos desde el frontal admin.
- Mostrar los datos en la home del frontal público.
- Orden obligatorio: mostrarlo antes en local; desplegar a cert (dev) después.

### Observado en código y sistemas (2026-12-13, verificar al avanzar)
- No existe ninguna tabla ni endpoint de inmobiliaria/empresa/agencia en BD ni backend (búsqueda sin resultados en `ideal-casa-backend/src`).
- BD local: SQLite (`ideal-casa-database/schema.sql` + `data/ideal-casa.sqlite`, sin tabla de inmobiliaria). BD dev (intent 006, COMPLETED): MySQL dedicado en Dokploy sembrado una vez desde SQLite; el backend usa un adaptador dual SQLite/MySQL con el mismo SQL (`ideal-casa-backend/src/database/db.adapter.ts` / `database.module.ts`, variables `DB_*`).
- Migraciones existentes: `ideal-casa-database/scripts/migrations/001_backend_catalog.sql` aplicada con `apply_backend_migration.py` (copia previa, transacción, registro en `schema_migrations`); `schema.sql` se mantiene en sincronía e incluye el `INSERT` de `schema_migrations`.
- Backend: un único `ApiController`/`ApiService` (`ideal-casa-backend/src/api/`). Patrón: GET públicos en `/api/v1/...` y de administración en `/api/v1/admin/...` (POST/PATCH con DTO `class-validator`). En dev, `/api/v1/admin/*` está protegido por basic auth de Traefik también en la URL pública (intent 006) y `/docs` no se publica.
- La copia semilla `deploy/seed/ideal-casa.sqlite` (modo standalone del compose) tampoco tiene la tabla nueva: habrá que regenerarla si entra en el alcance del despliegue.
- Home pública: ruta `''` → `PropertyListPage` (`ideal-casa-frontend/src/app/pages/property-list/`). Ya contiene una tarjeta de contacto (`#contact`, «Estamos aquí para ayudarte») con el texto placeholder «Datos de contacto no disponibles en la API.», una marca «Ideal Casa · INMOBILIARIA · REAL ESTATE» en la cabecera y un pie «Ideal Casa · Consulta de inmuebles».
- Admin: Angular con rutas lazy y sidebar (`ideal-casa-admin/src/app/app.html`: Dashboard, Inmuebles, Filtros, Portada), servicio `AdminApiService` con métodos por recurso. Puerto local 4302; frontal público 4300; backend 3000 (entornos-locales.md).
- En el momento de crear el intent, los puertos 4300 y 4302 ya escuchan en local y el 3000 está libre (procesos ajenos: no detenerlos sin autorización).
- Repos Git limpios en backend, frontal y admin en esta inspección; un despliegue desde Git exigirá commits/pushes nuevos (intent 006, E0).

### Confirmado por el usuario en chat (2026-12-13) y registrado en el motor por el usuario en terminal
Las respuestas se obtuvieron con la herramienta de preguntas en esta conversación y el usuario las registró una a una en el motor (`decision resolve`, DEC-001…DEC-005 resueltas; verificado con `status --next`: sin decisiones OPEN).
- DEC-001: una única inmobiliaria (fila única), no varias oficinas.
- DEC-002: conjunto mínimo de campos: nombre comercial, calle y número, código postal, localidad, provincia, teléfono, email y horario.
- DEC-003: sí, sembrar datos inventados de ejemplo (sustituibles luego en el admin).
- DEC-004: mostrarlos solo en la tarjeta de contacto de la home (`#contact`), sustituyendo el placeholder.
- DEC-005: «cert (dev)» es el mismo entorno DEV de Dokploy del intent 006.

### Datos de ejemplo propuestos (inventados, DEC-003) — fila inicial de la tabla
- Nombre comercial: `Ideal Casa`
- Calle: `Calle Ejemplo, 1`
- Código postal: `29400` · Localidad: `Ronda` · Provincia: `Málaga`
- Teléfono: `952 000 000` (ficticio)
- Email: `hola@ideal-casa.es` (email de ejemplo; con formato válido para guardar sin cambios)
- Horario: `Lunes a viernes, 10:00–13:30 y 17:00–20:00`

Son valores de siembra para demostrar el flujo; se sustituyen por los reales editando en el admin. No son datos de contacto reales.

### Evidencia visual acordada (verificación gráfica, antes de implementar)
Viewport 1440 × 900. Criterios en `visual-evidence.json`:
- V-01 Frontal público local `/`: la tarjeta `#contact` muestra los 8 datos de la API y desaparece el placeholder.
- V-02 Admin local `/agency`: formulario precargado editable.
- V-03 Vídeo final local: edición en admin → reflejo en la home tras recargar.
- V-04 Cert (dev): home y admin dev muestran/editan los mismos datos.
Pruebas y verificación gráfica solo con autorización explícita del usuario (phases/construction.md).

### Pendiente
- Aprobación del usuario en terminal para la transición SPECIFICATION → DESIGN.

## 3. Resultado esperado
Una tabla nueva en BD (SQLite local y MySQL dev) con una fila sembrada con datos de ejemplo; `GET /api/v1/agency` público y `GET`/`PATCH /api/v1/admin/agency` para el admin; pantalla en el frontal admin para editarlos; la home pública muestra los datos reales de la tabla (sustituyendo el placeholder de la tarjeta de contacto); evidencia en local primero (capturas de home y admin + vídeo) y, tras el despliegue a cert (dev), evidencia en la URL dev de que lo editado en admin se refleja en la home pública.

## 4. Alcance
### Dentro del alcance
- Migración aditiva `002_...` para SQLite + `schema.sql` sincronizado, y creación equivalente de la tabla en el MySQL de dev con su fila de ejemplo; regeneración de la semilla standalone si el despliegue la usa.
- Backend: lectura pública y modificación administrativa con validación de DTO, siguiendo el patrón existente.
- Frontal admin: nueva pantalla «Datos de la inmobiliaria» (ruta lazy + acceso en sidebar) enlazada con quick-link en el dashboard si encaja.
- Frontal público: la home muestra nombre, dirección, teléfono, email y horario desde la API; si la API falla, el listado de inmuebles sigue funcionando (degradación como en categorías).
- Despliegue a cert (dev) tras mostrarlo en local, con commits/pushes previos y migración aplicada una sola vez en dev; verificación pública de home y admin protegido.

### Fuera del alcance
- Datos reales de contacto de la inmobiliaria (se siembran inventados y se cambian desde el admin).
- Autenticación real de usuarios/admin más allá de la protección de borde existente en dev (heredada del intent 006).
- Mapa embebido, redes sociales, multi-oficina (DESCARTADO por DEC-001), y mostrar los datos en pie, cabecera o detalle (DESCARTADO por DEC-004 confirmado en chat: solo tarjeta de contacto de la home).
- Producción y dominio propio (fuera del entorno cert/dev).

## 5. Criterios de aceptación
- ✅ BD local y dev: la tabla existe con clave primaria, contiene exactamente la fila de ejemplo, y la migración es idempotente (reaplicarla no duplica ni rompe) sin tocar las demás tablas.
- ✅ API: `GET /api/v1/agency` devuelve los datos sembrados; un `PATCH /api/v1/admin/agency` válido modifica los campos y el GET posterior refleja el cambio; un PATCH inválido devuelve error de validación y no altera la fila.
- ✅ Admin (local primero): la pantalla de datos de la inmobiliaria precarga los valores actuales, guarda cambios y muestra confirmación/error sin perder el formulario.
- ✅ Home pública (local primero): la ruta `''` muestra el nombre, la dirección completa, el teléfono, el email y el horario traídos de la API (ya no el placeholder «Datos de contacto no disponibles en la API.»), y al cambiar un dato en el admin la home lo refleja tras recargar.
- ✅ Evidencia local: capturas de la home y del admin en `visual-evidence/` y vídeo final `.webm`/`.mp4` de la demostración (antes de desplegar), según `phases/construction.md`; pruebas y verificación gráfica solo con autorización del usuario.
- ✅ Despliegue cert (dev): código commiteado/pusheado antes, migración aplicada una vez en dev, y en las URL dev la home pública muestra los datos y el admin (con su protección existente) permite editarlos con reflejo en la home; `/api/v1/admin/*` sigue sin acceso anónimo y `/docs` sin publicar.
- ✅ Sin regresión local: sin las variables nuevas el backend sigue arrancando contra la SQLite local con el comportamiento anterior.

## 6. Aspectos a concretar
Resueltos por el usuario en chat el 2026-12-13 y registrados por él en el motor en terminal (DEC-001…DEC-005):
- DEC-001: ¿registramos una sola inmobiliaria (fila única) o varias oficinas/locations? → **Una inmobiliaria (fila única)**.
- DEC-002: ¿qué campos incluimos? → **Mínimo recomendado**: nombre comercial, calle y número, código postal, localidad, provincia, teléfono, email y horario (sin web, móvil/WhatsApp, descripción ni mapa).
- DEC-003: ¿aceptamos los datos inventados de ejemplo? → **Sí, inventa ejemplo** (calle genérica en Ronda, teléfonos/email ficticios, sustituibles en el admin).
- DEC-004: ¿dónde mostrarlos? → **Solo la tarjeta de contacto de la home** (`#contact`, sustituyendo el placeholder).
- DEC-005: ¿«cert (dev)» es el mismo entorno DEV de Dokploy del intent 006? → **Sí, mismo DEV del 006**.

## 7. Responsables
- Solicitante y responsable de las decisiones: Juan Antonio Duran Ramirez.
- Análisis, implementación y operación: asistente.

## 8. Riesgos
- Ver `risk-register.json` (agrupados; probabilidad/impacto `NO_EVALUADO` salvo nueva evidencia).
- Divergencia SQLite/MySQL si la migración dev no replica exactamente la local (tipos, charset, clave citada).
- Editar en dev la fila equivocada o sin protección: el PATCH debe quedar bajo `/api/v1/admin/*` (basic auth en dev) y nunca como endpoint público de escritura.
- Datos inventados que parezcan reales: se registran como de ejemplo en este intent y se sustituyen en el admin; no usarlos como contacto real.
- Que la home dependa de la nueva llamada y rompa el listado si la API falla: la carga debe degradar sin bloquear inmuebles, categorías ni filtros.
