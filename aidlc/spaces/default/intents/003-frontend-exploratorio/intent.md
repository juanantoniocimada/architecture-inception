# Intent 003 — Prueba exploratoria de frontend para Ideal Casa

> **Áreas:** Front, Angular
> **Vídeo final obligatorio:** false

## Intención

Explorar una primera implementación del frontend de Ideal Casa con el proyecto Angular existente en el workspace. Este intent es un experimento iterativo, no una solución definitiva ni un alcance consolidado.

## Contexto

El usuario quiere probar un frontal básico para consultar inmuebles y aprender cómo construirlo. Ha confirmado que el prototipo consumirá la API local existente. En el workspace se encuentra el backend NestJS `ideal-casa-backend`, cuya documentación describe `GET /api/v1/categories`, `/filters`, `/home`, `/properties` y `/properties/:id`; el puerto predeterminado documentado es 3000. En la comprobación local, la instancia que atendía el puerto 3018 no podía resolver medios legacy al no tener configurada la raíz de archivos. Para la prueba se inició una instancia local en el puerto 3020, apuntando a la misma base SQLite y a `ideal-casa-source` como raíz de medios; el prototipo usa esa instancia mediante proxy.

El usuario ha confirmado que la primera vista debe seguir la página de referencia de pisos en alquiler en Ronda, ajustándose lo más posible a su nivel funcional. La aplicación Angular existente está todavía en blanco (raíz con un `router-outlet` y sin rutas). La copia local de PrestaShop no contiene la carpeta `themes/`, así que no aporta la plantilla visual de esa página.

La referencia indicada es la página de pisos en alquiler en Ronda: http://www.ideal-casa.es/pisos-ronda/alquilar-piso-ronda/ . El usuario ha aportado una captura de la página de referencia. Se confirma visualmente una composición de escritorio con cabecera y navegación superior, filtros y categorías en la columna izquierda, resultados en el centro y un bloque de contacto a la derecha. Los filtros visibles son precio, dormitorios, baños y ascensor; en la captura se ven, entre otras, las categorías Apartamento, Piso, Loft, Casa y Ático en Ronda. El menú debe tomar las categorías disponibles de la API y representar su jerarquía, sin limitarse a esos cinco ejemplos. Cada tarjeta muestra foto, título con referencia, resumen, precio y enlace «Ver». La lista incluye paginación, selector de cantidad y ordenación. La captura resuelve la referencia visual; no se tomarán sus valores dinámicos (por ejemplo, el rango de precio o el número de resultados) como valores fijos del prototipo.

## Resultado esperado

Un prototipo exploratorio que permita revisar un listado de inmuebles, algunos filtros y el detalle de un inmueble, con un menú lateral de categorías de Ronda y un filtro lateral de dormitorios como primer ejemplo.

## Alcance

### Alcance acordado

- Usar el proyecto Angular existente en el workspace.
- Mostrar un listado de inmuebles.
- Ajustar el primer listado a la página de pisos en alquiler en Ronda indicada como referencia.
- Permitir los cuatro filtros visibles en la captura: precio, dormitorios, baños y ascensor. El usuario confirmó incluirlos en esta prueba.
- Mostrar el detalle de un inmueble.
- Mostrar en el menú lateral las categorías de Ronda que devuelve la API, organizadas por sus relaciones padre-hijo.
- Usar dormitorios como primer filtro lateral de ejemplo para construir e iterar la interacción.
- Incluir búsqueda textual de cabecera usando el parámetro `q` de la API, como en la captura.
- Incluir paginación, selector de cantidad de resultados y ordenación, como aparecen en la captura.

### Fuera del alcance confirmado

- SSR.
- URLs orientadas a SEO.
- Trabajo de SEO y optimización on-page.
- Tratar el prototipo como una solución definitiva o como un alcance de producto consolidado.

## Criterios de aceptación

- La vista inicial consulta pisos en alquiler en Ronda a través de la API local existente.
- La búsqueda textual de cabecera envía el término mediante `q` y actualiza el listado en todo el catálogo, para poder localizar inmuebles fuera del ámbito inicial de pisos de alquiler en Ronda.
- El menú muestra las categorías de Ronda recibidas desde `/api/v1/categories`, conserva su jerarquía y permite filtrar el listado.
- Los filtros de precio, dormitorios, baños y ascensor, y la selección de categoría, actualizan el listado mediante `/api/v1/properties` sin recargar la aplicación.
- El control deslizante de precio calcula sus límites consultando todas las páginas de resultados de la categoría o búsqueda activa; no usa límites fijos.
- Las tarjetas muestran imagen de portada, referencia, título/resumen, precio y acceso al detalle.
- El detalle muestra los datos disponibles del inmueble, sus categorías, características e imágenes en el orden que devuelve la API.
- El listado permite paginación, cambiar la cantidad de resultados por página y ordenar por las opciones admitidas por la API.
- La pantalla sigue la composición principal de la captura: cabecera, filtros y categorías a la izquierda y resultados en el centro; la columna derecha puede mostrar un bloque de contacto sin inventar datos ausentes.
- **Evidencia visual final confirmada por el usuario:** aportar una captura del listado con el inmueble `13302` visible y un vídeo del flujo desde ese listado hasta su detalle. Guardarlos en `visual-evidence/` dentro de este intent.

## Preguntas pendientes

- Ninguna para completar el alcance aprobado de este prototipo.

## Responsables y participantes

- Solicitante: usuario.
- Colaboración de análisis e implementación: asistente.
