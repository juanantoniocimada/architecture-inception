# Intent 002 — Backend inmobiliario de Ideal Casa

> **Áreas:** Back
> **Vídeo final obligatorio:** true

## Objetivo

Construir un backend con NestJS para que la web consulte inmuebles, alimente las secciones del home, busque, filtre y pagine resultados. La API debe tener una estructura que la web pueda consumir casi directamente.

## Contexto observado en el análisis inicial

- `ideal-casa-backend` es un proyecto NestJS 11 recién generado: su controlador solo devuelve `Hello World!`; no tiene integración de base de datos ni módulos inmobiliarios.
- `ideal-casa-frontend` es un shell de Angular 22 con `router-outlet`; aún no implementa páginas ni consumo de API.
- La base inmobiliaria existente es SQLite con siete tablas. `properties` incluye referencia, textos originales, tipo, operación, localidad, precio y estado de origen. Categorías, características e imágenes están separadas en tablas relacionadas.
- La tabla `property_features` contiene valores normalizados para `bathrooms` (442), `bedrooms` (435), `elevator` (339) y `pool` (444) propiedades/vínculos. Los números de baños y dormitorios están tipados; ascensor y piscina usan valores de texto.
- Las descripciones cortas contienen medidas en 445 de 447 registros como texto del tipo «Piso de 90 M²»; otras dos incluyen marcado HTML dentro de la medida. Un primer cruce de descripciones detectó 19 medidas ligadas explícitamente a «parcela» y 4 a «construida». No se debe interpretar el resto automáticamente como superficie construida, útil o de parcela: esa etiqueta no está explícita en esos textos.
- En las categorías existentes hay nombres como «Apartamento en Ronda», «Piso en Ronda» y «Loft en Ronda», adecuados para investigar cómo representar filtros y secciones sin convertir cada categoría en una regla codificada.
- La validación guardada de la migración informa 447 propiedades, 81 categorías, 462 relaciones de categoría, 1.660 características, 7.154 imágenes y cero errores de integridad. Hay 294 precios iguales a cero que se conservaron literalmente; no se debe asumir que significan “gratis” ni “precio desconocido”.
- La referencia 13302 está trazada de `ps_product.id_product=456` a `properties.id=308`. El registro tiene localidad Ronda, tipo piso, precio 0, operación normalizada `NULL` por una discrepancia documentada, 19 imágenes y características estructuradas de ascensor, 3 dormitorios, 1 baño y sin piscina.
- La página pública indicada por el usuario es `http://www.ideal-casa.es/loft-ronda/alquilar-loft-ronda/`. Una inspección HTTP de solo lectura verificó filtros de precio, baños y ascensor. En la respuesta observada, el control de precio mostraba 200–255 €, Baños ofrecía valores y Ascensor mostraba Sí/No; algunas opciones estaban deshabilitadas según los resultados de esa categoría.
- El HTML de esa página indica `id_category_layered=28`, ID de origen `ps_category.id=28`. El mapa de migración lo resuelve a `categories.id=25`, «Alquilar loft en Ronda»; `categories.id=28` es otra categoría («Alquilar casa en Ronda»). La API debe usar el mapeo o slug, nunca asumir que el ID antiguo coincide con el nuevo.
- La página enlaza categorías como «Apartamento en Ronda» y «Piso en Ronda». La home también incluye esos enlaces y listados de inmuebles. El orden permite precio, nombre y referencia; la web antigua además ofrece `quantity` (inventario), concepto comercial que no se incorpora sin una semántica inmobiliaria aprobada.

## Requisitos aportados por el usuario

Analizar el backend, el esquema de base de datos, los datos y el frontend; usar la web pública para contrastar rutas, filtros y secciones, y consultar `ideal-casa-source` solo cuando haga falta. Antes de cambiar código o esquema, presentar los hallazgos y la propuesta, y consultar decisiones materiales.

La API debe proporcionar por GET secciones del home, páginas de categoría y búsqueda, con paginación. Las secciones deben configurarse desde un administrador y poder añadirse sin cambios de código; por ejemplo, «Loft en Arrecife» con tipo y localidad como criterios. Debe ser posible filtrar por los campos disponibles y fiables: texto/referencia, tipo, localidad, operación, precio, superficies diferenciadas, dormitorios, baños, ascensor y otras características estructuradas. Los filtros se combinan, se validan y se aplican también a cada sección del home; no se permite SQL ni nombres de campos arbitrarios.

