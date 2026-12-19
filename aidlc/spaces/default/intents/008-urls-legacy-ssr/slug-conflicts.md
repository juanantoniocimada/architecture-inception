# Slugs duplicados — evidencia local

Consulta ejecutada en modo lectura sobre `ideal-casa-database/data/ideal-casa.sqlite`:

```sql
SELECT slug_original, group_concat(id) AS ids,
       group_concat(active_source) AS activos
FROM properties
GROUP BY slug_original
HAVING count(*) > 1;
```

| Slug | IDs locales | active_source, en el mismo orden |
| --- | --- | --- |
| alquilar-apartamento-ronda-14240 | 393, 443 | 1, 1 |
| alquilar-casa-ronda-13761 | 4, 426 | 1, 0 |
| alquilar-casa-ronda-14268 | 405, 407 | 1, 1 |
| alquilar-chalet-ronda-14056 | 304, 306 | 1, 1 |
| alquilar-chalet-ronda-14242 | 394, 396 | 1, 0 |

Son cinco grupos con diez registros, no diez rutas independientes. Una URL
compartida no identifica automáticamente cuál de los dos registros es correcto.

## Resolución pendiente

Actualización: `live-url-findings.md` cruza el ID público servido por cada URL
con la procedencia de migración. Hay una correspondencia observada para los
cinco grupos; aplicar ese mapeo sigue pendiente de confirmación.

Comparar referencias, procedencia de migración, contenido, imágenes y destino
público real de cada URL. Presentar las correspondencias sustentadas y pedir
decisión cuando siga habiendo ambigüedad. Conservar ambas filas y los valores
originales hasta disponer de una resolución autorizada.

La selección del primer resultado por el endpoint actual no constituye una
regla de negocio. Filtrar activos tampoco resuelve los tres grupos con ambos
registros activos.

## Comparación solicitada por el usuario

Se compararon todas las columnas de `properties`, categorías, características,
recuento de imágenes y portada mediante consultas SQLite de solo lectura.
No se compararon visualmente las fotografías ni se dedujo identidad física
definitiva del inmueble.

| Slug abreviado | Lo que sirve hoy la web | Otro registro | Diferencias verificadas |
| --- | --- | --- | --- |
| apartamento-14240 | ID 393, referencia 14240 | ID 443, referencia 14358 | 60 frente a 70 m²; 1 frente a 2 dormitorios; ascensor sí frente a no; 18 frente a 14 imágenes; textos y portadas distintos. Ambos activos. |
| casa-13761 | ID 4, activo | ID 426, inactivo | Columnas de inmueble iguales salvo ID, precio (0 frente a 600) y estado; 29 imágenes frente a ninguna. Características y categorías coinciden. |
| casa-14268 | ID 405, activo | ID 407, activo | Columnas de inmueble iguales salvo ID y descripción. Misma referencia y características; 17 frente a 18 imágenes, portadas distintas. No prueba que sean un único inmueble. |
| chalet-14056 | ID 304, activo | ID 306, activo | Columnas de inmueble iguales salvo ID y descripción; 25 frente a 28 imágenes, portadas distintas. Ambas descripciones mencionan 6 dormitorios, pero las características registran 5 en ambas filas. |
| chalet-14242 | ID 394, activo | ID 396, inactivo | Columnas de inmueble iguales salvo ID y estado; 15 imágenes frente a ninguna. Características y categorías coinciden. |

El apartamento no puede tratarse como copia idéntica: los anuncios tienen
referencias y características distintas. Los casos con inactivo sin imágenes
parecen copias, pero es una hipótesis; no se autoriza fusión ni borrado.
Las dos parejas activas de casa/chalet requieren decidir la identidad pública
sin sobrescribir descripciones o fotos.

DEC-004 no está aprobada: el usuario eligió revisar cada caso. Ninguna fila,
referencia, slug, relación o imagen fue modificada.

## Decisión posterior del usuario

Tras revisar los cinco casos, el usuario indicó «mantener, así está e el legacy».
Se conserva el estado de los datos, sin fusionar, eliminar ni corregir slugs,
descripciones, características o fotos. Las URLs compartidas mantienen la
correspondencia pública observada en `live-url-findings.md`: IDs locales
393, 4, 405, 304 y 394, respectivamente. No se inventan rutas nuevas para las
otras filas ni se confunde esta decisión con una deduplicación.

Confirmado en conversación; DEC-004 requiere ratificación en terminal. La
decisión de mostrar inactivos como no disponibles no cambia la identidad de
una URL compartida: esta sigue correspondiendo a la ficha observada en legacy.
