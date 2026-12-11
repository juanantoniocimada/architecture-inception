# Cobertura inicial de datos para búsqueda y filtros

Revisión de solo lectura de `ideal-casa-database/data/ideal-casa.sqlite` y su esquema vigente. Las cifras se refieren a los 447 inmuebles migrados, salvo que se indique lo contrario.

| Campo/filtro | Fuente actual | Cobertura/semántica | Estado inicial |
|---|---|---|---|
| Referencia y texto | `properties.source_reference`, título y descripciones | La referencia 13302 resuelve a un único registro en la copia actual; la referencia no es clave primaria. | Disponible; buscar referencia exacta y texto con límites claros. |
| Tipo y localidad | `properties.property_type`, `locality`; categorías relacionadas | Valores existentes y categorías explícitas. | Disponible. |
| Operación | `properties.operation` y valores originales | Siete conflictos de origen dejan la operación normalizada en `NULL`. | Disponible con nulos excluidos de venta/alquiler; no inferir operación. |
| Precio | `properties.price_source` | Numérico; 294 valores son 0. El usuario confirmó tratar 0 literalmente. | Disponible; min/max incluye cero. |
| Actividad | `properties.active_source` | 441 activos y 6 inactivos. El usuario confirmó solo activos en listados públicos por defecto; administración puede ver ambos. | Disponible. |
| Dormitorios | `property_features.normalized_key='bedrooms'` | 435 valores numéricos. | Disponible; filtrar solo registros con valor conocido. |
| Baños | `property_features.normalized_key='bathrooms'` | 442 valores numéricos. | Disponible; filtrar solo registros con valor conocido. |
| Ascensor | `property_features.normalized_key='elevator'` | 339 valores de texto Sí/No. | Disponible; una característica ausente sigue desconocida, no equivale a No. |
| Piscina | `property_features.normalized_key='pool'` | 444 valores; valores originales incluyen No, Sí comunitaria y Sí privada. | Disponible; valores binarios requieren diseño de filtros que preserve estas distinciones. |
| Superficies | `short_description_original` y `description_original` | 445/447 descripciones cortas contienen medidas tipo «Piso de 90 M²»; otras dos requieren retirar etiquetas HTML para reconocerlas. Se detectaron 19 medidas ligadas explícitamente a parcela y 4 a construido. El modelo actual no tiene columnas de superficie. | Aprobados campos separados de construida y parcela. Poblar solo donde el tipo esté explícito y dejar nulas las medidas ambiguas. |
| Orden | SQL/propiedades | La página antigua ofrece precio, nombre, referencia y posición; también `quantity`. No se ha identificado un campo de posición aprobado en el esquema nuevo. | Precio/nombre/referencia son candidatos; `quantity` se excluye y posición queda pendiente de contrato. Añadir desempate estable por ID. |

## Reglas propuestas para las consultas

- Validar nombres de filtros y orden con una lista permitida; nunca interpolar nombres de campo arbitrarios ni permitir SQL enviado por el cliente.
- Combinar filtros de sección (p. ej. loft, Arrecife) con filtros de usuario (p. ej. ascensor y precio) como condiciones de una misma consulta paginada.
- Cuando el usuario filtra por un valor de una característica, excluir valores ausentes/NULL del resultado, sin convertir la ausencia en una respuesta negativa.
- No fijar como rango global los 200–255 € vistos en la página loft: era el rango dinámico de esa categoría al momento de inspección.
- Mantener una ordenación determinista añadiendo un desempate interno estable. No trasladar el orden comercial antiguo `quantity`.
- Conservar siempre el texto fuente junto a los valores normalizados aprobados de superficie.
