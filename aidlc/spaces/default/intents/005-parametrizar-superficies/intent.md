# Intent 005 — Parametrizar la superficie de los inmuebles

> **Áreas:** Base de datos
> **Vídeo final obligatorio:** false

**Fase actual: SPECIFICATION (Especificación)**

## 1. Intención
Rellenar los campos de superficie que ya existen en la base de datos (`built_area_m2` y `plot_area_m2`) a partir de los metros cuadrados que ya aparecen en el texto del inmueble. El título visible y la descripción deben permanecer intactos: el dato se parametriza en la base para poder consultarlo o filtrarlo, sin reescribir esos textos.

## 2. Contexto
- La tabla `properties` ya contiene las columnas `built_area_m2` y `plot_area_m2`, pero actualmente están a `NULL` en los 447 inmuebles.
- El texto que muestra los metros cuadrados es `short_description_original` (el título visible), por ejemplo: `<p>Piso de 65 M², 2 dormitorios, 1 baño.</p>`.
- `title_original` no contiene M² en ningún registro. La descripción larga (`description_original`) solo contiene M² en 4 inmuebles, que también lo tienen en el texto corto.
- Los textos originales son la fuente visible y no se deben modificar.
- Hay 3 terrenos (ids 300, 374 y 434) cuya superficie es de parcela, no construida.
- La base SQLite local de desarrollo está en `ideal-casa-database/data/ideal-casa.sqlite`.

## 3. Resultado esperado
Un script reproducible que lea el título y la descripción, extraiga la superficie en m² y rellene el campo correspondiente: `built_area_m2` para inmuebles construidos y `plot_area_m2` para terrenos. El script podrá ejecutarse por separado contra la SQLite existente y será invocado desde `migrate.py` para futuras reproducciones.

## 4. Alcance
### Dentro del alcance
- Crear `ideal-casa-database/scripts/extract_areas.py` con la lógica de extracción y la función `populate_areas(conn)`.
- Importar y llamar a `populate_areas(conn)` desde `migrate.py` al final de la migración.
- Permitir la ejecución independiente del script contra la SQLite existente.
- Fuente principal: `short_description_original`; fuente de respaldo: `description_original`.
- Destino: `built_area_m2` para inmuebles construidos y `plot_area_m2` para terrenos.
- Normalizar formatos como `65 M²`, `<span>140</span> M²` y `36.000 M²`.
- No modificar `title_original`, `short_description_original` ni `description_original`.
- Validar los 447 inmuebles y dejar un informe de valores extraídos y no extraídos.

### Fuera del alcance
- Reescribir, corregir o eliminar los textos originales.
- Remigrar toda la base de datos si no es necesario.
- Incorporar otros campos de superficie no aprobados.

## 5. Criterios de aceptación
- Existe un script reproducible que extrae la superficie y rellena el campo correspondiente.
- Los 447 inmuebles con M² en el título tienen el campo destino rellenado; los casos no extraíbles quedan documentados.
- Los textos originales no han cambiado.
- `migrate.py` invoca la lógica de extracción para futuras reproducciones.
- La validación deja evidencia de conteos y resultados.
- **Evidencia posterior a CONSTRUCTION**: entregar un vídeo o una captura de pantalla verificable que muestre **ambas** cosas: la fila de la base de datos con el campo de superficie relleno y el título del inmueble con sus metros cuadrados. Cuanta más integridad de datos demuestre, mejor (conteos, valores extraídos, textos originales sin cambios, terrenos en `plot_area_m2`, etc.).

## 6. Decisiones y preguntas
### Confirmadas
- No hay entorno de producción todavía; el alcance es la SQLite local de desarrollo (`ideal-casa-database/data/ideal-casa.sqlite`).
- Destino: `built_area_m2` para inmuebles construidos y `plot_area_m2` para los 3 terrenos.
- La evidencia posterior a CONSTRUCTION debe mostrar ambas cosas: la fila de la base de datos con el campo relleno y el título del inmueble con sus metros cuadrados. Debe aportar la mayor integridad de datos posible.
- Para la evidencia se elegirá un inmueble representativo, salvo que se indique uno concreto.

### Pendientes
- Ninguna.

## 7. Responsables y participantes
- Solicitante y responsable de las decisiones: Juan Antonio Duran Ramirez.
- Análisis y preparación: asistente.
