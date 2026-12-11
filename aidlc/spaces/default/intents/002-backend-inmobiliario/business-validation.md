# Validación de negocio — Backend Ideal Casa

Intent 002 · 2026-12-10 · Resultado: PASS

Las verificaciones HTTP de solo lectura se hicieron sobre el backend local conectado a la SQLite de destino existente. Las operaciones de escritura de la API se probaron únicamente contra una copia temporal de la SQLite (`/tmp/ideal-casa-validation.sqlite`); no se escribieron datos de prueba en la base real ni en PrestaShop.

## Resultados observados

| Criterio | Resultado observado | Evidencia |
|---|---|---|
| GET de categorías, filtros, secciones, búsqueda/listado y detalle | HTTP 200 para `/categories`, `/filters`, `/home`, búsqueda por ref. 13302 y detalle `/properties/308`. El lookup `/properties/by-slug/venta-piso-ronda-13302` también devuelve HTTP 200. | `GET` local, 2026-12-10 |
| Cobertura de filtros | `/filters` publica `bedrooms`, `bathrooms`, `elevator` y `pool`, con tipo y operadores. La cobertura de origen se documenta en `filter-coverage.md`. | `GET /filters`; `filter-coverage.md` |
| Filtros combinados en listados y secciones | `locality=Ronda` combinado con `filters[bedrooms]=3` devuelve HTTP 200 y 134 resultados. Una sección temporal publicada con criterios `propertyType=piso`, `locality=Ronda`, `bedrooms=3` devolvió 12 inmuebles en `/home`. | Consulta HTTP; prueba de sección sobre copia temporal |
| Gestión de secciones desde admin | En la copia temporal, crear sección devolvió HTTP 201; editarla y retirarla devolvió HTTP 200. Otra sección publicada mostró los resultados filtrados y luego se retiró. | Prueba de API admin sobre copia temporal |
| Datos, paginación y ordenación | La búsqueda por referencia devuelve `total=1`, `page=1`, `pageCount=1`. La lista completa informa 441 activos y 89 páginas con tamaño 5. Con orden ascendente de precio, las páginas 59–61 avanzan de `[0,0,0,0,320]` a `[330,350,350,350,350]` y `[350,350,350,350,350]`. | Consultas HTTP de solo lectura |
| Inmueble de referencia 13302 | `/properties/308` devuelve `id=308`, `reference=13302`, una categoría, cuatro características y 19 imágenes. El slug de origen sin sufijo `.html` resuelve al mismo registro. La trazabilidad legacy `ps_product.id_product=456` → `properties.id=308` está en la evidencia de migración. | Endpoint; `web-reference-analysis.md`; `audit.md` |
| Contraste visual web ↔ API | Playwright abrió la ficha pública de la ref. 13302 (HTTP 200) y después `GET /api/v1/properties/308` (HTTP 200); la respuesta coincide en referencia e ID destino y contiene las 19 imágenes relacionadas. Se guardó vídeo de la sesión y una captura de cada página. | `aidlc/artifacts/visual-check/002/13302-endpoint-regression.webm`; `13302-ficha-publica.png`; `13302-endpoint-properties-308.png` |
| Superficies y cambios de esquema | Las decisiones de superficies y del catálogo de filtros se recogen en el diseño aprobado y las decisiones resueltas antes de CONSTRUCTION. Las superficies se mantienen nulas cuando el origen no da una etiqueta explícita. | `technical-design.md`; `decisions.json`; `filter-coverage.md` |

## Observación visible en la evidencia

La ficha pública muestra «Piso de 90 M²», mientras que la respuesta del endpoint mantiene `builtAreaM2: null` y conserva ese texto en `shortDescriptionOriginal`. La asociación web/API de la ref. 13302 quedó verificada; la evidencia también deja visible esta diferencia de normalización. No se modificaron los datos durante la captura.

## Incidencia corregida durante la validación

La primera consulta combinada de dormitorios devolvió HTTP 400 aunque el filtro aparecía en `/filters`. `listFilters()` omitía `isFilterable` en el objeto interno, por lo que `buildWhere()` consideraba no disponible cada filtro dinámico. Se incluyó ese atributo en la definición devuelta y se recompiló el backend. La misma consulta devuelve ahora HTTP 200 y 134 resultados en el backend de 3018; el endpoint 308 sigue devolviendo la ficha y sus 19 imágenes.

Las escrituras de secciones y definiciones de filtro se comprobaron sobre la copia temporal de la base; sus datos de prueba no afectan al catálogo operativo.
