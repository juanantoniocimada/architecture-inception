# Audit — Backend inmobiliario de Ideal Casa

## Descubrimiento inicial

### Mensaje del usuario

El usuario adjuntó el prompt completo `/intent` para construir el backend y respondió «go» para iniciarlo.

### Respuesta de Codex

Inicié el análisis en DISCOVERY. El backend actual es un starter NestJS, el frontend es un shell Angular y la base SQLite tiene siete tablas inmobiliarias. La evidencia de migración indica que el inmueble que se usará para la prueba de endpoint es la referencia 13302, producto origen 456, `properties.id=308`. Todavía no he cambiado código ni esquema.

### Evidencia observada

- `ideal-casa-backend/src/app.controller.ts`: GET raíz devuelve el saludo del starter.
- `ideal-casa-frontend/src/app/app.html`: solo contiene título y `router-outlet`.
- `ideal-casa-database/schema.sql`: siete tablas y relaciones explícitas de propiedades, categorías, características, imágenes y trazabilidad.
- `ideal-casa-database/reports/validation-report.json`: validación guardada con 447 propiedades y 0 errores; la referencia 13302 mapea a `properties.id=308`.
- Consulta local de solo lectura al registro 308: tipo `piso`, localidad `Ronda`, precio `0`, operación `NULL`, 19 imágenes y valores estructurados de ascensor, dormitorios, baños y piscina.
- En el primer intento, la herramienta de navegación no logró abrir la URL. Después se obtuvo el HTML por HTTP de solo lectura y se verificó la página: filtros Price (200–255 € en esa respuesta), Baños y Ascensor (Sí/No), más opciones deshabilitadas por disponibilidad de resultados.
- La página pública lleva `id_category_layered=28`; mediante `migration_source_map` el ID de origen 28 corresponde a `categories.id=25`, «Alquilar loft en Ronda». El ID nuevo 28 es «Alquilar casa en Ronda»; por ello la ruta debe resolverse por slug/mapeo, nunca por igualdad numérica entre IDs.
- Se observaron enlaces de categoría como «Apartamento en Ronda» y «Piso en Ronda» en la página y en la home; la página de categoría ofrece orden por precio, nombre y referencia, además del campo antiguo `quantity`.

### Decisiones aún no tomadas

Quedan pendientes la estrategia de URL/identidad pública de los endpoints y la decisión sobre extraer superficies desde textos. La base, entorno local, alcance solo endpoints, falta de autenticación local, precio cero literal y visibilidad por estado ya tienen respuesta del usuario.

### Limitación de registro

El runtime no expone una integración automática de mensajes para `record-message`. Este audit conserva el intercambio conocido y los eventos generados por el motor; no representa telemetría exacta de duración de modelo/herramientas/persona.

### Mensaje del usuario — decisión de base de datos

El usuario respondió «esa» a la pregunta sobre la base de datos; se interpreta como confirmación de SQLite, la base existente. Concretó que el entorno es local; la ruta del fichero debe quedar configurable.

El usuario confirmó que no quiere interfaz de administración en este alcance; se implementarán endpoints para una interfaz futura.

El usuario decidió no proteger con autenticación los endpoints de administración en el alcance local. Se documenta como una decisión limitada a uso local; no se debe exponer el servidor fuera de ese entorno.

El usuario confirmó que los precios `0` deben tratarse literalmente y participar en filtros de precio.

El usuario confirmó mostrar solo inmuebles activos en listados públicos por defecto y permitir que la administración consulte también los inactivos.

El usuario aprobó añadir campos separados para superficie construida y parcela. Solo se normalizarán medidas cuyo tipo esté explícito en el origen; se conservarán textos originales y los casos ambiguos no recibirán un valor inventado.

