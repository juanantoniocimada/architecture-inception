# Auditoría

## Peticiones confirmadas por el usuario (2026-12-20)

- Buscar en la BD legacy o en la carpeta del legacy la URL específica del admin.
- Analizar en el legacy todo el tratamiento del SEO: sitemaps, `robots.txt`,
  metadatos, canonical y elementos relacionados.
- Todo intent que vaya a tocar la base de datos debe tocar también
  `ideal-casa-database/scripts/migrate.py`.

Los mensajes exactos están registrados más abajo con `record-message`. La
inspección preliminar de solo lectura está resumida en `intent.md`; el análisis
completo sigue pendiente. No se han marcado gates ni avanzado fases.

## Hallazgo: URL del admin legacy (2026-12-20)

- Observado: `http://www.ideal-casa.es/ide-ad_m12_al00/` es la ruta base del
  backoffice legacy. Procedencia: actividad de `AdminProducts`/`AdminHome` en
  `ps_pagenotfound` (SQL líneas 1962055, 1967046 y 1982623) y ruta absoluta en
  plantillas compiladas de Smarty (`cache/smarty/compile/78/36/2f/…:2,9`).
- Descartado como admin real: `/SOS-Admin-Help` y los probes `/admin123`,
  `/administrator` y `/admin0`…`/admin23`, que aparecen como 404 o con
  referers de spam.
- No se han copiado tokens ni credenciales presentes en las URL del volcado.
- No se ha comprobado que la URL siga activa; el hallazgo procede de la copia
  legacy y no decide su migración.

## Eventos del motor determinista

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-19T22:47:52.339Z`

### Mensaje — user — 2026-12-19T22:47:52.597Z
> Recuperar y garantizar los metadatos SEO de Ideal Casa: revisar primero la base de datos nueva y consultar la base legacy de PrestaShop solo si faltan datos o relaciones, sin analizar ni modificar las URLs.

### Mensaje — user — 2026-12-20T10:09:38.083Z
> el admin del legacy tiene una url muy especifica : buscar en la bd legacy cual era esa url o en el folder del legacy (intent seo)

### Mensaje — user — 2026-12-20T10:09:38.331Z
> analizar en el legacy todo el tratamiento del seo, sitemaps, robots txt etc , intent del seo

### Mensaje — user — 2026-12-20T10:09:38.580Z
> todos los intents que vayan a tocar la base de datos deben tocar el script que pasaba la bd legacy a la nueva

### Mensaje — assistant — 2026-12-20T10:11:18.061Z
> Hallazgo verificado: la ruta base del backoffice legacy es http://www.ideal-casa.es/ide-ad_m12_al00/, respaldada por actividad de AdminProducts/AdminHome en ps_pagenotfound y por la ruta absoluta en plantillas compiladas de Smarty; /SOS-Admin-Help y /admin123, /administrator, /admin0../admin23 son 404 o spam. Tokens omitidos; no se comprobó que siga activa.
