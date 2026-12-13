# Especificación funcional y contrato de integración — Intent 003

## Pantalla inicial
- Listado inicial: `propertyType=piso`, `operation=alquiler`, `locality=Ronda`.
- El listado consume `GET /api/v1/properties` y usa `data`, `pagination` y `coverImage`.
- Búsqueda global: parámetro `q`. Cuando hay texto de búsqueda, no se añaden los filtros iniciales de piso/alquiler/Ronda, para que una referencia como `13302` pueda localizarse en todo el catálogo. Filtros fijos: `minPrice` y `maxPrice`. Filtros dinámicos: `filters[bedrooms]`, `filters[bathrooms]`, `filters[elevator]`, consultando primero `GET /api/v1/filters`.
- Precio: presentar un control deslizante. Como la API no publica límites de precio, obtenerlos recorriendo todas las páginas de resultados para el contexto de categoría/búsqueda activo y calcular el mínimo y el máximo observados. No fijar límites a partir de la captura ni de constantes. Al cambiar el contexto, recalcularlos; al mover el control, enviar `minPrice` y `maxPrice` a `/api/v1/properties`.
- Navegación: `page`, `pageSize`, `sortBy` (`reference`, `price`, `title`) y `direction` (`asc`, `desc`). La API limita `pageSize` a 100.
- Categorías: consumir `GET /api/v1/categories` y reconstruir la jerarquía usando `parentId`. Mostrar solo categorías de Ronda. El endpoint de listado no acepta `categoryId`; traducir la selección con los campos que ya admite: `propertyType`, `operation` y `locality`. La vista inicial mantiene `operation=alquiler`; las subcategorías de operación pueden establecer `alquiler` o `venta`. Esta regla usa la taxonomía local y no requiere cambio del backend.

## Detalle
- Consumir `GET /api/v1/properties/:id`; para la referencia `13302`, la migración ya identifica el ID nuevo `308`.
- Mostrar campos entregados por el endpoint, categorías, características e imágenes en su orden. Las URL de medios son relativas (`/api/v1/media/:id`), por lo que se resuelven contra el origen configurable de la API.

## Dependencias y límites observados
- `API.md` documenta el puerto predeterminado 3000; se configurará el origen para poder usar el puerto real del entorno sin cambiar código.
- En la inspección de SPECIFICATION, los puertos locales 3000 y 3018 no respondieron. Esto bloquea la comprobación en vivo hasta levantar la API, pero no impide especificar la integración.
- `/api/v1/filters` no publica límites de precio; la UI los calcula con los resultados paginados. Esto puede requerir varias llamadas, aceptado para el alcance exploratorio.
- No se añaden endpoints ni se modifica el backend en este intent; se reutilizan las consultas ya documentadas.
- La columna de contacto aparece en la referencia pero no forma parte del contrato de datos del API. No se inventarán teléfono, correo u otros datos; si se dibuja ese bloque, será neutral o se limitará a información confirmada.

## Diseño visual de referencia
La captura del usuario muestra cabecera y navegación, filtros/categorías a la izquierda y resultados al centro. La estructura orienta el prototipo; no se fijan rangos de precio ni cantidades variables por haber aparecido en una captura.
