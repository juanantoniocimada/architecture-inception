# Intent 001 — Migración de datos inmobiliarios de PrestaShop

> **Áreas:** Base de datos
> **Vídeo final obligatorio:** true

**Fase actual: OUTCOME_REVIEW (Revisión de resultados)**

## 1. Intención
Extraer los datos inmobiliarios útiles del sistema PrestaShop y trasladarlos, tras acordar su modelo y reglas, a una base nueva y ligera para Ideal Casa. La migración debe preservar las relaciones entre inmuebles, categorías, características, URLs e imágenes sin replicar tablas ni conceptos de comercio que no correspondan.

## 2. Contexto
- **Situación actual**: La migración reproducible generó `ideal-casa-database/data/ideal-casa.sqlite` con el esquema aprobado de siete tablas. La fuente antigua incluye el volcado `ideal-casa-database-source/chicoind_ideal.sql`, el árbol `ideal-casa-source/` y `ideal-casa-source/img/p/`. La fuente primaria para contrastar las imágenes es el árbol local `ideal-casa-source`; el usuario indicó no usar `ideal-casa-frontend` ni navegador para esta comprobación.
- **Observado en el análisis inicial**: El dump declara 259 tablas. El catálogo incluye 447 productos (441 activos y 6 inactivos), relaciones de categoría y características, además de 7.154 registros de imagen. Los datos inmobiliarios están repartidos entre producto, textos, categorías, características e imágenes. La jerarquía categórica expresa tipo, localidad y a menudo operación. En seis productos, categoría y título/slug discrepan sobre operación; durante la migración se encontró además un conflicto entre título y slug para la ref. 1466; cuatro categorías no expresan operación, aunque el título/slug sí. Las características estructuradas contienen ascensor, dormitorios, baños y piscina. El cruce del texto corto detecta 3 discrepancias adicionales de dormitorios y 7 claras de baños, dos casos ambiguos de “baño y aseo”, además de la ref. 533 ya anotada. El código de PrestaShop explica cómo formar rutas a partir del ID de imagen. La muestra local reproducible de cinco portadas y sus rutas quedó documentada en `audit.md`.
- **Calidad y límites observados**: La validación de construcción encuentra 10 imágenes asociadas sin JPG original local y 9 productos sin imagen asociada. El conteo inicial de 3 JPG numerados sin registro no se reprodujo al validar: los archivos JPG numéricos de `img/p/` tienen fila en `ps_image`. Aparecen relaciones de categoría y característica para los IDs de producto 587 y 618, que no están en `ps_product`. Los textos cortos incluyen medidas y datos de dormitorios/baños, pero requieren contraste con las características estructuradas. La copia local no contiene los directorios raíz `themes/`, `modules/`, `controllers/` ni `override/`; la ausencia de esos componentes limita el contraste de comportamiento histórico, pero no cambia la fuente local indicada para verificar archivos de imagen.
- **Restricciones confirmadas**: No modificar la base de origen. No copiar el esquema antiguo tal cual. No inventar, eliminar ni reinterpretar asociaciones dudosas. Conservar IDs antiguos únicamente para trazabilidad cuando haga falta. No incorporar campos futuros sin consultarlos.
- **Evidencia**: `fuente-legacy-datos.md`, el dump SQL, las clases `Image.php` y `Link.php`, `img/p/`, la muestra aleatoria local documentada en `audit.md` y las comprobaciones locales de la SQLite actual.

## 3. Resultado esperado de esta fase
Construir el esquema y migrar el catálogo con scripts reproducibles, trazabilidad por IDs de origen y validaciones. La construcción está completada. La búsqueda pública por la ref. 13302, la correspondencia con el registro SQLite y el vídeo de regresión quedaron comprobados y enlazados en Audit.

## 4. Alcance
### Dentro del alcance
- Analizar el catálogo y las relaciones inmobiliarias del dump sin mostrar ni trasladar datos personales ajenos al catálogo.
- Contrastar categorías, inmuebles, características, slugs/URLs y fotos con el código antiguo y `ideal-casa-source`; para las fotos, no usar navegador ni `ideal-casa-frontend`.
- Implementar el esquema ligero aprobado, el mapa de IDs de origen y reglas de validación reproducibles según el backlog.
- Consultar discrepancias y decisiones que afecten a la selección, interpretación o identificación de los datos.
- Crear scripts reproducibles de creación, migración y validación; verificar los vínculos, archivos y URLs.

### Fuera del alcance
- Replicar las 259 tablas de PrestaShop o migrar automáticamente el dominio comercial (clientes, pedidos, pagos, carritos, etc.).
- Modificar el dump o la base de origen.
- Asumir que todos los productos son inmuebles publicables o que un precio cero significa una condición comercial concreta.
- Asociar fotos por nombre o posición sin relación de origen y comprobación suficiente.
- Incorporar campos futuros no aprobados.

