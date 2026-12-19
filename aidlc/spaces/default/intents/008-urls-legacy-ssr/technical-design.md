# Diseño técnico — URLs legacy y SSR

Estado: propuesta en DESIGN. No implementa ni despliega.

## 1. Principios

- Conservar rutas públicas observadas; cambiar solo el dominio.
- No modificar datos fuente ni slugs. Las resoluciones de duplicados se aplican
  en lógica de lectura con correspondencias explícitas.
- Respuestas HTTP y HTML deben reflejar el estado real: válido, no disponible,
  redirección o 404.
- SSR debe renderizar contenido y metadatos iniciales; las APIs de navegador no
  se usan durante el renderizado en servidor.

## 2. Inventario y correspondencias

- Fuente de inventario: `legacy-url-inventory.json` (cuando termine el script en
  segundo plano) + hallazgos manuales en `live-url-findings.md`.
- Duplicados (DEC-004): mapa fijo de slug a ID local público:
  `alquilar-apartamento-ronda-14240->393`, `alquilar-casa-ronda-13761->4`,
  `alquilar-casa-ronda-14268->405`, `alquilar-chalet-ronda-14056->304`,
  `alquilar-chalet-ronda-14242->394`. Los otros IDs quedan en BD sin URL pública
  nueva.
- Inactivos (DEC-003): mostrar ficha como no disponible, excluir de listados.
  La ficha conserva la URL si forma parte del inventario acordado; estado HTTP
  final se fijará en implementación (200 con contenido no disponible o 410/404
  según política SEO acordada) — pendiente de confirmar en revisión técnica.
- Cuenta/carrito (DEC-005): responder 404 con navegación a la web inmobiliaria.

## 3. Backend (NestJS)

### 3.1 Fichas por slug
- Ajustar `GET /api/v1/properties/by-slug/:slug` para desambiguar:
  1. buscar filas por `slug_original`;
  2. si hay varias, seleccionar por mapa DEC-004; si no hay mapa, devolver error
     de ambigüedad controlado (no primera fila).
- Ajustar `getProperty`/consulta para poder devolver ficha inactiva cuando se
  solicita por URL pública, con campo `availability` o `active` visible al
  frontend. Los listados públicos siguen excluyendo inactivos.
- Añadir endpoint público por slug para SSR/frontend: mantiene contrato de
  detalle existente y añade estado de disponibilidad.

### 3.2 Categorías por ruta jerárquica
- Añadir resolución por cadena de slugs, por ejemplo
  `GET /api/v1/categories/by-path?path=pisos-ronda/alquilar-piso-ronda`.
- Validar la cadena completa contra `parent_id`/`slug_original`; no aceptar
  coincidencia por último segmento aislado.
- Listado de inmuebles por categoría:
  - usar relación real `property_categories` (la observación actual muestra
    membresía directa en subcategorías; la política de incluir descendientes se
    confirmará con evidencia antes de ampliar resultados).
  - excluir inactivos de listados.
  - conservar paginación y parámetros necesarios (`p`/`page` se mapeará según
    contrato observado; no inventar semántica no verificada).

### 3.3 Metadatos/SEO
- Exponer campos necesarios para title/description/canonical: nombre,
  descripción, imagen principal, disponibilidad, breadcrumb/categoría.
- Sitemap endpoint o generación estática en frontend SSR con dominio
  configurable (`PUBLIC_SITE_URL`/equivalente), solo URLs publicables no
  ambiguas.

### 3.4 Errores
- Recurso inexistente: 404 JSON.
- Slug ambiguo sin mapa: 409/500 controlado interno; no publicar hasta resolver.
- No convertir errores backend en HTML 200.

## 4. Frontend (Angular SSR)

### 4.1 Rutas
Reemplazar el routing actual por rutas explícitas:
- `/` portada.
- `/quienes-somos.htm` y `/servicios.htm` páginas informativas.
- `/blog.htm` página blog (contenido disponible según inventario; sin inventar).
- `/contactenos` formulario de contacto.
- `/index.php` redirección a `/`.
- `/:slug.html` ficha inmueble (matcher por sufijo).
- `/**/` o matcher de categoría por segmentos terminados en `/`.

Orden: rutas estáticas antes del matcher de categorías. El comodín no redirige
a portada; muestra página 404.

### 4.2 Obtención de datos
- Usar `HttpClient` con `withFetch()`/transfer state de Angular SSR.
- Servicios nuevos: `getPropertyBySlug`, `getCategoryByPath`, `listCategoryProperties`.
- En SSR, resolver datos antes de entregar HTML (resolver/`transferState`).

### 4.3 Metadatos
- `Title` y `Meta` por página.
- Canonical absoluto con dominio configurable (`APP_BASE_URL`).
- `noindex` no se aplica por defecto a páginas válidas; páginas 404/no
  disponibles según decisión técnica documentada.

### 4.4 Estados UI
- Ficha no disponible: mensaje claro, sin CTA de compra, conservar datos
  visibles permitidos por política acordada.
- 404: página real con navegación.

### 4.5 Enlaces
- Sustituir `/properties/:id` por URLs legacy en tarjetas, breadcrumbs y
  navegación.
- Mantener parámetros de paginación/filtro necesarios.

## 5. SSR y despliegue

### 5.1 Angular
- Activar configuración SSR real en `angular.json`/builder según Angular 21:
  entrada server, salida browser+server, prerender desactivado para rutas
  dinámicas.
- Añadir script de arranque SSR (`node dist/.../server/server.mjs` o equivalente
  generado por builder).

### 5.2 Contenedor DEV
- Reemplazar Dockerfile nginx estático por runtime Node para SSR, o nginx como
  proxy a Node SSR. La opción preferida es Node SSR directo detrás de Traefik,
  manteniendo proxy `/api/v1` y `/media` al backend.
- Ajustar `deploy/docker-compose.yml` healthcheck y puerto.
- Añadir `PUBLIC_SITE_URL`/`APP_BASE_URL` y `BACKEND_URL` interno.

### 5.3 Dokploy/DEV
- Reusar la ruta de despliegue del intent 006 (verificar estado actual antes de
  tocar). No publicar secretos.
- Orden: backend compatible + frontend SSR + verificación.
- Rollback: imagen/tag previo y compose anterior documentado.

## 6. Pruebas y evidencia

- Pruebas automatizadas: resolución de slugs duplicados, categoría por cadena,
  inactivos no disponibles, 404 cuenta/carrito, rutas .htm/.html, redirección
  index.php/contact.
- Prueba HTTP sin JS: `curl`/fetch del HTML inicial contiene título/contenido.
- E2E visual tras autorización: portada, categoría, ficha, página informativa.
- Evidencia DEV: capturas + vídeo final en `visual-evidence/`.

## 7. Riesgos y controles

- Inventario incompleto: bloquear cierre si faltan rutas observadas críticas.
- Ambigüedad slug: mapa explícito, nunca primera fila.
- SSR rompe por acceso browser-only: auditar uso de `window/document/localStorage`.
- Nginx estático actual incompatible con SSR: cambio de runtime obligatorio.
- Datos/fotos en DEV: no redeploy destructivo; mantener volúmenes.
