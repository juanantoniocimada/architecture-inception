# Intent 006 — Diseño técnico: despliegue DEV en Dokploy

**Estado:** DESIGN aprobado para construcción tras gate `technical-design`. **Rectificación DEC-006 en curso (§10):** la BD pasa al MySQL dedicado de Dokploy y las fotos quedan en volumen gestionado por Dokploy sin dependencia del host.
**Decisiones aplicadas:** DEC-001 (dominios temporales Dokploy + backend con URL temporal pública), DEC-002 (ruta A: Dokploy desde Git/compose por API, sin SSH para desplegar), DEC-003 (admin entra con basic auth en Traefik, sin bypass), DEC-004 (BD sembrada una vez en `db-data`, fuera de Git, refresco manual; **rectificada por DEC-006** en motor y lugar de la BD, §10), DEC-005 (MinIO privado servido por el backend vía `/api/v1/media/:id`), DEC-006 (rectificación: MySQL dedicado de Dokploy tipo fuerteguagua + fotos en MinIO dentro de Dokploy, sin dependencia del host).

## 1. Topología DEV en Dokploy (orden obligatorio)

Proyecto Dokploy `ideal-casa` en el VPS Hostinger. Tres despliegues secuenciales; no se despliegan los frontales hasta tener E1+E2 del backend.

```text
Internet
  │  Traefik de Dokploy (red dokploy-network, dominios temporales asignados por Dokploy)
  ├─ Host(frontend temporal) ─▶ frontal-público (nginx) ──/api/v1──▶ BACKEND_URL (URL temporal backend, E5)
  ├─ Host(admin temporal) ────▶ admin (nginx, basic auth) ─/api/v1──▶ BACKEND_URL
  └─ Host(backend temporal) ──▶ backend (NestJS)
                                   ├─ lee/escribe ─▶ MinIO (S3 interno http://minio:9000, red ideal-casa-dev)
                                   └─ lee/escribe ─▶ MySQL de Dokploy (servicio dedicado, DB_*, red dokploy-network)
```

1. **Stack de datos/backend** (compose en el repo backend, HU-004/HU-005; v2 tras DEC-006): servicios `minio`, `minio-init`, `photos-init`, `backend` en la red propia `ideal-casa-dev`; solo `backend` se une además a `dokploy-network` para su dominio temporal y para alcanzar el MySQL dedicado de Dokploy. Despliegue 1: esperar pipeline **done**, backend **healthy** (E1) y verificar la URL temporal del backend (E2). Sin `db-init` ni volumen `db-data` (DEC-006).
2. **Frontal público** (app Docker desde su repo): se despliega después de E2 con `BACKEND_URL` = URL temporal del backend ya verificada (E5) y su propio dominio temporal. Pipeline correcto → E6 (datos+fotos+capturas+vídeo).
3. **Admin** (app Docker desde su repo nuevo): igual que el público, más basic auth (sección 4). Pipeline correcto → E6/E7.

Los dominios temporales son los que asigne Dokploy al crear cada servicio/dominio (se registran en `audit.md` sin secretos al asignarse). No se asume HTTPS para hosts temporales: enrutado por el entrypoint que Dokploy asigne al dominio temporal (web/websecure según el certificado disponible); `BACKEND_URL` usa el esquema real del host del backend. El dominio propio + DNS A + Let's Encrypt quedan fuera (DEC-001).

## 2. Backend a S3 sin romper local (HU-001/HU-002, RISK-003/RISK-008)

La adaptación es **aditiva y desactivada por defecto**: sin variables `MEDIA_S3_*`, el backend sigue en filesystem exactamente como hoy (local intacto). Con S3 configurado, cambia el almacén pero no la API.

