# Diseño técnico — Intent 003

## Decisión de arquitectura

El prototipo será una aplicación Angular cliente que consume la API NestJS local existente. Se reutilizan sus endpoints y contratos; este intent no modifica el backend, la base de datos ni los datos inmobiliarios. La estructura será pequeña y separará pantalla, acceso a API y tipos de respuesta para que se pueda iterar sin consolidar todavía una arquitectura de producto.

## Piezas del frontend

- **Shell Angular (`App`)**: contenedor común y `router-outlet`.
- **`PropertyListPage` (`/`)**: pantalla de consulta. Mantiene filtros y controles de paginación, carga categorías/filtros/listado y presenta tarjetas.
- **`PropertyDetailPage` (`/properties/:id`)**: obtiene el inmueble por el ID nuevo entregado por la tarjeta y presenta sus datos e imágenes ordenadas.
- **`PropertyApiService`**: concentra `GET /categories`, `/filters`, `/properties` y `/properties/:id`; serializa parámetros según el contrato existente y resuelve las rutas relativas de medios contra el origen configurable de la API.
- **`CategoryQueryMapper`**: convierte la categoría elegida y su jerarquía en los parámetros ya admitidos por el listado (`propertyType`, `operation`, `locality`). No envía `categoryId`, porque el backend no lo admite. La resolución se basa en los nombres/slug y la jerarquía que devuelve la API, centralizada para no repartir reglas por los componentes.
- **Tipos de API**: interfaces para categorías, filtros, listado paginado, tarjeta, detalle e imágenes. El frontend conserva los campos del contrato y evita duplicar o reinterpretar datos.

Se usarán componentes standalone, Router y `HttpClient` de Angular. Para la vista se usarán HTML/CSS propios; no se añadirá una biblioteca visual en esta prueba. El proyecto ya contiene las dependencias Angular necesarias. En desarrollo, `proxy.conf.json` envía `/api` al servidor local de NestJS configurado para la demostración en `127.0.0.1:3020`, de modo que el navegador usa el mismo origen y no requiere ajustar CORS.

## Flujo de datos

1. Al abrir `/`, la página carga categorías y definiciones de filtro y solicita la primera página con `propertyType=piso`, `operation=alquiler`, `locality=Ronda`.
2. La jerarquía de `/categories` alimenta el menú lateral. Al seleccionar una categoría, `CategoryQueryMapper` actualiza los parámetros compatibles con `/properties`.
3. La búsqueda de cabecera envía `q` como búsqueda global y despeja los criterios iniciales de piso/alquiler/Ronda para que se puedan localizar referencias fuera de esa sección. Los filtros de dormitorios, baños y ascensor usan los filtros dinámicos de `/filters` (`filters[bedrooms]`, `filters[bathrooms]`, `filters[elevator]`). Precio usa `minPrice`/`maxPrice`.
4. Cambiar búsqueda, categoría o filtros vuelve a la página 1. Los cambios de consulta cancelan peticiones anteriores; la paginación, el tamaño de página y la ordenación actualizan los parámetros de `/properties` sin recargar la aplicación.
5. Cada tarjeta usa el `id` nuevo recibido de la API en su enlace de detalle. La ruta de imagen relativa `/api/v1/media/:id` se resuelve contra el mismo origen configurable.
6. La ruta `/properties/:id` consulta `/properties/:id` y muestra los datos disponibles, categorías, características y galería en el orden de la API.

## Precio y límites calculados

El deslizador obtiene los límites con una consulta paginada a `/properties`, usando `pageSize=100` y recorriendo `pagination.pageCount`. Para determinar el rango se excluyen `minPrice` y `maxPrice`; se conservan el contexto base del listado y la búsqueda/categoría activa. Los filtros de dormitorios, baños y ascensor no desplazan los límites mientras el usuario ajusta el deslizador. Se calcula mínimo y máximo entre precios no nulos. Si no hay precios utilizables, el control queda deshabilitado y se muestra un estado sin rango disponible. Al cambiar categoría o búsqueda se calcula de nuevo el rango. El slider no obtiene datos de la captura ni usa constantes.

## Estado de pantalla y errores

- Los filtros y la navegación del listado se representan en el estado de la página y en query parameters para que recargar o usar atrás/adelante preserve la consulta.
- La búsqueda textual se confirma tras una pausa breve al escribir para evitar una llamada por tecla.
- Se muestran estados diferenciados de carga, error de API, lista vacía y detalle inexistente; no se sustituyen errores por inmuebles ficticios.
- La composición prioriza la captura de escritorio: cabecera, filtros/categorías a la izquierda y resultados en el centro. La columna de contacto será neutra mientras no exista contenido confirmado. En viewport estrecho, el panel lateral pasa por encima de los resultados para mantener el acceso a filtros.

## SSR y dependencias

SSR y optimización SEO quedan fuera del prototipo. Se desactiva el renderizado de servidor del proyecto Angular generado y la vista se sirve como aplicación cliente. No se implementan ni se validan rutas SEO. No se añadirá una librería UI ni un estado global externo.

## Riesgos y mitigaciones

- **Varias llamadas para calcular el precio**: el API limita `pageSize` a 100; el cálculo recorre las páginas una vez por contexto y reutiliza el resultado hasta que cambie búsqueda/categoría.
- **Jerarquía que no se traduce unívocamente a parámetros**: el mapper queda aislado; si la taxonomía recibida no permite resolver una categoría con seguridad, se conserva la navegación pero no se aplica un filtro inventado. Se inspeccionará la respuesta real de categorías al iniciar construcción.
- **API no disponible o CORS**: se deja el origen configurable y se muestra un error de conexión. Para el navegador, el backend debe ejecutarse y autorizar `http://localhost:4300`.
- **Archivos de imagen legacy ausentes**: se respeta la URL entregada por API y se muestra estado visual alternativo si la carga falla; no se busca ni asigna otra imagen desde el cliente.

## Evidencia final

En construcción se recorrerá el listado hasta hacer visible la referencia `13302`, se guardará una captura del listado y se grabará un vídeo desde el listado hasta su detalle. Ambos archivos irán a `visual-evidence/` dentro de este intent.