## 5. Criterios de aceptación
- Se presenta un inventario verificable de los datos inmobiliarios, sus relaciones y las limitaciones de las fuentes.
- Se aprobó un esquema nuevo con relaciones explícitas entre inmuebles, categorías, características e imágenes, además de trazabilidad de origen.
- Las reglas distinguen los valores estructurados de los extraídos de texto, categorías, títulos o URLs; se conservan todos los valores originales. Los campos normalizados siguen las reglas aprobadas y las diferencias quedan registradas con su procedencia.
- El esquema aprobado conserva textos y rutas/URLs originales útiles para la trazabilidad; las rutas de imágenes se copian tal como figuran en el origen. La existencia de los archivos se documenta como una comprobación separada, sin invalidar vínculos ausentes en la copia local. Las discrepancias se agrupan en un solo riesgo con informe Markdown descargable.
- El esquema y las reglas principales fueron aprobados antes de planificar su implementación.
- La migración aprobada dispone de scripts reproducibles y validaciones de integridad, recuento, referencias, portadas, archivos y URLs; las limitaciones restantes quedan documentadas.
- **Demostración final aprobada por el usuario**: levantar la base nueva y Datasette; ejecutar una prueba de regresión de la web con Playwright buscando la referencia **13302**; abrir la ficha encontrada y verificar que corresponde al mismo inmueble que el registro de la base migrada. Grabar un vídeo que muestre la ficha web y el registro de base de datos correspondiente, además de las capturas acordadas, sin exponer datos sensibles. La ruta del buscador y el entorno web se concretarán en DESIGN. Si la web disponible no permite esa búsqueda o no se puede demostrar la correspondencia, registrar el bloqueo; no simular el resultado.
- **Vídeo final obligatorio: true**. La evidencia se generará durante la validación, después de que existan la base migrada y la búsqueda web comprobable.

## 6. Aspectos a concretar
- **Supuesto provisional de alcance**: incluir todas las categorías que representen inmuebles (viviendas, terrenos, garajes, locales, oficinas, naves y otras).
- **Decisión confirmada**: migrar los 447 productos, incluidos los 6 inactivos, y conservar su estado activo/inactivo en el modelo nuevo.
- **Decisión confirmada**: los 294 precios de origen iguales a cero se copiarán literalmente como `0`; no se convertirán a desconocido ni se interpretarán como gratuitos. Su posible ambigüedad queda en el registro de riesgos (DEC-009).
- Las relaciones huérfanas de los IDs 587 y 618 se conservarán en el registro de incidencias de migración, sin asociarlas a inmuebles nuevos (DEC-008).
- **Imágenes — decisión confirmada (DEC-010)**: conservar los vínculos SQL y rutas originales de todos los archivos enlazados, incluso si el JPG no está en la copia local; no sustituirlos ni dejarlos pendientes. No se encontró ningún JPG numérico sin relación en la copia validada; los 9 inmuebles sin vínculo permanecen sin asociación inventada.
- **Riesgo agregado de discrepancias (RISK-001)**: agrupa las diferencias de categoría/título/slug y texto corto/características estructuradas. Se conserva cada fuente por separado y sin corrección. La tabla ordenada con valores y pasos de resolución está en `discrepancias.md` y se descargará desde la tarjeta del riesgo en el dashboard.
- **Esquema aprobado como base de diseño**: siete tablas (`properties`, `categories`, `property_categories`, `property_features`, `property_images`, `migration_source_map` y `migration_issues`), con columnas y reglas detalladas en [`esquema-propuesto.md`](./esquema-propuesto.md). Las uniones se realizan mediante IDs nuevos/foráneos y el mapa de origen, nunca por la referencia comercial, que no es única.
- **Normalización aprobada**: conservar el texto original; usar los valores numéricos de las características estructuradas en campos tipados y registrar los conflictos; dejar `operation` en `NULL` en los conflictos entre categoría, título o slug, incluidos los siete identificados durante construcción.
- **RISK-001 — tratamiento acordado**: conservar categoría, título/slug y descripciones originales. La operación normalizada queda `NULL` en los conflictos identificados (seis entre categoría y título/slug, más el caso título/slug de la ref. 1466); dormitorios/baños normalizados proceden de las características estructuradas mientras el texto original se conserva y el conflicto se registra.
- ¿Qué campos inmobiliarios adicionales serían útiles en el futuro? No se incorporarán hasta tener aprobación explícita.
- ¿SQLite es solo el destino local de desarrollo o también el destino de producción?
- **Demostración aprobada**: búsqueda por ref. 13302, ficha web y fila de SQLite/Datasette coincidentes, mostradas en el mismo vídeo Playwright; los criterios están en `visual-evidence.json`.

## 7. Responsables y participantes
- Solicitante y responsable de las decisiones de negocio: Juan Antonio Duran Ramirez.
- Análisis y preparación de propuesta: asistente Codex.

## Estado de decisiones
- **Backlog de implementación**: [`backlog.json`](./backlog.json), generado en SPECIFICATION conforme a las reglas AI-DLC.
- **Confirmado por el usuario**: esquema nuevo, ligero y propio de inmobiliaria; no copiar PrestaShop tal cual; mantener integridad mediante relaciones explícitas y trazabilidad; no modificar la fuente; consultar decisiones que cambien datos o identificación; tomar como fuentes iniciales el dump del 2026-12-06 y la copia local de PrestaShop.
- **Observado, no decisión**: recuentos, estructura del dump, rutas, campos y discrepancias descritos en el contexto.
- **Pendiente**: decidir campos futuros (no se añaden por defecto), confirmar si SQLite será también el destino de producción y verificar en CONSTRUCTION que el sitio público permite buscar la ref. 13302 y seleccionar una ficha sin ambigüedad; la ruta no se pudo inspeccionar durante DESIGN. Confirmado: esquema y columnas aprobados, unión por IDs internos, regla de normalización para discrepancias, migrar los 447 productos y conservar su estado, preservar relaciones huérfanas como incidencias, copiar precios cero como `0` y mantener las rutas de imágenes originales.