La API debe ofrecer respuestas adecuadas para las tarjetas y fichas web, incluyendo categorías, características e imágenes relacionadas. Se deben proponer rutas compatibles con la web, DTOs y validación, módulos y responsabilidades NestJS, persistencia aislada y configuración por entorno. Se prevén altas y modificaciones de inmuebles y secciones mediante endpoints para un administrador futuro; no se construirá interfaz administrativa. El usuario decidió no añadir autenticación para el alcance local. No añadir borrado ni permisos más allá de esa decisión sin acordar su comportamiento.

La evidencia de endpoint debe usar exactamente el inmueble de las evidencias del intent de migración: referencia 13302, URL pública `http://www.ideal-casa.es/venta-piso-ronda-13302.html`, producto origen 456 y `properties.id=308`. Debe comprobarse el endpoint de detalle y mostrar la relación entre URL, referencia y registro. Si no se puede recuperar o abrir el endpoint, declarar la limitación sin simular evidencia.

**Vídeo final obligatorio: true.** Grabar con Playwright una sesión que abra la ficha pública de la referencia 13302 y después `GET /api/v1/properties/308`; guardar capturas PNG de ambas vistas y el vídeo WebM en `visual-evidence/` dentro de este intent. Confirmar en la respuesta HTTP que `id=308`, `reference=13302` y que devuelve imágenes. No declarar esta evidencia completa si falta el vídeo o alguna captura.

No se deben cambiar los datos ni el esquema antes de presentar la propuesta y recibir aprobación. Usar la tecnología de base de datos ya aprobada; si el destino no está decidido, presentar opciones y consultar antes de incorporarla.

## Propuesta inicial para revisar

1. API versionada con rutas de consulta para secciones publicadas del home, listado/búsqueda de inmuebles, detalle por identificador estable y categorías. Los listados compartirían paginación, orden permitido y un conjunto de filtros validados.
2. Secciones del home como configuración administrable almacenada en persistencia: título, criterios escogidos de una lista validada, posición y estado. El público solo consulta secciones publicadas; endpoints de administración permitirían crear y editar configuración. No admitir expresiones SQL.
3. DTOs de consulta, validación estricta, límites de página y lista explícita de ordenaciones; servicios de aplicación y repositorios separados de controladores.
4. Leer `properties`, categorías, características e imágenes respetando las relaciones existentes; no incorporar columnas ni tablas adicionales hasta aprobación.
5. Trazar explícitamente la referencia 13302 hasta `properties.id=308` y abrir el endpoint de detalle de ese mismo registro cuando exista una API ejecutable.
6. El admin podrá configurar filtros de características y dar de alta nuevas características tipadas sin añadir una columna SQL por cada filtro. Se conservarán validaciones por tipo y las consultas no aceptarán SQL libre (DEC-013).

El diseño técnico completo sigue pendiente de aprobación. Ya se han resuelto las decisiones enumeradas a continuación. Existe una base local SQLite. La página web se verificó por HTML sobre HTTP; no se hizo una captura visual en navegador.

## Decisión confirmada

