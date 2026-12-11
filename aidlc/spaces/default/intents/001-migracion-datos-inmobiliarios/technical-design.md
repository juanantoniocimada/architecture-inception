# Diseño técnico — Migración de datos inmobiliarios

## Objetivo y límites

Construir la nueva base SQLite con las siete tablas aprobadas en [`esquema-propuesto.md`](./esquema-propuesto.md). El dump SQL y el árbol `ideal-casa-source` son entradas de solo lectura. El destino de desarrollo es `ideal-casa-database/data/ideal-casa.sqlite`; el README local lo documenta como SQLite de desarrollo, no como una decisión de producción. No se añaden campos futuros ni se despliega a hosting.

## Fuentes y destino

- SQL origen: `ideal-casa-database-source/chicoind_ideal.sql`.
- Evidencia de rutas/archivos: `ideal-casa-source/` (mantener la regla de no usar navegador ni `ideal-casa-frontend` para la verificación de fotos).
- DDL destino: `ideal-casa-database/schema.sql`.
- Scripts reproducibles que se crearán: `ideal-casa-database/scripts/migrate.py` y `ideal-casa-database/scripts/validate.py`, más consultas de comprobación bajo `ideal-casa-database/validation/`.
- Interfaz de inspección local: `ideal-casa-database/start-ui.sh` (Datasette en `127.0.0.1:8001`, solo local).

## Flujo de migración

1. Verificar que la base destino no contenga datos ajenos a esta ejecución; crear una copia de seguridad antes de reemplazar cualquier destino existente. El script debe negarse a sobrescribir una base poblada sin una acción explícita.
2. Leer el dump como fuente inmutable. Extraer exclusivamente las filas y relaciones aprobadas de productos, categorías, características, imágenes y tablas auxiliares necesarias para reconstruirlas; no importar clientes, pedidos ni otras áreas comerciales. Registrar versión/hash de las entradas en el informe de ejecución, sin copiar datos personales.
3. Crear el esquema aprobado en una transacción SQLite con `PRAGMA foreign_keys=ON`. Cargar primero entidades padre, después relaciones; usar tablas temporales o estructuras en memoria para resolver IDs de origen a IDs nuevos.
4. Asignar IDs internos deterministas de forma reproducible a partir del orden estable de IDs de origen, pero persistir siempre el enlace explícito en `migration_source_map`. Las relaciones nuevas se escriben solo mediante claves foráneas. La referencia comercial, incluida 13302, no es clave y no se usa para vincular filas.
5. Aplicar las reglas aprobadas: 447 productos con activo/inactivo preservado; los 294 ceros como cero; textos y rutas originales intactos; características tipadas desde los campos estructurados; operación `NULL` en los seis conflictos aprobados; incidencias RISK-001 y los huérfanos 587/618 registrados sin inventar destinos.
6. Conservar vínculo, ruta, posición y portada SQL de las imágenes. La presencia del JPG se informa aparte; los 10 archivos ausentes, cero JPG numéricos no relacionados hallados en la comprobación actual y 9 inmuebles sin imagen no cambian las asociaciones. No descargar ni copiar imágenes durante la migración.
7. Confirmar la transacción únicamente si todas las validaciones estructurales pasan. Escribir un informe con recuentos, errores, rutas y discrepancias preservadas. Una ejecución repetida sobre una salida limpia debe producir el mismo contenido lógico; sobre una base existente debe parar de forma segura.

## Integridad y consultas

La identidad operacional de un inmueble es `properties.id`. `migration_source_map` traduce `(source_system, source_table, source_id)` a ese ID. Las categorías se conectan por `property_categories`; las características y fotos referencian `properties.id` directamente. Claves foráneas y unicidades compuestas se definen en el DDL aprobado.

Las consultas de pantalla deben agregar cada relación uno-a-muchos por separado o consultar cada tabla en bloques separados. No unir categorías × características × imágenes en una sola consulta plana, porque multiplicaría filas. Para ref. 13302, resolver primero el registro desde su referencia no única y confirmar que el mapa de origen apunta a `ps_product.id_product=456`; después cargar por separado sus categorías, atributos y fotos. Si aparecen varios anuncios con esa referencia, mostrar el producto de origen mapeado y la duplicidad; no elegir por coincidencia de referencia solamente.

## Plan de validación técnica

- Comparar recuentos de origen y destino, incluidos los seis inactivos y los ceros literales.
- Ejecutar `PRAGMA foreign_key_check`; verificar mapeos completos, ausencia de destinos sin origen, unicidad de asociaciones y que las relaciones huérfanas se informan y no se conectan.
- Comparar por IDs de origen las categorías, características e imágenes; asegurar que discrepancias conocidas continúan anotadas y sin corrección automática.
- Validar la derivación de rutas conforme al código fuente de PrestaShop y documentar por separado existencia local y URL conservada.
- Probar una reconstrucción desde base limpia y confirmar idempotencia lógica mediante hashes de contenido ordenado. Los informes nunca deben mostrar información personal fuera del catálogo.

## Plan de demostración visual aprobado

1. Levantar la base migrada y Datasette local, mostrar el esquema y la fila con sus relaciones.
2. Con Playwright abrir el buscador web de Ideal Casa, introducir `13302`, abrir la ficha y contrastar el registro resuelto por el mapa de origen.
3. Grabar una captura y un vídeo continuo `.webm` o `.mp4` que muestren ficha y fila relacionada, con discrepancias visibles y sin datos sensibles. Guardarlos en `evidence/` y enlazarlos desde `audit.md`.

### Resolución de la ruta web en CONSTRUCTION

La inspección de la página pública confirmó el formulario `#searchbox`, el campo `#search_query_top` y el enlace de búsqueda `/buscar`. Playwright ingresó `13302` y abrió `http://www.ideal-casa.es/venta-piso-ronda-13302.html`. La prueba comparó el título y el texto corto con la fila nueva obtenida desde el mapa `ps_product/456 → properties/308`, incluyendo `operation = NULL` para no ocultar la discrepancia. La ficha y el registro se ven juntos en `evidence/ideal-casa-13302-regression.webm`; las rutas, posiciones y portadas de las 19 imágenes se capturaron en `evidence/fotos-verificadas.png`.

El frontend local sigue sin tener buscador; la regresión utiliza la web pública observada y no añade comportamiento nuevo al frontend.

## Decisiones fuera de este diseño

- SQLite de producción/hosting: pendiente; este diseño usa SQLite solo para reproducir y verificar localmente.
- Nuevos campos inmobiliarios: no incluidos; necesitan aprobación explícita.
- Corrección de discrepancias u orfandades: no autorizada; se copian valores e incidencias acordados.
