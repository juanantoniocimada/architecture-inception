# Informe de construcción — Backend Ideal Casa

Fecha: 2026-12-10. Intent 002, fase CONSTRUCTION.

## Resultado

Se implementó una API REST NestJS conectada a la SQLite de destino existente. El proceso de arranque abre la base con `fileMustExist`; no crea ni vuelve a migrar la base. Se conservó su contenido y la base de origen PrestaShop no se modificó.

- `ideal-casa-backend/src/database/database.module.ts`: proveedor SQLite configurable.
- `ideal-casa-backend/src/api/api.module.ts`, `api.controller.ts`, `api.service.ts` y `api.dto.ts`: endpoints, lógica, consultas parametrizadas, validación, filtros, carga y manejo de imágenes.
- `ideal-casa-backend/API.md`: rutas y configuración local.
- `ideal-casa-database/schema.sql`: esquema de creación actualizado para reflejar las columnas y tablas aditivas aprobadas.
- `ideal-casa-database/scripts/migrations/001_backend_catalog.sql`: migración ejecutada sobre la base destino preexistente, con copia de seguridad previa en `data/ideal-casa.pre-001_backend_catalog-20261210-153932.sqlite`.

## Comprobaciones observadas

- `npm run build`: correcto.
- API iniciada localmente en `127.0.0.1:3018`.
- `GET /api/v1/properties/308`: HTTP 200; devuelve `id=308`, referencia `13302`, `operation=null`, categoría, 4 características y 19 imágenes.
- `GET /api/v1/properties?reference=13302`: HTTP 200; una coincidencia, paginación `page=1`, `pageSize=24`, `total=1`.
- `GET /api/v1/filters`: HTTP 200.
- `GET /api/v1/media/6404`: HTTP 200, `Content-Type: image/jpeg`. La ruta relativa se resolvió dentro de `/Users/juanantonioduranramirez/Documents/ideal-casa/ideal-casa-source`; el archivo de origen se leyó, no se cambió.
- `GET /api/v1/properties/272`: HTTP 404 porque está inactivo.
- `GET /api/v1/admin/properties/272`: HTTP 200; el admin puede consultar inmuebles inactivos.

La ficha de referencia está disponible en [properties/308](http://127.0.0.1:3018/api/v1/properties/308).

## Límites operativos

- El backend escucha solo en `127.0.0.1`; los endpoints `/admin` no tienen autenticación y no deben exponerse por proxy público.
- Para servir rutas de fotos legacy debe configurarse `LEGACY_MEDIA_ROOT` al directorio montado de `ideal-casa-source`. Las subidas nuevas usan `MEDIA_ROOT`; Dokploy podrá montar ahí el volumen Docker persistente cuando se despliegue.
- No se ejecutó una suite de tests automatizados. La verificación realizada fue compilación y consultas HTTP de lectura. No se hicieron escrituras de prueba sobre la base real.
- La configuración final de despliegue, volumen persistente y origen CORS del frontend queda pendiente del despliegue; no bloquea la API local.