## Eventos del motor determinista

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-10T14:30:00.065Z`

### Mensaje — user — 2026-12-10T14:30:00.228Z
> go

### Mensaje — user — 2026-12-10T14:31:09.483Z
> esa

### Decisión abierta
- ID: DEC-001
- Pregunta: ¿Qué base de datos se usará para el backend?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: assistant
- Fecha: 2026-12-10T14:31:09.627Z

### Mensaje — user — 2026-12-10T14:32:04.196Z
> entorno local

### Mensaje — assistant — 2026-12-10T14:32:04.344Z
> Entiendo que eliges SQLite, la misma base que ya existe. Voy a registrar esa decisión; el entorno donde se ejecutará en producción sigue sin especificar, así que no lo asumiré.

### Mensaje — user — 2026-12-10T14:33:06.070Z
> no interfaz ., endpoints

### Decisión resuelta
- ID: DEC-001
- Pregunta: ¿Qué base de datos se usará para el backend?
- Resolución: Usar SQLite en entorno local; la ruta del archivo será configurable.
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: user
- Fecha: 2026-12-10T14:35:32.417Z

### Mensaje — user — 2026-12-10T14:35:39.459Z
> RESOLVE 002 DEC-001

### Mensaje — user — 2026-12-10T14:38:19.917Z
> no

### Decisión abierta
- ID: DEC-002
- Pregunta: ¿Deben protegerse con autenticación los endpoints de administración en el alcance local?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: assistant
- Fecha: 2026-12-10T14:38:20.052Z

### Decisión resuelta
- ID: DEC-002
- Pregunta: ¿Deben protegerse con autenticación los endpoints de administración en el alcance local?
- Resolución: No añadir autenticación para el alcance local; limitar el servidor a uso local.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: user
- Fecha: 2026-12-10T14:38:20.185Z

### Mensaje — assistant — 2026-12-10T14:38:45.840Z
> Anotado: el alcance tendrá endpoints de administración, sin interfaz ni autenticación, y el backend se ejecutará localmente. He registrado la decisión y el riesgo de mantener esas operaciones sin autenticación; la ejecución debe quedar limitada a loopback.

### Mensaje — user — 2026-12-10T14:39:37.780Z
> literal

### Decisión abierta
- ID: DEC-003
- Pregunta: ¿Cómo deben interpretarse los precios iguales a cero en los filtros?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: assistant
- Fecha: 2026-12-10T14:39:37.916Z

### Decisión resuelta
- ID: DEC-003
- Pregunta: ¿Cómo deben interpretarse los precios iguales a cero en los filtros?
- Resolución: El precio 0 es literal y debe participar como valor cero en los filtros de precio.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: user
- Fecha: 2026-12-10T14:39:38.051Z

### Mensaje — assistant — 2026-12-10T14:40:04.187Z
> Anotado: el precio 0 se tratará como literal y participará en los filtros.

### Mensaje — user — 2026-12-10T14:40:41.860Z
> si

### Decisión abierta
- ID: DEC-004
- Pregunta: ¿Qué estados deben mostrar los listados públicos y la administración?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: assistant
- Fecha: 2026-12-10T14:40:41.997Z

### Decisión resuelta
- ID: DEC-004
- Pregunta: ¿Qué estados deben mostrar los listados públicos y la administración?
- Resolución: Los listados públicos muestran solo inmuebles activos por defecto; los endpoints administrativos pueden consultar activos e inactivos.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: user
- Fecha: 2026-12-10T14:40:42.131Z

### Mensaje — assistant — 2026-12-10T14:44:02.144Z
> Sí, ahora pude verificarlo: en la página que enviaste aparecen exactamente los filtros de precio, baños y ascensor. También comprobé que el ID de categoría antiguo 28 se mapea a categories.id=25; en la base nueva, el ID 28 es otra categoría. Documenté este contraste y la propuesta inicial para el backend.

### Mensaje — assistant — 2026-12-10T14:46:29.879Z
> Sí, ahora pude verificarlo: la página muestra precio, baños y ascensor. La cobertura de la base y el mapeo de categorías están documentados; el HTML de la página usa el ID de origen 28, que mapea a categories.id=25.

### Mensaje — user — 2026-12-10T14:47:24.381Z
> ok

### Decisión abierta
- ID: DEC-005
- Pregunta: ¿Se aprueba añadir campos separados de superficie construida y superficie de parcela, rellenados solo con evidencia explícita?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Superficies
- Actor: assistant
- Fecha: 2026-12-10T14:47:24.544Z

### Decisión resuelta
- ID: DEC-005
- Pregunta: ¿Se aprueba añadir campos separados de superficie construida y superficie de parcela, rellenados solo con evidencia explícita?
- Resolución: Sí. Añadir campos separados de superficie construida y parcela; poblarlos solo cuando el tipo de superficie esté explícito en el origen y conservar siempre los textos originales.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Superficies
- Actor: user
- Fecha: 2026-12-10T14:47:24.701Z

### Mensaje — assistant — 2026-12-10T14:47:58.536Z
> Anotado: incorporaremos campos separados para superficie construida y parcela solo si la fuente identifica el tipo de medida; los originales se conservarán y los casos ambiguos no se normalizarán.

### Mensaje — user — 2026-12-10T14:48:44.767Z
> ok

### Decisión abierta
- ID: DEC-006
- Pregunta: ¿Cómo se identificará el detalle inmobiliario en la API?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: assistant
- Fecha: 2026-12-10T14:48:44.916Z

### Decisión resuelta
- ID: DEC-006
- Pregunta: ¿Cómo se identificará el detalle inmobiliario en la API?
- Resolución: La API de detalle usa el ID nuevo; la web puede conservar sus URLs públicas y resolverlas al inmueble mediante el backend.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Decisión-confirmada
- Actor: user
- Fecha: 2026-12-10T14:48:45.056Z

### Decisión abierta
- ID: DEC-007
- Pregunta: ¿Se aprueba una tabla home_sections para configurar las secciones públicas del inicio?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Secciones-del-home
- Actor: assistant
- Fecha: 2026-12-10T14:51:10.497Z

### Decisión resuelta
- ID: DEC-007
- Pregunta: ¿Se aprueba una tabla home_sections para configurar las secciones públicas del inicio?
- Resolución: Sí. Guardar las secciones configurables del inicio en una tabla home_sections con título, criterios de búsqueda validados (sin SQL libre), orden y estado de publicación; administrables mediante endpoints.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Secciones-del-home
- Actor: user
- Fecha: 2026-12-10T14:51:10.646Z

### Mensaje — user — 2026-12-10T14:51:10.790Z
> ok

### Decisión abierta
- ID: DEC-008
- Pregunta: ¿Qué datos incluirá el endpoint de detalle del inmueble?
- Resolución: Pendiente
- Requiere respuesta del usuario: false
- Fuente: intent.md#Ficha-de-inmueble
- Actor: assistant
- Fecha: 2026-12-10T14:52:27.438Z

### Decisión resuelta
- ID: DEC-008
- Pregunta: ¿Qué datos incluirá el endpoint de detalle del inmueble?
- Resolución: Devolver los datos disponibles del inmueble, categorías, características e imágenes con orden/portada, conservando los textos originales y los campos de superficie aprobados.
- Requiere respuesta del usuario: false
- Fuente: intent.md#Ficha-de-inmueble
- Actor: user
- Fecha: 2026-12-10T14:52:27.585Z

### Mensaje — user — 2026-12-10T14:52:27.725Z
> Sí, incluye todos esos datos

### Decisión abierta
- ID: DEC-009
- Pregunta: ¿Los endpoints de alta y modificación de inmuebles gestionarán también sus categorías, características e imágenes?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: assistant
- Fecha: 2026-12-10T14:52:47.027Z

### Mensaje — assistant — 2026-12-10T14:52:47.171Z
> Para alta y modificación de inmuebles, ¿los endpoints administrarán también vínculos de categorías, características e imágenes, o se limitarán a los campos principales del inmueble?

### Mensaje — user — 2026-12-10T14:54:23.833Z
> que se pueda gestioanr todo

### Decisión resuelta
- ID: DEC-009
- Pregunta: ¿Los endpoints de alta y modificación de inmuebles gestionarán también sus categorías, características e imágenes?
- Resolución: Los endpoints de administración permitirán crear y modificar todos los datos del inmueble y sus relaciones de categorías, características e imágenes, incluida la subida de archivos y la gestión de rutas, orden y portada. El borrado de inmuebles sigue fuera de alcance.
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: user
- Fecha: 2026-12-10T14:54:51.585Z

### Decisión abierta
- ID: DEC-010
- Pregunta: ¿Cómo se almacenarán los archivos de imagen subidos por administración?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: assistant
- Fecha: 2026-12-10T14:57:34.797Z

### Mensaje — assistant — 2026-12-10T14:57:34.931Z
> Para las imágenes nuevas, propongo guardarlas como archivos en una carpeta local configurable y guardar en SQLite solo la ruta relativa. El backend las serviría con una URL para el frontend. ¿Te parece bien?

### Decisión resuelta
- ID: DEC-010
- Pregunta: ¿Cómo se almacenarán los archivos de imagen subidos por administración?
- Resolución: Usar un volumen Docker con nombre en Dokploy para imágenes nuevas, montado en una ruta configurable del backend. SQLite almacenará rutas relativas y la API servirá las imágenes. El volumen persistirá entre despliegues y se podrá respaldar desde Dokploy.
- Requiere respuesta del usuario: true
- Fuente: intent.md#Preguntas-pendientes
- Actor: user
- Fecha: 2026-12-10T15:04:35.844Z

### Gate problem-and-evidence
- Estado: PASS
- Evidencia: file:audit.md
- Actor: assistant
- Fecha: 2026-12-10T15:05:38.412Z

### Mensaje — user — 2026-12-10T15:05:38.553Z
> NEXT

### Aprobación concedida
- ID: `84666637-0bde-4387-b527-2f012901b8e2`
- Acción: phase-transition
- Alcance: INTENT
- Actor: user
- Fecha: 2026-12-10T15:06:20.598Z

#### Transición de fase
- De: `DISCOVERY`
- A: `INTENT`
- Actor: usuario
- Aprobación: `84666637-0bde-4387-b527-2f012901b8e2`
- Fecha: 2026-12-10T15:06:37.861Z

### Gate intent-context-scope
- Estado: PASS
- Evidencia: file:intent.md
- Actor: assistant
- Fecha: 2026-12-10T15:06:58.968Z

### Mensaje — user — 2026-12-10T15:06:59.104Z
> NEXT

### Aprobación concedida
- ID: `f24484f0-9973-4efa-a349-59322fafa7c5`
- Acción: phase-transition
- Alcance: SPECIFICATION
- Actor: user
- Fecha: 2026-12-10T15:07:25.685Z

#### Transición de fase
- De: `INTENT`
- A: `SPECIFICATION`
- Actor: usuario
- Aprobación: `f24484f0-9973-4efa-a349-59322fafa7c5`
- Fecha: 2026-12-10T15:07:38.138Z

### Gate acceptance-and-backlog
- Estado: PASS
- Evidencia: file:traceability.json
- Actor: assistant
- Fecha: 2026-12-10T15:10:48.258Z

### Mensaje — user — 2026-12-10T15:10:48.391Z
> NEXT

### Aprobación concedida
- ID: `1b0380fd-3fba-47c2-b8fb-7a052a4a35c2`
- Acción: phase-transition
- Alcance: DESIGN
- Actor: user
- Fecha: 2026-12-10T15:11:22.732Z

#### Transición de fase
- De: `SPECIFICATION`
- A: `DESIGN`
- Actor: usuario
- Aprobación: `1b0380fd-3fba-47c2-b8fb-7a052a4a35c2`
- Fecha: 2026-12-10T15:11:34.065Z

### Decisión abierta
- ID: DEC-011
- Pregunta: ¿Se aprueba añadir property_images.storage_key nullable para guardar claves relativas de imágenes subidas sin alterar original_path?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Persistencia
- Actor: assistant
- Fecha: 2026-12-10T15:17:06.021Z

### Decisión abierta
- ID: DEC-012
- Pregunta: ¿Qué debe permitir la administración respecto al borrado de imágenes?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Decisiones-pendientes
- Actor: assistant
- Fecha: 2026-12-10T15:17:06.154Z

### Mensaje — assistant — 2026-12-10T15:17:06.282Z
> Para cerrar el diseño técnico necesito resolver dos puntos: aprobar o rechazar la columna property_images.storage_key, y decidir si la administración podrá borrar imágenes; los archivos legacy no se borrarían desde la API.

### Mensaje — user — 2026-12-10T15:20:04.485Z
> No vamos a desvincular las imágenes legacy. Estamos migrando y deben conservarse sus asociaciones.

### Decisión resuelta
- ID: DEC-011
- Pregunta: ¿Se aprueba añadir property_images.storage_key nullable para guardar claves relativas de imágenes subidas sin alterar original_path?
- Resolución: Sí. Añadir property_images.storage_key nullable para guardar claves relativas de imágenes nuevas subidas por administración; conservar original_path sin cambios para imágenes migradas y mantener intactas todas sus asociaciones legacy.
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Persistencia
- Actor: user
- Fecha: 2026-12-10T15:22:55.889Z

### Decisión resuelta
- ID: DEC-012
- Pregunta: ¿Qué debe permitir la administración respecto al borrado de imágenes?
- Resolución: La administración podrá dar de alta, ordenar, cambiar la portada y borrar imágenes actuales y nuevas. Al borrar una imagen legacy, se quitará su asociación en la base nueva, pero se conservará intacto el archivo de origen legacy; al borrar una imagen nueva, también se borrará el archivo del volumen. Las acciones no modifican la base ni los archivos de origen de PrestaShop.
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Decisiones-pendientes
- Actor: user
- Fecha: 2026-12-10T15:25:51.339Z

### Gate technical-design
- Estado: PASS
- Evidencia: file:technical-design.md
- Actor: assistant
- Fecha: 2026-12-10T15:27:13.291Z

### Decisión abierta
- ID: DEC-013
- Pregunta: ¿Apruebas que el admin gestione un catálogo de filtros tipados (boolean, number, text y select), reutilizando property_features para los valores y añadiendo property_filter_definitions más value_boolean?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Filtros-configurables
- Actor: assistant
- Fecha: 2026-12-10T15:35:00.848Z

### Decisión resuelta
- ID: DEC-013
- Pregunta: ¿Apruebas que el admin gestione un catálogo de filtros tipados (boolean, number, text y select), reutilizando property_features para los valores y añadiendo property_filter_definitions más value_boolean?
- Resolución: Aprobado. El administrador podrá gestionar un catálogo de filtros tipados (boolean, number, text y select), reutilizando property_features para los valores y añadiendo property_filter_definitions y value_boolean. Las claves, tipos y operadores se validarán; no se permitirá SQL libre. Desactivar un filtro conserva sus valores.
- Requiere respuesta del usuario: true
- Fuente: technical-design.md#Filtros-configurables
- Actor: user
- Fecha: 2026-12-10T15:36:02.868Z

### Aprobación concedida
- ID: `25f04fdb-482a-4644-a9bf-4820605ed113`
- Acción: phase-transition
- Alcance: CONSTRUCTION
- Actor: user
- Fecha: 2026-12-10T15:37:05.557Z

#### Transición de fase
- De: `DESIGN`
- A: `CONSTRUCTION`
- Actor: usuario
- Aprobación: `25f04fdb-482a-4644-a9bf-4820605ed113`
- Fecha: 2026-12-10T15:37:10.580Z

### Gate implementation
- Estado: PASS
- Evidencia: file:construction-report.md
- Actor: assistant
- Fecha: 2026-12-10T15:54:38.703Z

### Gate implementation
- Estado: PASS
- Evidencia: file:construction-report.md
- Actor: assistant
- Fecha: 2026-12-10T16:07:10.629Z

### Aprobación concedida
- ID: `5a05da8b-0f99-495f-9fce-ebb671887b33`
- Acción: phase-transition
- Alcance: TECHNICAL_REVIEW
- Actor: user
- Fecha: 2026-12-10T22:57:55.996Z

#### Transición de fase
- De: `CONSTRUCTION`
- A: `TECHNICAL_REVIEW`
- Actor: usuario
- Aprobación: `5a05da8b-0f99-495f-9fce-ebb671887b33`
- Fecha: 2026-12-10T22:57:59.565Z

### Gate quality-review
- Estado: PASS
- Evidencia: file:quality-review.json
- Actor: assistant
- Fecha: 2026-12-10T22:58:07.168Z

### Aprobación concedida
- ID: `29847dad-b0c3-4121-b080-8442f60624f3`
- Acción: phase-transition
- Alcance: BUSINESS_VALIDATION
- Actor: user
- Fecha: 2026-12-10T22:59:25.524Z

#### Transición de fase
- De: `TECHNICAL_REVIEW`
- A: `BUSINESS_VALIDATION`
- Actor: usuario
- Aprobación: `29847dad-b0c3-4121-b080-8442f60624f3`
- Fecha: 2026-12-10T22:59:30.058Z

### Gate business-validation
- Estado: PASS
- Evidencia: file:construction-report.md
- Actor: assistant
- Fecha: 2026-12-10T23:00:52.689Z

### Aprobación concedida
- ID: `ba7137c8-b016-4fb9-8dcb-bcb54e02898c`
- Acción: phase-transition
- Alcance: OUTCOME_REVIEW
- Actor: user
- Fecha: 2026-12-10T23:01:28.817Z

### Gate business-validation
- Estado: PASS
- Evidencia: file:business-validation.md
- Actor: assistant
- Fecha: 2026-12-10T23:08:08.693Z

#### Transición de fase
- De: `BUSINESS_VALIDATION`
- A: `OUTCOME_REVIEW`
- Actor: usuario
- Aprobación: `ba7137c8-b016-4fb9-8dcb-bcb54e02898c`
- Fecha: 2026-12-10T23:08:09.190Z

### Gate outcome-review
- Estado: PASS
- Evidencia: file:outcome-review.md
- Actor: assistant
- Fecha: 2026-12-10T23:09:09.902Z

### Aprobación concedida
- ID: `491feebd-59e9-47dc-aecb-b34397c19b5d`
- Acción: intent-complete
- Alcance: OUTCOME_REVIEW
- Actor: user
- Fecha: 2026-12-10T23:09:53.498Z

### Intent completado
- Fase: OUTCOME_REVIEW
- Aprobación: 491feebd-59e9-47dc-aecb-b34397c19b5d
- Fecha: 2026-12-10T23:09:58.864Z

<!-- motor-tables:start -->
### Decisiones registradas (generado automáticamente por sync)

| ID | Estado | Requiere usuario | Pregunta | Resolución |
| --- | --- | --- | --- | --- |
| DEC-001 | RESOLVED | Sí | ¿Qué base de datos se usará para el backend? | Usar SQLite en entorno local; la ruta del archivo será configurable. |
| DEC-002 | RESOLVED | No | ¿Deben protegerse con autenticación los endpoints de administración en el alcance local? | No añadir autenticación para el alcance local; limitar el servidor a uso local. |
| DEC-003 | RESOLVED | No | ¿Cómo deben interpretarse los precios iguales a cero en los filtros? | El precio 0 es literal y debe participar como valor cero en los filtros de precio. |
| DEC-004 | RESOLVED | No | ¿Qué estados deben mostrar los listados públicos y la administración? | Los listados públicos muestran solo inmuebles activos por defecto; los endpoints administrativos pueden consultar activos e inactivos. |
| DEC-005 | RESOLVED | No | ¿Se aprueba añadir campos separados de superficie construida y superficie de parcela, rellenados solo con evidencia explícita? | Sí. Añadir campos separados de superficie construida y parcela; poblarlos solo cuando el tipo de superficie esté explícito en el origen y conservar siempre los textos originales. |
| DEC-006 | RESOLVED | No | ¿Cómo se identificará el detalle inmobiliario en la API? | La API de detalle usa el ID nuevo; la web puede conservar sus URLs públicas y resolverlas al inmueble mediante el backend. |
| DEC-007 | RESOLVED | No | ¿Se aprueba una tabla home_sections para configurar las secciones públicas del inicio? | Sí. Guardar las secciones configurables del inicio en una tabla home_sections con título, criterios de búsqueda validados (sin SQL libre), orden y estado de publicación; administrables mediante endpoints. |
| DEC-008 | RESOLVED | No | ¿Qué datos incluirá el endpoint de detalle del inmueble? | Devolver los datos disponibles del inmueble, categorías, características e imágenes con orden/portada, conservando los textos originales y los campos de superficie aprobados. |
| DEC-009 | RESOLVED | Sí | ¿Los endpoints de alta y modificación de inmuebles gestionarán también sus categorías, características e imágenes? | Los endpoints de administración permitirán crear y modificar todos los datos del inmueble y sus relaciones de categorías, características e imágenes, incluida la subida de archivos y la gestión de rutas, orden y portada. El borrado de inmuebles sigue fuera de alcance. |
| DEC-010 | RESOLVED | Sí | ¿Cómo se almacenarán los archivos de imagen subidos por administración? | Usar un volumen Docker con nombre en Dokploy para imágenes nuevas, montado en una ruta configurable del backend. SQLite almacenará rutas relativas y la API servirá las imágenes. El volumen persistirá entre despliegues y se podrá respaldar desde Dokploy. |
| DEC-011 | RESOLVED | Sí | ¿Se aprueba añadir property_images.storage_key nullable para guardar claves relativas de imágenes subidas sin alterar original_path? | Sí. Añadir property_images.storage_key nullable para guardar claves relativas de imágenes nuevas subidas por administración; conservar original_path sin cambios para imágenes migradas y mantener intactas todas sus asociaciones legacy. |
| DEC-012 | RESOLVED | Sí | ¿Qué debe permitir la administración respecto al borrado de imágenes? | La administración podrá dar de alta, ordenar, cambiar la portada y borrar imágenes actuales y nuevas. Al borrar una imagen legacy, se quitará su asociación en la base nueva, pero se conservará intacto el archivo de origen legacy; al borrar una imagen nueva, también se borrará el archivo del volumen. Las acciones no modifican la base ni los archivos de origen de PrestaShop. |
| DEC-013 | RESOLVED | Sí | ¿Apruebas que el admin gestione un catálogo de filtros tipados (boolean, number, text y select), reutilizando property_features para los valores y añadiendo property_filter_definitions más value_boolean? | Aprobado. El administrador podrá gestionar un catálogo de filtros tipados (boolean, number, text y select), reutilizando property_features para los valores y añadiendo property_filter_definitions y value_boolean. Las claves, tipos y operadores se validarán; no se permitirá SQL libre. Desactivar un filtro conserva sus valores. |

### Transiciones de fase (generado automáticamente por sync)

| # | Desde | Hacia | Aprobación | Fecha |
| --- | --- | --- | --- | --- |
| 1 | DISCOVERY | INTENT | 84666637-0bde-4387-b527-2f012901b8e2 | 2026-12-10T15:06:37.861Z |
| 2 | INTENT | SPECIFICATION | f24484f0-9973-4efa-a349-59322fafa7c5 | 2026-12-10T15:07:38.138Z |
| 3 | SPECIFICATION | DESIGN | 1b0380fd-3fba-47c2-b8fb-7a052a4a35c2 | 2026-12-10T15:11:34.065Z |
| 4 | DESIGN | CONSTRUCTION | 25f04fdb-482a-4644-a9bf-4820605ed113 | 2026-12-10T15:37:10.580Z |
| 5 | CONSTRUCTION | TECHNICAL_REVIEW | 5a05da8b-0f99-495f-9fce-ebb671887b33 | 2026-12-10T22:57:59.565Z |
| 6 | TECHNICAL_REVIEW | BUSINESS_VALIDATION | 29847dad-b0c3-4121-b080-8442f60624f3 | 2026-12-10T22:59:30.058Z |
| 7 | BUSINESS_VALIDATION | OUTCOME_REVIEW | ba7137c8-b016-4fb9-8dcb-bcb54e02898c | 2026-12-10T23:08:09.190Z |
<!-- motor-tables:end -->
