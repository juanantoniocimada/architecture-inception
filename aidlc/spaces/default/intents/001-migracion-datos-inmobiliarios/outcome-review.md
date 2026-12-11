# Revisión de resultados — Intent 001

**Fecha:** 2026-12-07 17:53 UTC  
**Estado de revisión:** resultados documentados; cierre del intent pendiente de confirmación explícita.

## Resultado

Se construyó una base SQLite inmobiliaria nueva con siete tablas y scripts reproducibles de creación, migración y validación. El dump de origen no fue modificado. La validación registrada terminó `OK`, con cero errores y cero violaciones de claves foráneas.

| Medida | Resultado |
|---|---:|
| Inmuebles migrados | 447 |
| Categorías | 81 |
| Relaciones inmueble-categoría | 462 |
| Características asociadas | 1.660 |
| Fotos enlazadas | 7.154 |
| Precios de origen iguales a cero conservados | 294 |
| Incidencias de migración preservadas | 31 |
| Violaciones de claves foráneas | 0 |
| Errores de validación | 0 |

La regresión documentó la búsqueda pública de la referencia 13302 y la correspondencia `ps_product/456 → properties.id=308`. Capturas y vídeo están en las evidencias del intent y en el dashboard.

## Límites y decisiones que siguen abiertas

- Diez rutas de imágenes tienen el JPG ausente en la copia local. Las rutas y vínculos originales se conservaron tal como se aprobó; nueve inmuebles no tenían una relación de imagen en el origen.
- Las relaciones huérfanas de los productos 587 y 618 se conservaron como incidencias, sin asignarles un inmueble destino.
- Las discrepancias entre categoría, título/slug y datos estructurados se mantienen sin corregir en `discrepancias.md`; los valores normalizados ambiguos permanecen sin determinar.
- Queda por decidir si SQLite será también el destino de producción. No se creó despliegue de producción.
- No se agregaron campos inmobiliarios futuros.
- La revisión técnica señaló complejidad ciclomática alta en `_values`, `migrate` y `validate`; el informe recomienda dividir estas rutinas antes de ampliar el proceso.

## Aprendizajes

1. La trazabilidad por tabla y clave de origen permitió validar relaciones sin conservar el esquema comercial antiguo ni usar la referencia pública como clave.
2. Las rutas de imagen y la existencia local de los archivos son hechos distintos; mantenerlos separados evita falsos errores y asociaciones inventadas.
3. La migración debe comparar las fuentes en conflicto y conservar el dato original antes de normalizar; `NULL` y una incidencia son preferibles a una corrección supuesta.
4. El análisis del árbol fuente encontró cero JPG numéricos sin fila `ps_image`; la cifra inicial de tres no se reprodujo y quedó corregida en Audit.
5. Las rutinas críticas entregaron el resultado validado, pero conviene reducir su complejidad antes de reutilizarlas para migraciones más amplias.

## Próximos trabajos candidatos

- Decidir y documentar el destino de producción, respaldos, acceso y procedimiento de restauración de la base migrada.
- Como tarea separada, refactorizar las tres funciones de complejidad alta y conservar los mismos resultados de migración y validación.
- Revisar el informe agrupado de discrepancias solo si se decide corregir datos; las correcciones requerirían aprobación explícita y un registro de valores anteriores y nuevos.

Estos puntos son recomendaciones y decisiones futuras; no forman parte de una migración incompleta.
