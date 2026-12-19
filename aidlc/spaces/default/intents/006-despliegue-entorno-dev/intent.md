# Intent 006 — Despliegue en entorno DEV (Dokploy, dominios temporales)

> **Áreas:** Infraestructura, Backend, Frontend, Admin, Base de datos, Dokploy
> **Vídeo final obligatorio:** true

**Fase actual: CONSTRUCTION (Construcción)**

## 1. Intención
Desplegar Ideal Casa en un entorno DEV sobre el VPS de Hostinger con Dokploy, usando los dominios temporales que ofrece Dokploy hasta que exista dominio propio. Orden obligatorio: primero backend + BD + fotos (MinIO/S3) con pipelines terminados bien; después, con la URL temporal del backend, configurar el `.env` de los frontales (`BACKEND_URL`) y desplegarlos. No es producción ni hay dominio propio en este intent.

## 2. Contexto
### Confirmado por el usuario
- Dokploy corre dentro del VPS de Hostinger (`srv1155185.hstgr.cloud`, KVM 2): Hostinger aporta servidor y DNS; Dokploy, el despliegue Docker.
- La conexión pedida es que el asistente maneje Dokploy desde aquí por API/CLI Key (opción 1): clave «OpenCode - Ideal Casa» creada desde el navegador del usuario, guardada solo en `deploy/.env` (permisos 600, gitignored). Nunca secretos en el intent, en Git ni en logs; las respuestas de la API se filtran siempre (p. ej. `jq`) porque incluyen `env` de aplicaciones.
- En Dokploy no se crea nada de Ideal Casa hasta que este intent lo autorice por fases. El entorno se llama **DEV** en todo el intent (carpeta `006-despliegue-entorno-dev`).
- Evidencia obligatoria de cada paso: ningún paso se da por hecho sin evidencia en el intent (`audit.md` y, cuando aplique, `visual-evidence/`). Si una evidencia no se puede obtener: `BLOCKED` con el motivo, nunca inventar el resultado.
- Sin romper local: las novedades (S3 y `BACKEND_URL`) se activan solo por `.env` y con valores por defecto que conservan el comportamiento local actual; se exige evidencia de regresión local sin esas variables.
- Publicación en Git completa para la ruta A: backend, frontal público (hoy con cambios sin commitear), admin (repositorio nuevo) y una ubicación Git del compose desde la que Dokploy pueda construir todo, sin secretos, BD ni fotos.
- Al finalizar CONSTRUCTION: evidencias de todo con capturas y **vídeo final** de la demostración en `visual-evidence/`.
- Las fotos de los inmuebles deben desplegarse en una fuente tipo S3 en Dokploy (MinIO), no como carpeta suelta montada.
- Hay que esperar a que los pipelines terminen bien para configurar el `.env` de los frontales con la URL temporal del backend ya desplegado, hasta tener dominio.
- Rectificación pedida el 2026-12-13 «volver al inicio pero para modificar solo lo necesario»: SQL como fuerteguagua (servicio MySQL dedicado en Dokploy), fotos en MinIO dentro de Dokploy (volumen gestionado por Dokploy, no carpeta del host), eligiendo lo más sencillo y portable a otro VPS; lo construido se rectifica en consecuencia. Queda sujeta a la resolución de DEC-006 por el usuario en terminal (el motor no permite retroceder de fase: `transition` solo avanza y `adopt` no es repetible).