- Base de datos: SQLite, la base ya existente en `ideal-casa-database`.
- Entorno: ejecución local; la ruta del fichero SQLite debe ser configurable y no quedar fijada en código.
- Interfaz administrativa: fuera de alcance; se construirán endpoints para que una interfaz futura pueda conectarse.
- Autenticación: no se añadirá autenticación a los endpoints de administración en este alcance local; el servidor debe limitarse al uso local.
- Precio cero: tratar `0` como valor literal de precio e incluirlo en los filtros de precio.
- Estado de publicación: los listados públicos devuelven inmuebles activos por defecto; los endpoints administrativos pueden consultar activos e inactivos.
- Filtros visibles en la página de referencia: precio, baños y ascensor; aplicar estos y otros filtros únicamente cuando tengan valores estructurados verificables.
- Superficies: aprobados dos campos separados para superficie construida y superficie de parcela. Solo se rellenarán cuando el tipo de superficie esté explícito en el origen; los textos originales se conservarán y los casos ambiguos quedarán sin valor normalizado.
- Secciones del inicio: aprobada una tabla `home_sections` con título, criterios de búsqueda validados (sin SQL libre), orden y estado de publicación; se gestionará mediante endpoints.
- Ficha de inmueble: el endpoint de detalle devolverá los datos disponibles del inmueble, sus categorías, características e imágenes con orden/portada, conservando textos originales y los campos de superficie aprobados.
- Administración de inmuebles: los endpoints permitirán crear y modificar todos los datos del inmueble y sus relaciones de categorías, características e imágenes, incluida la subida de archivos y la gestión de rutas, orden y portada. El borrado de inmuebles queda fuera de alcance.
- Almacenamiento de imágenes nuevas: usar un volumen Docker con nombre en Dokploy, montado en una ruta configurable del backend. SQLite guardará rutas relativas y la API servirá las imágenes. El volumen persistirá entre despliegues y podrá respaldarse desde Dokploy.
- Gestión de imágenes: la administración podrá dar de alta, ordenar, cambiar portada y borrar imágenes actuales y nuevas. Borrar una imagen actual elimina solo su vínculo en la base nueva y conserva intacto el archivo de origen; borrar una nueva elimina también su archivo del volumen.
- Filtros administrables: el admin podrá crear, ordenar, activar/desactivar y configurar filtros tipados para características; también asignará sus valores a los inmuebles. El catálogo será `property_filter_definitions` y los valores reutilizarán `property_features` con `value_boolean` aditivo (DEC-013).

## Alcance propuesto

- Análisis del modelo, cobertura real de campos y rutas web.
- Diseño y construcción de endpoints NestJS de lectura, filtros, paginación y secciones administrables.
- Endpoints para crear y modificar inmuebles/secciones, sin autenticación para el uso local acordado.
- Documentación y evidencia verificable para la ficha pública ref. 13302 y el inmueble `properties.id=308`.

Fuera de alcance por ahora: cambiar la base SQLite, migrar a otra base, construir una interfaz visual de administración, desplegar a producción, borrar registros o inventar/normalizar datos ambiguos.

## Criterios de aceptación

Estos criterios se presentan como propuesta de especificación para validar antes de iniciar la construcción.

- Se pueden consultar mediante GET secciones del home, categorías, búsqueda y fichas con respuestas consistentes.
- Los filtros disponibles proceden de datos reales; se documenta su cobertura y los casos ambiguos no se presentan como fiables.
- Los filtros combinables aplican a cualquier listado, también a las secciones gestionadas por el administrador.
- Cada sección puede crearse/configurarse, ordenarse, modificarse y publicarse/retirarse desde operaciones de administración sin cambio de código, sujeto a las reglas y permisos acordados.
- Los resultados incluyen datos inmobiliarios y relaciones verificables, con paginación y ordenación validadas.
- El detalle de la ref. 13302 se abre mediante el endpoint acordado y queda ligado a la URL pública indicada, `ps_product.id_product=456` y `properties.id=308`.
- La incorporación de los campos de superficie construida/parcela está aprobada. No se cambiarán otros aspectos del esquema ni los datos existentes antes de presentar y aprobar el diseño completo.

## Preguntas pendientes

- DEC-011: resuelta; usar `property_images.storage_key` para imágenes nuevas y conservar `original_path` para las migradas.
- DEC-012: resuelta; permitir administrar y borrar imágenes actuales y nuevas. Al borrar una actual se quita solo la relación en la base nueva y se conserva el archivo fuente; al borrar una nueva se elimina también su archivo del volumen.
- DEC-013: resuelta; aprobado el catálogo `property_filter_definitions` y los valores tipados asociados en `property_features`.
- Falta presentar el diseño completo del esquema y de los endpoints antes de modificar la base SQLite o los datos existentes. Las decisiones aprobadas no autorizan aún a ejecutar cambios en la base.

## Evidencia pendiente

- Verificación visual de los controles en navegador: se inspeccionó el HTML por HTTP, no una captura visual.
- Confirmación final de cobertura de filtros mediante consulta de valores y reglas de normalización completas.
- El endpoint de detalle no existe aún. La demostración del registro 308 se hará después de que se implemente y levante el backend; no está completada.

## Documento de análisis web

La inspección HTTP y el mapeo de categoría están documentados en [web-reference-analysis.md](web-reference-analysis.md).

La cobertura inicial de filtros de la base se documenta en [filter-coverage.md](filter-coverage.md).

El diseño técnico propuesto se documenta en [technical-design.md](technical-design.md); sigue pendiente de aprobación.