| Variable | Uso | Defecto local |
|---|---|---|
| `MEDIA_S3_ENDPOINT` | Endpoint S3 interno (`http://minio:9000` en Dokploy) | — (S3 desactivado) |
| `MEDIA_S3_BUCKET` | Bucket privado (`ideal-casa-media`) | — |
| `MEDIA_S3_REGION` | Región S3 (MinIO: `us-east-1`) | `us-east-1` |
| `MEDIA_S3_ACCESS_KEY_ID` / `MEDIA_S3_SECRET_ACCESS_KEY` | Credencial del bucket, solo en env Dokploy | — |
| `MEDIA_S3_FORCE_PATH_STYLE` | `true` para MinIO | `true` si hay endpoint |

Cambios (mínimos, en `api.controller.ts` y `api.service.ts`):

- `GET /api/v1/media/:id`: clave = `storage_key || original_path`. En modo S3: `GetObjectCommand(bucket, key)`, stream al `StreamableFile`, `Content-Type` del objeto o por extensión; `NoSuchKey` → 404. En modo filesystem: comportamiento actual (`MEDIA_ROOT` / `LEGACY_MEDIA_ROOT`, con guarda anti-traversal existente).
- `addImage` (admin): genera `uploads/<uuid>.<ext>`; en S3 hace `PutObject` y después la transacción BD existente (flags de portada + INSERT); si la BD falla, borra el objeto (compensación) para no dejar huérfanos. En filesystem: flujo actual intacto.
- `deleteImage` (admin): borra fila siempre; borra objeto **solo si hay `storage_key`** (foto nueva). Una legacy solo se desvincula, como hoy.
- `serializeImage` no cambia: sigue devolviendo `url: /api/v1/media/<id>`. El frontal (`/api/v1` mismo origen) no se entera de MinIO.
- Dependencia: `@aws-sdk/client-s3` (modular v3) en `ideal-casa-backend`. Lockfile actualizado en el mismo commit. Sin esa dependencia o sin env S3, nada cambia en local.

## 3. MinIO interno y bucket (HU-005/HU-007)

- Servicio `minio` (imagen fijada por digest en CONSTRUCTION; comando `server /data --console-address ":9001"`), **sin `ports` ni etiquetas Traefik**, solo en `ideal-casa-dev`. Volumen `minio-data:/data`. Credenciales raíz solo en env Dokploy.
- Servicio `minio-init` (imagen `minio/mc`): alias al endpoint interno y `mb --ignore-existing local/ideal-casa-media`, con política anónima `none` (bucket privado). Corre antes de backend/subida y termina; no publica nada.
- Subida de fotos (HU-007): trabajo único con el cliente `mc` (o script S3 equivalente) montando en solo lectura el subconjunto local de fotos referenciadas que el ejecutor haya preparado fuera de Git (~7.144 ficheros, ~791 MB, conservando `img/p/...`), espejado al bucket. Verificación: conteo de objetos = 7.144, lista de las 10 referencias sin archivo, y muestra `GET /api/v1/media/:id` = 200 `image/jpeg`.
- El endpoint `http://minio:9000` solo lo resuelven contenedores de `ideal-casa-dev` (backend e init). El navegador y el JS de Angular **no** pueden llegar a MinIO: ejecutan fuera del Docker del VPS; por eso sirve el backend (DEC-005). El nginx de cada frontal tampoco necesita hablar con MinIO.

## 4. Frontales: BACKEND_URL y protección del admin (HU-003/HU-009/HU-010)

**BACKEND_URL (ambos frontales).** Hoy `nginx.conf` hace `proxy_pass http://backend:3000`. Pasa a plantilla `/etc/nginx/templates/default.conf.template` procesada por el entrypoint oficial de la imagen `nginx` (`envsubst` con `NGINX_ENVSUBST_FILTER=BACKEND_URL`):

```nginx
resolver 127.0.0.11 valid=30s;
location /api/ {
    set $backend_url ${BACKEND_URL};
    proxy_pass $backend_url;
    # ... mismas cabeceras X-Forwarded-* actuales
}
```

