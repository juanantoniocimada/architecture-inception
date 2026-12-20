# Intent 011 — Metadatos SEO de la aplicación

> **Áreas:** Base de datos, Backend, Admin, Frontend y SEO
> **Vídeo final obligatorio:** false

## 1. Intención

Recuperar y garantizar los metadatos SEO de Ideal Casa siguiendo una prioridad
estricta: revisar primero la base de datos nueva y consultar la base legacy de
PrestaShop únicamente cuando falten datos o relaciones.

## 2. Contexto

### Orden de análisis confirmado

1. Revisar la base de datos nueva.
2. Comprobar si contiene `meta_title`, `meta_description`,
   `meta_keywords`, títulos y descripciones.
3. Verificar la conexión de esos campos con la API, el admin y el SSR.
4. Consultar la base legacy solo para los faltantes.
5. Mapear únicamente los datos legacy que no existan correctamente en la base
   nueva.

### Confirmado por el usuario (2026-12-20)

- Buscar en la base de datos legacy o en la carpeta del legacy cuál era la URL
  específica del admin de Ideal Casa.
- Analizar en el legacy todo el tratamiento del SEO: metadatos, sitemaps,
  `robots.txt`, canonical y elementos relacionados.
- Si este intent modifica la base de datos, el cambio debe incorporarse también
  a `ideal-casa-database/scripts/migrate.py`, el script que pasa la base legacy a
  la nueva.

### Observaciones preliminares del legacy (inspección de solo lectura)

El análisis completo está pendiente; estas son pistas verificadas, no
conclusiones:

- `ps_meta` y `ps_meta_lang` contienen cuatro páginas (`404`, `contact`, `index`,
  `search`) con `title`, `description`, `keywords` y `url_rewrite`.
- `ps_product_lang` y `ps_category_lang` definen `meta_title`,
  `meta_description` y `meta_keywords`.
- `ps_configuration` incluye `PS_CANONICAL_REDIRECT` con valor `1`.
- `ps_gsitemap_sitemap` referencia `1_es_0_sitemap.xml`.
- En la copia local `ideal-casa-source/` no se han encontrado `robots.txt` ni
  `sitemap.xml`; sí aparece una plantilla compilada de sitemap en
  `cache/smarty/compile/` y textos de administración sobre la generación de
  `robots.txt`.
- `admin/themes/default/template/header.tpl` incluye
  `<meta name="robots" content="NOFOLLOW, NOINDEX" />`.

### URL del admin legacy (hallazgo verificado el 2026-12-20)

Ruta base del backoffice legacy: `http://www.ideal-casa.es/ide-ad_m12_al00/`
(directorio de administración renombrado `ide-ad_m12_al00`).

Evidencia observada:

- `ps_pagenotfound` registra actividad real del backoffice bajo esa ruta, con
  controladores `AdminProducts` y `AdminHome` y referers internos del mismo
  panel: líneas 1962055, 1967046 y 1982623 de
  `ideal-casa-database-source/chicoind_ideal.sql` (los tokens se omiten).
- Las plantillas compiladas de Smarty contienen la ruta absoluta de despliegue
  `.../ideal-casa.es/public_html/ide-ad_m12_al00/themes/...`, por ejemplo
  `ideal-casa-source/cache/smarty/compile/78/36/2f/78362f4ce9ab8d53635dc44783ef961361ea7452.file.input_text_lang.tpl.php:2,9`.
- El dominio `www.ideal-casa.es` consta en `ps_shop_url` y en
  `ps_configuration` (`PS_SHOP_DOMAIN` / `PS_SHOP_DOMAIN_SSL`).

No se consideran la URL del admin: `/SOS-Admin-Help` (aparece en
`ps_connections_source` y `ps_pagenotfound` con referers de spam) ni los probes
`/admin123`, `/administrator`, `/admin0`…`/admin23` registrados como 404. La
carpeta genérica `ideal-casa-source/admin/` tampoco prueba el nombre
desplegado. Este hallazgo es observación de la fuente, no una decisión de
migración ni una comprobación de que la URL siga activa hoy.

### Alcance SEO

Los metadatos deben aplicarse, usando las URLs ya existentes, a:

- Categorías.
- Inmuebles.
- Portada.
- Páginas informativas.

La salida SSR debe poder generar:

- `<title>`.
- `meta description`.
- `meta keywords`, si se decide conservarlas.
- canonical.

## 3. Resultado esperado

Cada tipo de página utiliza los metadatos disponibles en la base nueva. Los
valores ausentes se recuperan de legacy solo cuando sea necesario y quedan
documentados junto con su origen.

## 4. Alcance

### Dentro del alcance

- Auditoría de campos SEO en la base nueva.
- Auditoría de API, admin y SSR.
- Localización de la URL específica del admin legacy en la BD o en la carpeta
  legacy.
- Análisis del tratamiento SEO del legacy: metadatos, sitemaps, `robots.txt` y
  canonical.
- Consulta selectiva de la base legacy para datos faltantes.
- Mapeo legacy → modelo actual solo para faltantes.
- Persistencia y exposición de los metadatos necesarios.
- Renderizado SSR de title, description, keywords y canonical.
- Documentación de datos ya migrados, datos faltantes y datos recuperados.

### Fuera del alcance

- Analizar o modificar las URLs de la aplicación nueva; la búsqueda de la URL
  del admin legacy es solo investigación de la fuente.
- Cambiar DNS o correo.
- Duplicar datos ya correctos en la base nueva.
- Inventar metadatos.
- Ejecutar la migración final de producción.

## 5. Criterios de aceptación

- Se documenta qué campos SEO existen ya en la base nueva.
- Se verifica si están conectados a API, admin y SSR.
- La base legacy solo se consulta para faltantes demostrados.
- Cada valor recuperado desde legacy tiene evidencia de origen.
- No se duplican valores existentes correctamente.
- Categorías, inmuebles, portada y páginas informativas generan metadatos SSR.
- Se generan correctamente `<title>`, description y canonical.
- `meta_keywords` solo se conserva si la decisión y evidencia lo justifican.
- Las discrepancias quedan documentadas.
- Las URLs existentes no se analizan ni modifican.

## 6. Evidencias necesarias

- Inventario de campos SEO de la base nueva.
- Evidencia de su uso en API, admin y SSR.
- Relación de faltantes detectados.
- Consultas y correspondencias legacy usadas para cubrir faltantes.
- HTML SSR de páginas representativas.
- Informe de datos ya migrados frente a datos recuperados.
- URL del admin legacy documentada con procedencia (BD y caché compilada) y
  distinción entre evidencia real y registros de 404.
- Inventario del tratamiento SEO legacy: metadatos, sitemaps, `robots.txt` y
  canonical.
- Evidencia de que cualquier cambio de BD queda reflejado en
  `ideal-casa-database/scripts/migrate.py`.

## 7. Restricciones

- No inventar metadatos ni relaciones.
- No consultar legacy innecesariamente; las consultas nuevas acordadas son la
  URL del admin y el tratamiento SEO.
- No modificar URLs.
- No modificar la base de datos sin reflejar el cambio en
  `ideal-casa-database/scripts/migrate.py`.
- Separar hechos confirmados, observaciones, pendientes y bloqueos.
