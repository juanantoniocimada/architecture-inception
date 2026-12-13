# Evidencia de construcción — Intent 003

## Resultado

El prototipo Angular está implementado como aplicación cliente y consume la API local existente. Se añadió listado, filtros, jerarquía de categorías de Ronda, búsqueda global, paginación, tamaño y ordenación, y vista de detalle con galería. El proxy de desarrollo usa `http://127.0.0.1:3020`.

La instancia NestJS de demostración se inició sobre la base SQLite existente y el directorio local `ideal-casa-source` como raíz de medios. Durante esta comprobación solo se consultaron endpoints GET; no se modificaron la base ni los archivos de origen. El servicio que ya atendía el puerto 3018 no podía resolver medios legacy porque no tenía configurada esa raíz, por lo que se usó el puerto 3020 para la prueba visual.

## Comprobaciones manuales observadas

- La carga inicial consultó pisos en alquiler en Ronda y mostró 187 resultados.
- Seleccionar 3 dormitorios actualizó el listado y el parámetro `filters[bedrooms]=3` (75 resultados en ese contexto).
- Seleccionar «Comprar piso en Ronda» cambió la operación; combinada con 3 dormitorios mostró 5 resultados.
- La referencia `13302` produjo un resultado, abrió `/properties/308` y mostró el título devuelto por la API: «Venta de piso en Ronda | 13302».
- Se comprobaron también tamaño de página, ordenación, paginación, precio mínimo, dormitorios, baños y ascensor; cada control cambió la consulta enviada al API.
- El detalle de la referencia 13302 cargó la imagen servida por `/api/v1/media/6406` desde la raíz local de medios.
- El build de Angular terminó correctamente usando el Node 24.24 disponible en el entorno.

La API devuelve precio `0` y operación nula para la referencia 13302, aunque el título indica «Venta» y sus categorías señalan alquiler. La vista conserva los datos recibidos y no intenta corregir esa discrepancia.

## Evidencia visual solicitada

- Captura del listado con la referencia 13302: [listado-ref-13302.png](visual-evidence/listado-ref-13302.png)
- Vídeo del flujo desde el listado hasta el detalle: [listado-a-detalle-ref-13302.webm](visual-evidence/listado-a-detalle-ref-13302.webm)

## Ejecución local

- Frontend: `http://127.0.0.1:4300/`
- API de demostración: `http://127.0.0.1:3020/api/v1/`
- Los procesos locales quedaron iniciados para facilitar la revisión.