- Defecto en imagen/compose interno: `BACKEND_URL=http://backend:3000` (standalone y compose único siguen funcionando).
- En Dokploy dev: `BACKEND_URL` = esquema+host temporales del backend verificados en E2 (E5). El `resolver` Docker resuelve tanto el nombre interno como el host temporal público; `proxy_pass` con variable conserva la URI `/api/v1/...` porque no lleva parte URI.
- **Local intacto:** el desarrollo con `ng serve` usa `proxy.conf.json` → `127.0.0.1:3020`; la plantilla no interviene. Regresión local obligatoria en HU-011.

**Público sin bypass:** su nginx añade `location /api/v1/admin/ { return 404; }` antes del proxy genérico, para que por el host público no se alcancen rutas admin.

**Admin con basic auth sin bypass (DEC-003).** Una credencial dev: usuario en claro (`ADMIN_BASICAUTH_USER`) y hash bcrypt en `ADMIN_BASICAUTH_HASH`, solo en el env de Dokploy (en el compose, los `$` del hash se escapan como `$$` para la interpolación). Tres cerrojos:

1. **UI admin:** middleware basic auth de Traefik sobre el router del dominio temporal del admin (o `auth_basic` del nginx del admin si la API de Dokploy no expusiera el middleware en apps Docker; se elige en CONSTRUCTION lo que Dokploy permita y se evidencia el 401).
2. **API admin por el backend:** el stack de backend define dos routers Traefik sobre el mismo servicio: público `Host(backend) && !PathPrefix(/api/v1/admin)` sin auth, y admin `Host(backend) && PathPrefix(/api/v1/admin)` con el middleware basic auth.
3. **API admin por el frontal público:** 404 en su nginx (arriba). Así, llamar a `/api/v1/admin/*` con o sin host público exige la credencial; las rutas públicas (lectura catálogo/fotos) siguen abiertas en dev por DEC-001.

Swagger (`/docs`) no se enruta en ningún nginx (como hoy).

## 5. Siembras fuera de Git (HU-006/HU-007, DEC-004)

Ni la BD ni las fotos entran en ningún repo (públicos) ni en imágenes.

- **BD (rectificado por DEC-006, §10):** servicio MySQL dedicado en Dokploy; la semilla SQLite actual se convierte (HU-013) y se carga **una sola vez** (HU-006). El staging temporal del host se retira tras verificar. Refresco posterior: manual (nuevo volcado convertido + recarga controlada), nunca automático en cada despliegue. Verificación E3: conteos 447 / 7.154 contra el MySQL y persistencia tras redespliegue (HU-012).
- **Fotos:** subconjunto local `img/p/...` de las referencias presentes, espejado al bucket con `mc` desde un trabajo único con ese directorio montado en solo lectura. Nada de esto se commitea.

## 6. Publicación Git (ruta A, HU-004)

- **Backend** (repo existente): Dockerfile actual sin commitear + adaptación S3 + lockfile + `deploy/docker-compose.dev.yml` del stack de datos/backend (db-init/minio/minio-init/backend). Este compose es el que Dokploy despliega primero desde Git.
- **Frontal público** (repo existente): sus cambios actuales sin commitear + Dockerfile/nginx con plantilla `BACKEND_URL` y bloqueo `/api/v1/admin/`.
- **Admin** (repo nuevo): primer commit con la app actual + Dockerfile/nginx `BACKEND_URL`.
- **Dokploy** construye cada servicio desde su repo (compose backend / apps Docker frontales) con GitHub conectado; se verifica contra qué commit construye cada uno (E0). `.env`, BD y fotos quedan fuera de Git (`.gitignore`).

## 7. Despliegue y evidencia por fase (HU-008…HU-012)