### Observado en código y sistemas (2026-12-13, verificar al avanzar)
- Dokploy v0.25.11 responde en `:3000` y Traefik en 80/443; GitHub está conectado (2 instalaciones) y ya hay un dominio con HTTPS/Let's Encrypt de otro proyecto (`api.fuerteguagua.com`). La API funciona desde este entorno con la clave creada (verificado `GET /api/project.all → 200`); en Dokploy solo existe el proyecto preexistente `fuerteguagua PROD`.
- Preparado en local sin commitear: `ideal-casa-backend/Dockerfile`, `ideal-casa-frontend/{Dockerfile,nginx.conf}`, `ideal-casa-admin/{Dockerfile,nginx.conf}`, `deploy/docker-compose.yml` (+ override standalone), `deploy/.env.example` y `deploy/README.md`. Builds locales verificados de backend, frontal y admin; arranque en modo producción del backend contra copia de la BD con `GET /api/v1/categories → 200`. Sin validar aún: `docker build` real y `nginx -t` (este Mac no tiene daemon Docker).
- El backend escucha en `HOST` (defecto `127.0.0.1`; en Docker `0.0.0.0`) y el admin ya no enlaza a `localhost:4300` en producción.
- Hoy el backend sirve fotos desde filesystem: legacy desde `LEGACY_MEDIA_ROOT` (en local `../ideal-casa-source`) y subidas nuevas desde `MEDIA_ROOT` (defecto `ideal-casa-backend/media`), siempre por `/api/v1/media/:id`. El compose solo monta `db-data` (SQLite): desplegado tal cual, las fotos legacy darían 400. Por eso el backend debe adaptarse a S3 en este intent (DEC-005). «S3 Destinations» de Dokploy es para backups, no es el bucket de la app.
- BD incluida: copia local `deploy/seed/ideal-casa.sqlite` (447 inmuebles; 7.154 referencias de imagen), fuera de Git (los repos de GitHub son públicos). Rectificación DEC-006: en dev la siembra pasa a ser una migración única SQLite → MySQL en el servicio dedicado de Dokploy (sin `db-init` ni volumen `db-data`).
- Observado en Dokploy (API, sin secretos): fuerteguagua PROD tiene el servicio MySQL `bd` (`mysql:8`, done) con volumen `<appName>-data` y su backend usa `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME`; el puerto externo 3306 ya lo ocupa ese servicio, por lo que Ideal Casa debe conectar por la red interna de Dokploy. Los datos persistentes de Dokploy viven en volúmenes Docker nombrados gestionados por Dokploy (`docker volume ls`, backups `volumeBackups`).
- Fotos: en `ideal-casa-source/img/p/...` hay 7.144 de las 7.154 referenciadas (~791 MB); faltan 10 sin archivo. No van a Git; deben copiarse al bucket conservando las claves `img/p/...`.
- El frontal es SPA sin SSR y llama a `/api/v1/...` en mismo origen. Si los frontales van como apps separadas hay que parametrizar `BACKEND_URL` (plantilla nginx con `envsubst` al arrancar); si fuera un único compose con red interna, el proxy interno a `backend:3000` ya vale.
- Repos: backend con un commit y los Dockerfile nuevos sin commitear; frontal con cambios sin commitear; admin sin commits ni repo remoto. Un despliegue desde Git exige commitear antes, con evidencia de los commits.
- Los endpoints `/api/v1/admin/*` no tienen autenticación (backend exploratorio) y Swagger (`/docs`) tampoco se publica en el nginx de producción. Por eso el admin no se expone sin la protección que se decida en DEC-003.
- La huella SSH del VPS difiere de `known_hosts` y no está verificada: la ruta SSH standalone queda condicionada; la vía API no la necesita.
- `npm test` del backend ya fallaba antes (el spec importa un `app.controller.ts` inexistente): no bloqueante salvo decisión contraria.
- Verificación visual: N/A en cambios de interfaz (este intent no modifica componentes visuales); la evidencia visual del resultado (capturas E6) sigue siendo obligatoria.

### Pendiente
- DEC-001 a DEC-005 (sección 6): dominios temporales, ruta A/B, admin y su protección, BD a sembrar y refresco, y fotos S3 (privado servido por backend frente a bucket público).
- Adaptación del backend a S3 y, si aplica, parametrización `BACKEND_URL` en los nginx de los frontales.
- Commits/pushes necesarios antes de un despliegue desde Git, y repo para el admin si entra.
- Mecanismo de migración de la semilla al MySQL de Dokploy (HU-013/HU-006) y de subida de las fotos al bucket MinIO dentro del stack (HU-007), con retirada del staging `/opt/ideal-casa`.
- Todo el despliegue DEV: nada de Ideal Casa existe todavía en Dokploy.

## 3. Resultado esperado
Un entorno DEV levantado con Docker en Dokploy (VPS Hostinger) con dominios temporales: backend + MinIO desplegados y terminados bien, BD en el servicio MySQL dedicado de Dokploy (DEC-006), fotos en el bucket S3 (volumen `minio-data` de Dokploy), frontales desplegados después con `BACKEND_URL` apuntando a la URL temporal del backend, API en mismo origen (`/api/v1/...`) sin CORS, y evidencia verificable de cada paso (E0-E8). El despliegue debe ser reproducible, reversible y portable a otro VPS: redesplegar desde el compose mantiene BD y bucket, sin dependencias de rutas del host.

## 4. Alcance
### Dentro del alcance
- Adaptar el backend a S3 (MinIO) y, si hace falta, parametrizar `BACKEND_URL` en los frontales.
- Commitear lo necesario si el despliegue va desde Git.
- MinIO + bucket `ideal-casa-media` en Dokploy (volumen gestionado); migración única de la semilla al MySQL dedicado de Dokploy (HU-013/HU-006) y subida de las fotos al bucket dentro del stack (HU-007).
- Adaptar el acceso a datos del backend para poder usar MySQL con `DB_*` sin romper el local SQLite por defecto (HU-013).
- Despliegue DEV por el orden obligatorio (backend/BD/fotos primero; frontales después) y verificación E0-E8 con evidencia en el intent.
- Procedimiento de operación y rollback documentado en `deploy/README.md`.

