# Contraste de la web pública — backend Ideal Casa

## Método y límite

Lectura HTTP de solo lectura el 2026-12-10 de `http://www.ideal-casa.es/` y de la ruta indicada por el usuario `http://www.ideal-casa.es/loft-ronda/alquilar-loft-ronda/`. Ambas respondieron HTTP 200. La inspección se basó en el HTML y los formularios recibidos; no se hizo captura visual ni se interactuó con los controles en un navegador.

## Página de categoría proporcionada

La respuesta declara título «Alquilar loft estudio Ronda - Ideal Casa» y contiene el filtro de categoría `id_category_layered=28`. Los controles visibles en el HTML son:

| Filtro | Control/valores observados | Nota |
|---|---|---|
| Precio | Deslizador en euros, mínimo 200 y máximo 255 en esta respuesta | Rango dinámico de la categoría en el momento de la inspección; no es un límite global del catálogo. |
| Baños | Opciones numéricas, con algunas deshabilitadas | La disponibilidad depende de los resultados actuales de esa página. |
| Ascensor | Radio «No» / «Sí» | Corresponde a una característica de inmueble. |

La página incluye enlaces de categoría como «Apartamento en Ronda», «Piso en Ronda» y «Loft en Ronda». El control de orden permite posición, precio ascendente/descendente, nombre, referencia y `quantity` (inventario). `quantity` parece una opción de PrestaShop y no debe migrarse a una semántica inmobiliaria sin decisión explícita.

## Identidad de la categoría y trazabilidad

El valor HTML `id_category_layered=28` es el ID antiguo de categoría. La relación `migration_source_map` transforma `ps_category.id=28` en `categories.id=25`, «Alquilar loft en Ronda». En la base nueva, `categories.id=28` identifica «Alquilar casa en Ronda». Por tanto, cualquier compatibilidad debe resolver por slug o por el mapa de origen y no asumir que los IDs antiguos y nuevos coinciden.

## Home

La home responde HTTP 200 y muestra enlaces de categorías como «Apartamento en Ronda» y «Piso en Ronda», además de fichas de inmuebles. El HTML inspeccionado no contiene el bloque de filtros laterales de la página de categoría. Esto apoya el diseño de secciones/listados GET separados y consultas de categoría con filtros; no demuestra la existencia de filtros visibles en cada bloque del home.

## Uso en el diseño

- Soportar el rango de precio de forma dinámica con los valores mínimo/máximo que solicite cada consulta; no fijar 200–255 como rango general.
- Incluir filtros de baños y ascensor donde sus datos existan; la ausencia de característica debe seguir siendo desconocida, no convertirse automáticamente en «No».
- Permitir combinar filtros con criterios de sección (tipo, localidad y operación) usando parámetros validados.
- Resolver los slugs/categorías heredados mediante relaciones verificables.
- No exponer `quantity` como filtro u orden inmobiliario mientras no se defina su significado.
