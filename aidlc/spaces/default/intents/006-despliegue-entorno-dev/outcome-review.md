# Revisión de resultados — Intent 006 (despliegue entorno DEV)

## Resultado

Ideal Casa queda desplegada en el VPS (Dokploy) como entorno **DEV** con dominios temporales, siguiendo el orden obligatorio backend+BD+fotos primero y frontales después:

- **MySQL dedicado** en Dokploy (patrón fuerteguagua, `mysql:8`, DEC-006) sembrado una sola vez desde la SQLite local con `convert-sqlite-to-mysql.py`; la SQLite sigue siendo el origen local por defecto.
- **Fotos en S3 interno**: bucket privado `ideal-casa-media` servido por Garage single-node (sin puertos públicos) en el volumen `garage-data`; el backend sirve `/api/v1/media/:id` desde S3 cuando `MEDIA_S3_ENDPOINT` está definido y desde filesystem en local.
- **Backend** NestJS desde Git (compose `deploy/docker-compose.dev.yml`), *healthy* tras cada redespliegue, con `/api/v1/admin/*` protegido también por su URL pública (basic auth en Traefik, DEC-003) y `/docs` cerrado en producción.
- **Frontales** desplegados como apps separadas de Dokploy (público y admin) con `BACKEND_URL` interno al contenedor backend en `dokploy-network`; el público bloquea `/api/v1/admin/` con 404 y el admin solo se sirve tras basic auth.
- **Persistencia verificada**: un redespliegue sin el init temporal de fotos mantuvo conteos y objetos; el staging `/opt/ideal-casa` del host se borró y `photos-init` se retiró del compose (commit backend `d2500a8`). Operación y rollback documentados en `deploy/README.md` («Estado DEV desplegado»).

Confirmado por el usuario en este intent: dominios temporales para DEV (DEC-001), ruta A desde Git por API (DEC-002), admin protegido con basic auth en Traefik (DEC-003), siembra manual única sin refresco automático (DEC-004, rectificado en alcance por DEC-006), bucket privado servido por el backend (DEC-005) y rectificación DEC-006 (MySQL dedicado + fotos en S3 dentro de Dokploy, migración única SQLite→MySQL).

## Métricas disponibles (observadas, no estimadas)

- Datos sembrados en MySQL: **447** propiedades y **7.154** referencias de imagen en la carga inicial; categorías **81**. En el smoke de BUSINESS_VALIDATION (2026-12-13) el DEV respondía **442** inmuebles activos en el frontal público y **448** totales en admin (un inmueble más que en la siembra, creado tras el despliegue), con detalle de la propiedad 1 mostrando 26 imágenes.
- Fotos: **7.144** objetos `img/` en el bucket (log del último `photos-init`); **10** referencias sin archivo, preexistentes y listadas en `audit.md`. Muestras `media/1`, `media/3119`, `media/7147` en 200 `image/jpeg`.
- Evidencia visual: listado y detalle del frontal público, panel admin, resumen de red (68 llamadas `/api/v1/*` en 200 contra el host DEV en la captura exportada) y `video-final.mp4` (9,9 s, del listado al detalle), todo en `visual-evidence/`.
- Calidad (TECHNICAL_REVIEW): 121 funciones analizadas en 6 ficheros, 3 ALTA y 5 ATENCIÓN (complejidad máxima 29, preexistente en `api.service.ts`); 9 hallazgos Q-006-01…09 en `quality-review.json`; `npm run build` OK y suite del motor 24/24.
- Criterios: **E0–E8 en PASS** en `traceability.json`; backlog HU-001…HU-013 y EP-01…EP-04 en HECHA; gates de las 8 fases en PASS; `validate` PASS (con un WARN conocido y no bloqueante sobre el texto de la pregunta DEC-006 en `intent.md`, distinto del registrado en decisiones).

## Lecciones aprendidas

1. **Traefik/Dokploy puede saltarse una protección sin avisar**: un dominio duplicado sin middleware para el mismo Host+Path resolvía por longitud de regla y dejaba `/api/v1/admin` abierto por la URL pública del backend. La corrección exigió middleware `@file` (cross-provider), prioridad 1000 y `service` explícito — y sobre todo probar el 401 **desde fuera por la URL del backend**, no solo por el dominio del admin.
2. **Dentro de Docker, la URL pública no vale como `BACKEND_URL`**: apuntar el nginx de los frontales al host temporal público dio 502 (resolución/hairpin). Lo correcto es el nombre interno del contenedor en `dokploy-network`; la URL pública se reserva para verificar desde fuera (E2).
3. **Las imágenes oficiales de MinIO dejaron de ser pullables anónimamente** (dic-2026): se sustituyó solo el servidor S3 por Garage fijado por digest, manteniendo intacto el contrato S3 del backend ya probado en local.
4. **Migración SQLite→MySQL con sorpresas propias**: `allowPublicKeyRetrieval` para `caching_sha2_password` sin TLS (aceptable solo en red interna), límite InnoDB de 3072 bytes que obligó a `VARCHAR(191)` en columnas indexadas (ERROR 1071), y la columna `key` que MySQL exige entrecomillada.
5. **Evidencia de navegador con límites**: Chrome bloquea credenciales embebidas en la URL y las capturas CDP no incluyen el panel DevTools. Solución sin exponer secretos: proxy local temporal que lee `deploy/.env` y añade el `Authorization` para la captura del admin, y exportación real de la red del navegador (`.txt`) con resumen rotulado (`.png`) en lugar de fingir una captura del panel.
6. **Aprobaciones en terminal interactivo**: el usuario escribió cada frase `APPROVE …` en su propio Terminal y pasó el `approvalId` por el chat; el asistente nunca aprobó en su nombre. Ese patrón funcionó sin procesos colgados en todo el intent.

## Pendientes / posibles intents de seguimiento

- **Dominio propio + DNS + HTTPS**: sustituir los dominios temporales `*.traefik.me`, actualizar el Host fijado en las labels Traefik del compose y redesplegar. Fuera del alcance DEV (DEC-001).
- **Autenticación real del admin**: hoy la protección es basic auth de Traefik en el borde; los endpoints `/api/v1/admin/*` del backend siguen sin autenticación propia. Imprescindible antes de cualquier entorno público/producción.
- **Suite de tests del backend**: `npm test` ya fallaba antes de este intent (documentado en `audit.md`); quedó fuera y sigue pendiente.
- **Deuda de complejidad**: las funciones ALTA de `api.service.ts` (`buildWhere`, `normalizePropertyInput`, `normalizeFilter`) son preexistentes y se recomiendan como refactor en un intent acotado (Q-006-01).
- **Resiliencia/backup**: Garage single-node y MySQL de un solo volumen, sin alta disponibilidad; el procedimiento de restauración está documentado en `deploy/README.md`, pero no se ha hecho un simulacro de restauración en otro VPS. Las **10 referencias sin archivo** de foto siguen sin imagen mientras no aparezca la fuente legacy.

## Cierre

Con el gate `outcome-review` en PASS y esta revisión registrada, el intent se cierra con la aprobación `intent-complete` del usuario en su terminal interactivo. Sin decisiones bloqueantes abiertas.