### Fuera del alcance
- Producción (no existe todavía) y cualquier cambio funcional de la aplicación.
- Dominio propio, DNS A en Hostinger y HTTPS (salvo decisión expresa en DEC-001).
- Portar la aplicación a otro VPS más allá de replicar en él el proyecto, los servicios y los volúmenes de Dokploy definidos aquí (la portabilidad de datos entre VPS queda dentro por DEC-006).
- Autenticación completa de usuarios/admin (como máximo, la protección del admin que se decida en DEC-003).
- Publicar el admin sin protección o Swagger (`/docs`).
- Corregir el test preexistente roto del backend salvo que bloquee el despliegue.

## 5. Criterios de aceptación
- ✅ E0 Código: commits/pushes necesarios visibles antes de un despliegue desde Git (o estado equivalente si la ruta es B); sin commitear no hay despliegue desde Git.
- ✅ E1 Backend+MinIO: pipelines terminados bien en Dokploy (done/success, logs sin error), backend healthy y sin puertos públicos.
- ✅ E2 Backend en URL temporal: `GET /api/v1/categories` = 200 y `GET /api/v1/properties?pageSize=1` devuelve inmuebles (conteos > 0).
- ✅ E3 BD: servicio MySQL dedicado en Dokploy con la semilla migrada una vez; conteos properties=447 e imágenes referenciadas=7.154, mantenidos tras un redespliegue.
- ✅ E4 Fotos S3/MinIO: bucket `ideal-casa-media` creado; 7.144 objetos con claves `img/p/...`; lista de las 10 referencias sin archivo; `GET /api/v1/media/:id` de una portada = 200 `image/jpeg` (y, si entra el admin, subida/borrado de foto nueva reflejados en el bucket).
- ✅ E5 Frontales: `.env` con `BACKEND_URL` = URL temporal del backend de E2 (mostrar solo la variable, nunca secretos) y pipelines terminados bien.
- ✅ E6 Frontales en URL temporal: cargan mostrando datos y fotos (capturas en `visual-evidence/` y vídeo final `.webm`/`.mp4` en `visual-evidence/`, peticiones `/api/v1` = 200, consola sin errores CORS/red); si entra el admin, su pantalla inicial con datos.
- ✅ E7 Seguridad/rutas: backend y MinIO sin puertos públicos; admin no público o protegido según DEC-003; `/docs` no público.
- ✅ E8 Rollback: un redespliegue desde el compose mantiene BD y bucket, y el rollback está documentado en `deploy/README.md`.

## 6. Aspectos a concretar
- DEC-001: ¿Confirmamos dominios temporales de Dokploy para dev (sin dominio propio por ahora) y si el backend necesita URL temporal pública además de la interna del proxy?
- DEC-002: ¿Ruta A (Dokploy desde Git/compose por API) o ruta B (SSH standalone, que requiere verificar la huella SSH en hPanel)?
- DEC-003: ¿Entra el admin en dev con URL temporal y con qué protección: solo local/túnel, basic auth o allowlist de IP?
- DEC-004: ¿Se siembra en dev la copia actual de la BD (447 inmuebles), cómo se refrescará y con qué mecanismo en el volumen de Dokploy?
- DEC-005: ¿Fotos en MinIO privado servido por el backend a través de /api/v1/media/:id (propuesto) o en bucket público con URL propia, incluyendo adaptar el backend a S3?
- DEC-006 (rectificación): ¿BD en servicio MySQL dedicado de Dokploy como fuerteguagua (migración única SQLite→MySQL; SQLite intacto en local) y fotos en MinIO dentro de Dokploy con volumen gestionado, retirando `/opt` como dependencia final, por ser lo sencillo y portable a otro VPS?

## 7. Responsables
- Solicitante y responsable de las decisiones: Juan Antonio Duran Ramirez.
- Análisis, preparación y operación vía API de Dokploy (conexión ya autorizada): asistente.

## 8. Riesgos
- Ver `risk-register.json` (agrupados; probabilidad/impacto `NO_EVALUADO` salvo nueva evidencia).
- Despliegue desde Git incompleto si no se commitea antes (frontal/admin).
- BD o fotos no sembradas en Dokploy: sin `DB_*` el backend exige la SQLite (`fileMustExist`) y con `DB_*` debe conectar al MySQL (HU-013); las fotos legacy darían 400 sin la adaptación a S3.
- Exposición accidental del admin sin autenticación con la URL temporal.
- Sin dominio no hay HTTPS de Traefik: dev solo con dominios temporales de Dokploy.
- Huella SSH no verificada si se necesita la ruta B.
- Fuga de secretos: token de Dokploy, credenciales MinIO/S3 o `env` de otros proyectos si no se filtra al operar.
