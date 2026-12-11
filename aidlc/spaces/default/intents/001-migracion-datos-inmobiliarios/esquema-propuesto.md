# Propuesta de esquema para Ideal Casa

**Estado:** modelo y columnas aprobados por el usuario. La construcción cargó la base local; la web de producción aún no se ha verificado.

El modelo mantiene siete tablas. Los identificadores nuevos son claves internas; las claves antiguas se guardan en `migration_source_map`. Las asociaciones se hacen por claves foráneas nuevas, nunca por la referencia comercial del anuncio.

## Tablas y columnas

### `properties`

Un registro por producto inmobiliario de origen.

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | ID nuevo, independiente del producto PrestaShop. |
| `source_reference` | `TEXT` | Referencia comercial original, por ejemplo `13302`. Índice no único: la fuente contiene referencias repetidas. |
| `title_original` | `TEXT NOT NULL` | Título conservado literalmente. |
| `short_description_original` | `TEXT` | Descripción corta de origen, conservada literalmente. |
| `description_original` | `TEXT` | Descripción larga de origen, conservada literalmente. |
| `slug_original` | `TEXT` | Slug de origen, sin reescritura. |
| `property_type` | `TEXT` | Tipo normalizado cuando pueda derivarse sin ambigüedad; si no, `NULL`. |
| `operation` | `TEXT` | Venta/alquiler u otra operación solo cuando la regla aprobada lo determine; si hay conflicto, `NULL` hasta resolverlo. |
| `locality` | `TEXT` | Localidad normalizada cuando la fuente la permita. |
| `price_source` | `NUMERIC` | Precio copiado, incluidos los ceros literales. |
| `active_source` | `INTEGER NOT NULL CHECK (active_source IN (0,1))` | Estado activo/inactivo de origen. |

No se declara `source_reference` única: hay más de un producto con una misma referencia en el dump. La identidad se conserva mediante `id` nuevo y el mapa de origen.

### `categories`

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | ID nuevo. |
| `parent_id` | `INTEGER REFERENCES categories(id)` | Categoría padre nueva; `NULL` si no existe. |
| `name_original` | `TEXT NOT NULL` | Nombre original por idioma fuente disponible. |
| `slug_original` | `TEXT` | Slug original. |

### `property_categories`

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `property_id` | `INTEGER NOT NULL REFERENCES properties(id)` | Inmueble nuevo. |
| `category_id` | `INTEGER NOT NULL REFERENCES categories(id)` | Categoría nueva. |

Clave primaria compuesta: (`property_id`, `category_id`). Se conserva la relación de origen; esta tabla no decide cuál categoría debe gobernar la operación normalizada.

### `property_features`

Una fila por característica estructurada enlazada al inmueble. Los nombres/valores originales permanecen aunque haya una representación normalizada.

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | ID nuevo. |
| `property_id` | `INTEGER NOT NULL REFERENCES properties(id)` | Inmueble nuevo. |
| `name_original` | `TEXT NOT NULL` | Nombre original de característica. |
| `value_original` | `TEXT NOT NULL` | Valor original en texto. |
| `normalized_key` | `TEXT` | Clave estable, por ejemplo `bedrooms`, `bathrooms`, `elevator`, `pool`, `built_area_m2` o `plot_area_m2`, solo si se aprueba el mapeo. |
| `value_number` | `NUMERIC` | Número analizado cuando la característica sea cuantitativa y verificable. |
| `value_unit` | `TEXT` | Unidad explícita, si existe. |

Las superficies construida y de parcela se representan como características diferentes; no se deduce una parcela a partir de una superficie genérica.

### `property_images`

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | ID nuevo. |
| `property_id` | `INTEGER NOT NULL REFERENCES properties(id)` | Inmueble al que la fuente enlaza la imagen. |
| `original_path` | `TEXT NOT NULL` | Ruta de origen copiada literalmente. |
| `position` | `INTEGER` | Orden de origen. |
| `is_cover` | `INTEGER NOT NULL CHECK (is_cover IN (0,1))` | Indicador de portada de origen. |

La presencia local del archivo se verifica y documenta aparte; no altera el vínculo ni la ruta guardada.