Orden y evidencias ya fijados en el intent (E0-E8): commits visibles (E0) → backend+MinIO done/healthy sin puertos directos (E1) → URL temporal backend 200 con datos (E2) → BD sembrada/persistente (E3) → bucket con 7.144 objetos y portada 200 (E4) → frontales con `BACKEND_URL` = URL de E2 y pipelines correctos (E5) → frontales con datos y fotos, capturas + vídeo final (E6) → sin bypass/401 según DEC-003 y `/docs` cerrado (E7) → redespliegue que mantiene BD+bucket y rollback en `deploy/README.md` (E8). Además, regresión local sin variables S3/`BACKEND_URL` (HU-011).

Rollback: redesplegar el commit anterior de cada servicio desde Dokploy; BD y bucket no se tocan (volúmenes persistentes). Si el rollback exige datos, se restaura por el refresco manual de BD / re-espejado de fotos documentados.

## 8. Riesgos y puntos a verificar en CONSTRUCTION

- RISK-001 (Git incompleto): mitigado por HU-004 con los tres repos + compose backend en el repo backend.
- RISK-008 (regresión local): mitigado por diseño (S3/`BACKEND_URL` opcionales con defaults actuales) y evidencia HU-011.
- RISK-003 (fotos): si el endpoint S3/credenciales fallan, E4 lo detecta antes de desplegar frontales.
- RISK-004 (admin): los tres cerrojos de la sección 4; cualquier bypass detectado en E7 bloquea el cierre.
- A verificar al ejecutar (no inventado aquí): nombres exactos de endpoints de la API de Dokploy para crear proyecto/entorno/servicios/dominios y para adjuntar basic auth a una app Docker; host concreto que Dokploy asigne como temporal y su esquema (http/https); canal de depósito de semillas en el host. Si alguno no fuera posible por API, se registra `BLOCKED` con la opción viable (p. ej. alta del dominio desde la UI por el usuario) en vez de simularlo.

## 9. Qué no cambia

Ni rutas ni payloads de la API, ni `serializeImage`, ni el Angular de ambos frontales, ni el arranque local documentado (backend con `LEGACY_MEDIA_ROOT` en `127.0.0.1:3020`, frontales con proxy dev). El motor en dev pasa a ser el MySQL dedicado de Dokploy (DEC-006); SQLite sigue siendo el motor local por defecto. Producción y dominio propio quedan fuera de este intent.

## 10. Rectificación DEC-006 (2026-12-13): SQL como fuerteguagua y fotos dentro de Dokploy

El usuario pide volver atrás solo para rectificar lo necesario. El motor no permite retroceder de fase (`transition` solo avanza a la siguiente y `adopt` no es repetible; verificado en `aidlc/engine/intent-engine.mjs`), así que la rectificación se registra como **DEC-006** (resolución del usuario en terminal) y se aplica en CONSTRUCTION sin nada desplegado que deshacer. Sustituye a DEC-004 en lo que afecta al motor y al lugar de la BD; DEC-005 se mantiene (MinIO privado vía backend).

**Verificado en Dokploy (API/`docker volume ls`, sin secretos):**

| Aspecto | fuerteguagua (observado) | Ideal Casa tras DEC-006 |
|---|---|---|
| BD | Servicio MySQL `bd`, imagen `mysql:8`, estado `done`; volumen de datos `<appName>-data` propio del servicio | Servicio MySQL `mysql:8` en el proyecto `ideal-casa`, creado por API (`mysql.create`: nombre, BD, usuario, contraseña solo en Dokploy) y desplegado (`mysql.deploy`) |
| Conexión | Backend con `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME`; `DB_HOST` = IP pública y puerto externo 3306 | Mismas variables `DB_*` en el env Dokploy del backend; host = servicio MySQL por la red interna `dokploy-network` (el 3306 externo ya lo ocupa fuerteguagua; la resolución por `appName` se evidencia en E1 y, si fallara, se usa `saveExternalPort` con un puerto libre) |
| Fotos | — (sin mounts en su app) | MinIO en el compose con volumen nombrado `minio-data` gestionado por Dokploy; bucket `ideal-casa-media` privado dentro |
| Persistencia | Volúmenes Docker nombrados + `volumeBackups` de Dokploy | Igual: `minio-data` y el volumen del MySQL son objetos de Dokploy, con backup/restauración por la propia Dokploy |