### `migration_source_map`

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `source_table` | `TEXT NOT NULL` | Tabla de origen, por ejemplo `ps_product` o `ps_image`. |
| `source_key` | `TEXT NOT NULL` | ID de origen como texto; admite claves compuestas de relaciones. |
| `target_table` | `TEXT NOT NULL` | Tabla nueva. |
| `target_id` | `INTEGER NOT NULL` | ID nuevo correspondiente. |

Clave primaria compuesta: (`source_table`, `source_key`). Se usa para seguir productos, categorías e imágenes hasta su destino nuevo.

### `migration_issues`

| Columna | Tipo SQLite | Regla |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | ID nuevo de incidencia. |
| `property_id` | `INTEGER REFERENCES properties(id)` | Inmueble nuevo relacionado, `NULL` para vínculos huérfanos sin inmueble. |
| `issue_type` | `TEXT NOT NULL` | Tipo, por ejemplo discrepancia u origen huérfano. |
| `source_table` | `TEXT NOT NULL` | Tabla de origen donde se detectó. |
| `source_key` | `TEXT NOT NULL` | Clave/ID de origen que identifica el caso. |
| `source_value` | `TEXT` | Primer valor original relevante, sin corregir. |
| `related_value` | `TEXT` | Valor relacionado con el que discrepa, si existe. |
| `details` | `TEXT NOT NULL` | Descripción del caso y su tratamiento de copia. |
| `status` | `TEXT NOT NULL` | Estado acordado de la incidencia. |

Esta tabla puede tener una fila por caso técnico para no perder trazabilidad. En el dashboard las discrepancias seguirán agrupadas en una sola tarjeta con el informe Markdown descargable.

## Ejemplo trazable: ref. 13302

La fuente observada corresponde a `ps_product.id_product = 456`. El título/slug indican venta y su categoría asociada dice “Alquilar piso en Ronda”. En `properties` se conservarían título, descripciones, slug y referencia originales; `property_categories` mantendría la categoría original. Hasta aprobar la regla de operación, `operation` quedaría `NULL` y `migration_issues` guardaría el conflicto. `migration_source_map` enlazaría `ps_product / 456` con el `properties.id` nuevo. Las filas de características e imágenes se crearán a partir de las relaciones reales del dump, no de este ejemplo textual.

## Regla de unión aprobada

La referencia comercial no es clave de relación. Se conserva como dato de búsqueda, pero puede repetirse. El registro nuevo se enlaza por `properties.id`:

```sql
-- Resolver el producto de origen a su ID nuevo (ps_product.id_product = 456)
SELECT target_id AS property_id
FROM migration_source_map
WHERE source_table = 'ps_product'
  AND source_key = '456'
  AND target_table = 'properties';

-- Ficha y colecciones vinculadas se consultan por ese properties.id.
SELECT id, source_reference, title_original, operation, property_type, locality
FROM properties
WHERE id = :property_id;

SELECT c.id, c.name_original
FROM property_categories AS pc
JOIN categories AS c ON c.id = pc.category_id
WHERE pc.property_id = :property_id;

SELECT normalized_key, name_original, value_original, value_number, value_unit
FROM property_features
WHERE property_id = :property_id;

SELECT original_path, position, is_cover
FROM property_images
WHERE property_id = :property_id
ORDER BY is_cover DESC, position;
```

Las colecciones se leen por separado para no multiplicar artificialmente filas al cruzar varias categorías, características e imágenes. La migración valida cada clave foránea y cada destino del mapa. Por ejemplo, aunque dos productos compartan `source_reference`, sus `properties.id` y sus hijos siguen separados.

## Límites de la carga aprobada

- No se añadieron campos futuros.
- SQLite es el destino de desarrollo local de esta comprobación; SQLite como destino de producción sigue pendiente.
- `migration_source_map` registra productos, categorías, imágenes y relaciones estructuradas de características mediante claves de origen compuestas.
- La migración reproduce las rutas de imágenes `img/p/<dígitos separados>/<id>.jpg` que utiliza el árbol local de PrestaShop.


La prueba autorizada debe buscar la ref. 13302 en la web con Playwright, mostrar la ficha y el registro SQLite/Datasette del mismo inmueble y grabarlos juntos en vídeo. La búsqueda pública no se pudo inspeccionar durante DESIGN; el frontend local no tiene ruta de búsqueda. La dependencia queda anotada en technical-design.md y debe resolverse antes de ejecutar HU-005.