**Elección de almacenamiento de fotos.** Entre las alternativas valoradas (Immich, MinIO, Garage, Nextcloud, PhotoPrism, File Browser), se elige **MinIO**: es el S3 sencillo para aplicaciones, ya está construido y probado en el backend (HU-001/HU-002, sin cambios), y guarda sus datos en el volumen `minio-data` de Dokploy. Immich/PhotoPrism organizan fotos personales pero no sirven el catálogo por la API de la app; Nextcloud pesa mucho más de lo necesario; File Browser es gestión manual sin S3 para la aplicación; Garage sería válido, pero es nuevo aquí sin ventaja frente a lo ya construido. «Dentro de Dokploy» significa que proyecto, servicio MySQL, stack compose y volúmenes se crean y se ven en Dokploy, y que la topología final **no depende de rutas del host**: `/opt/ideal-casa` queda como staging temporal de carga y se borra tras verificar E3/E4.

**Rectificación 2 (CONSTRUCTION): el servidor S3 pasa a Garage.** Al desplegar se comprobó que las imágenes oficiales de MinIO ya no son pullables anónimamente (en el VPS: `docker pull minio/minio` y `minio/mc` → *pull access denied*; `quay.io/minio/minio` → 401; `dl.min.io` → 410 Gone). El despliegue 1 falló por eso. Se mantiene todo lo demás de DEC-005/DEC-006 (bucket privado `ideal-casa-media` dentro de Dokploy, servido por el backend vía `/api/v1/media/:id`, sin tocar el código S3 de HU-001/HU-002) y solo cambia el servidor: **Garage v2.6.0** (`dxflrs/garage`, fijado por digest) en modo `--single-node --default-bucket`, configuración `deploy/garage.toml` sin secretos (RPC secret y credenciales por defecto desde el env de Dokploy), región S3 `garage`, path-style, volumen `garage-data` gestionado por Dokploy y endpoint interno `http://garage:3900`. El bucket lo crea/verifica `s3-init` y el espejo inicial lo hace `photos-init` (Node + AWS SDK dentro del stack, en el repo backend `d27f1c0`). Probado antes del compose real en el VPS con credenciales dummy: arranque single-node, anónimo 403 y Put/Get/Head/List/Delete firmados OK.

**Portabilidad a otro VPS.** Lo que hay que replicar fuera de Git son solo objetos de Dokploy: proyecto `ideal-casa`, servicio MySQL (mismos parámetros, contraseña nueva en su env), stack desde el compose de Git y los datos (volcado MySQL y espejo del bucket, o restauración de los volúmenes/`volumeBackups`). Sin rutas del host, el traslado no exige rehacer rutas ni bind mounts.

**Rectificación de lo construido.**

- Se mantiene: adaptación S3 del backend (HU-001/HU-002 HECHA), nginx `BACKEND_URL` (HU-003), Dockerfiles y lo publicado en HU-004/E0. Las nuevas versiones de código (migración BD y compose v2) exigirán nuevo E0 antes de desplegar.
- Cambia: desaparecen `db-init`, el volumen `db-data` y la siembra SQLite en dev. Nueva **HU-013**: rama MySQL async (`mysql2`) activada solo por `DB_*`, SQLite intacto en local, y script de conversión SQLite→MySQL verificado por conteos. **HU-006** pasa a ser alta del servicio MySQL + carga única migrada (447/7.154, E3). **HU-007**: espejo al bucket desde un servicio init dentro del stack, con retirada de `/opt`.
- A verificar en el despliegue (no se da por hecho): alta/despliegue del MySQL por API y su `appName`; resolución interna del backend a ese host en `dokploy-network`; mecanismo de la subida inicial dentro del stack (init con montaje temporal del staging, retirado después).
