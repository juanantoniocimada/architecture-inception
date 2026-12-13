# Diseño técnico propuesto — Backend Ideal Casa

**Estado: aprobado en DESIGN y en construcción.** La base SQLite de destino ya existente conserva sus tablas y datos; se aplicó una migración aditiva versionada para añadir superficies, filtros configurables, secciones de inicio y claves de almacenamiento para imágenes nuevas.

## 1. Contexto de partida

- El backend es un NestJS 11 recién generado: solo tiene el controlador raíz `GET /` y no conecta con datos.
- La SQLite de destino ya existente tenía siete tablas: `properties`, `categories`, `property_categories`, `property_features`, `property_images`, `migration_source_map` y `migration_issues`. Se mantiene el esquema y se le añadieron las estructuras aprobadas para superficies, filtros, secciones, valores booleanos y claves de almacenamiento.
- `property_images.original_path` conserva rutas relativas del origen, por ejemplo `img/p/2/9/8/298.jpg`. No se guarda el contenido binario de las fotos en SQLite.
- La validación actual informa 7.154 asociaciones de imagen: 7.144 archivos encontrados localmente y 10 rutas sin archivo local verificado; hay además 9 inmuebles sin asociación de imagen. El backend debe preservar estas diferencias y no inventar archivos.
- La base y las imágenes se configuran por entorno. El backend corre localmente en este alcance; se prevé que el volumen de imágenes pueda montarse en Dokploy más adelante.

## 2. Arquitectura NestJS

Separar controladores HTTP, servicios de aplicación y repositorios. Los controladores reciben DTOs y no construyen SQL.

| Pieza implementada | Responsabilidad |
|---|---|
| `DatabaseModule` | Abrir la SQLite existente desde `DATABASE_PATH`, activar claves foráneas y entregar la conexión mediante inyección. |
| `ApiModule` | Registrar el controlador y el servicio de los endpoints públicos y administrativos. |
| `ApiController` | Enrutar HTTP, validar IDs, recibir DTOs, archivos y delegar la lógica al servicio. |
| `ApiService` | Aplicar reglas y consultas SQLite preparadas, transacciones, filtros permitidos y serialización de las respuestas. |
| `api.dto.ts` | Validar cuerpos de alta y edición con `class-validator`; el servicio vuelve a validar invariantes del modelo. |

Para persistencia se propone `better-sqlite3` detrás de un proveedor y repositorios propios: la base ya está creada fuera del ORM, los listados necesitan consultas explícitas y las altas deben ser transaccionales. Las consultas usarán parámetros enlazados; las columnas de orden se seleccionarán de una lista fija. No se usará sincronización automática del esquema. NestJS permite integrar cualquier driver mediante proveedores y `better-sqlite3` documenta sentencias preparadas y transacciones ([NestJS: bases de datos](https://docs.nestjs.com/techniques/database), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)).

En `main.ts`: prefijo global `api/v1`, `ValidationPipe` con `transform`, `whitelist` y `forbidNonWhitelisted`, CORS limitado al origen local de la web y límites explícitos de página. NestJS documenta la validación global con `ValidationPipe` ([NestJS: validación](https://docs.nestjs.com/techniques/validation)).

## 3. Contrato HTTP propuesto

### Consulta pública

| Método y ruta | Uso |
|---|---|
| `GET /api/v1/home` | Secciones publicadas en orden, cada una con propiedades activas que coincidan con sus criterios. |
| `GET /api/v1/categories` | Categorías y jerarquía disponibles para navegación/filtros. |
| `GET /api/v1/filters` | Definiciones de filtros públicos habilitados: clave, etiqueta, tipo, opciones y orden. |
| `GET /api/v1/properties` | Listado paginado y búsqueda con filtros combinables. |
| `GET /api/v1/properties/:id` | Detalle por ID nuevo; incluye textos originales y relaciones verificadas. |
| `GET /api/v1/properties/by-slug/:slug` | Resolver un slug antiguo validado a un inmueble sin asumir equivalencia de IDs. |
| `GET /api/v1/media/:imageId` | Servir una imagen nueva desde el volumen o una legacy desde `LEGACY_MEDIA_ROOT`, comprobando que la ruta queda dentro del directorio configurado. |

Filtros permitidos: texto/referencia, tipo, localidad, operación, precio mínimo/máximo, superficies construida/parcela, dormitorios, baños, ascensor y otras claves estructuradas aprobadas. `0` es un precio literal; la ausencia de característica no equivale a `false`. Las superficies se filtran separadas y solo si el tipo está explícito. Orden permitido: precio, título y referencia en ascendente/descendente, con ID como desempate estable. No se incorporan orden por `quantity` ni SQL libre.

Las respuestas de listado incluyen `data` y `pagination` (`page`, `pageSize`, `total`). Los resultados públicos se limitan a activos. Las fichas incluyen `categories`, `features` e `images` con orden y portada, junto a textos originales y superficies aprobadas. La operación conflictiva de la ref. 13302 permanece `null`, según el dato migrado.

#### Ejemplo real de detalle — `properties.id=308`

Este ejemplo usa el inmueble real vinculado a `ps_product.id_product=456`, referencia `13302`. Es la respuesta comprobada de `GET /api/v1/properties/308`. Se muestran 3 de sus 19 imágenes para que el ejemplo sea legible. La operación queda `null` porque categoría y título discrepan; el precio `0` se devuelve literalmente. La API local responde actualmente con las 19 imágenes y sus rutas.

```json
{
  "data": {
    "id": 308,
    "reference": "13302",
    "title": "Venta de piso en Ronda | 13302",
    "slug": "venta-piso-ronda-13302",
    "propertyType": "piso",
    "operation": null,
    "locality": "Ronda",
    "price": 0,
    "active": true,
    "builtAreaM2": 90,
    "plotAreaM2": null,
    "shortDescriptionOriginal": "<p>Piso de 90 M², 3 dormitorios, 1 baño.</p>",
    "descriptionOriginal": "<p>Sensacional piso en pleno centro de ronda consta de salón comedor con ventanal exterior ,cocina independiente y 3 amplios dormitorios con armarios empotrados,baño reformado con plato de ducha , Se vende totalmente amueblado ,1 armario empotrado en el recibidor,plaza de garaje en el mismo edificio ,trastero en la terraza ,edificio con ascensor,muy luminoso y acogedor.</p>",
    "categories": [
      {
        "id": 23,
        "name": "Alquilar piso en Ronda",
        "slug": "alquilar-piso-ronda"
      }
    ],
    "features": [
      { "key": "elevator", "value": true, "originalName": "Ascensor :", "originalValue": "Sí" },
      { "key": "bedrooms", "value": 3, "originalName": "Dormitorios :", "originalValue": "3" },
      { "key": "bathrooms", "value": 1, "originalName": "Baños :", "originalValue": "1" },
      { "key": "pool", "value": false, "originalName": "Piscina :", "originalValue": "No" }
    ],
    "images": [
      { "id": 6404, "path": "img/p/1/0/8/6/1/10861.jpg", "position": 1, "isCover": false },
      { "id": 6405, "path": "img/p/1/0/8/6/2/10862.jpg", "position": 2, "isCover": false },
      { "id": 6406, "path": "img/p/1/0/8/6/3/10863.jpg", "position": 3, "isCover": true }
    ]
  }
}
```

Un elemento de la lista `data` de `GET /api/v1/properties` reutilizará estos campos inmobiliarios y añadirá la paginación en `pagination`; el endpoint de detalle devolverá todas las imágenes y relaciones disponibles.

### Administración local

| Método y ruta | Uso |
|---|---|
| `GET /api/v1/admin/properties` | Consultar activos e inactivos. |
| `GET /api/v1/admin/properties/:id` | Consultar detalle administrativo, incluidos inmuebles inactivos. |
| `POST /api/v1/admin/properties` | Alta de inmueble y relaciones de categorías/características. |
| `PATCH /api/v1/admin/properties/:id` | Modificar los campos y relaciones del inmueble. |
| `GET /api/v1/admin/filters` | Consultar las definiciones de filtro, incluidas las deshabilitadas. |
| `POST /api/v1/admin/filters` | Añadir una definición para una característica con tipo, etiqueta, opciones y operadores permitidos. |
| `PATCH /api/v1/admin/filters/:key` | Cambiar etiqueta, opciones, orden o estado sin borrar los valores guardados en inmuebles. |
| `POST /api/v1/admin/properties/:id/images` | Subir una imagen y asociarla al inmueble. |
| `PATCH /api/v1/admin/properties/:id/images/:imageId` | Cambiar orden o portada. |
| `DELETE /api/v1/admin/properties/:id/images/:imageId` | Borrar el vínculo; si la imagen es nueva, borrar también su archivo del volumen; si es legacy, conservar el archivo de origen. |
| `GET /api/v1/admin/home-sections` | Consultar configuración, incluidas secciones no publicadas. |
| `POST /api/v1/admin/home-sections` | Crear sección con título, criterios validados, orden y publicación. |
| `PATCH /api/v1/admin/home-sections/:id` | Modificar esos datos. |

#### Filtros configurables por administración

El admin podrá añadir, editar, ordenar y habilitar/deshabilitar filtros de características sin desplegar código, siempre que usen uno de los tipos admitidos. Cada definición incluirá clave estable, etiqueta visible, tipo, opciones (si aplica), operadores permitidos, orden y visibilidad pública. Para filtrar inmuebles, la administración añadirá el valor correspondiente a cada ficha. Las secciones del inicio podrán referenciar estas mismas claves. Desactivar un filtro lo oculta de la búsqueda pública, pero conserva sus valores; una definición con valores asociados no se borra físicamente.

Ejemplo propuesto para añadir “Admite mascotas”:

```json
{
  "filterDefinition": {
    "key": "allows_pets",
    "label": "Admite mascotas",
    "valueType": "boolean",
    "options": null,
    "operators": ["eq"],
    "isPublic": true,
    "sortOrder": 40
  },
  "propertyValue": {
    "propertyId": 308,
    "normalizedKey": "allows_pets",
    "valueOriginal": "Sí",
    "valueBoolean": true
  },
  "search": "GET /api/v1/properties?filters[allows_pets]=true"
}
```

`GET /api/v1/filters` devolvería la definición para que el frontend sepa presentar el control; los endpoints de administración la crearían o modificarían y guardarían valores en las fichas. Para filtros `number` se usaría `value_number`; `boolean` usaría `value_boolean`; `text` y opciones usarían el texto original. La búsqueda validaría la clave y el operador contra el catálogo.

No habrá UI ni endpoint de borrado de inmuebles. Los endpoints administrativos no llevan autenticación por la decisión confirmada para uso local: el servicio debe escuchar solo en `127.0.0.1`. No publicar estos endpoints por un proxy remoto sin volver a acordar autenticación y exposición. La futura configuración de Dokploy no debe convertir accidentalmente estos endpoints locales en públicos.

## 4. Persistencia y cambios propuestos

Conservar las siete tablas y relaciones actuales. Se propone añadir `property_filter_definitions` para el catálogo de filtros y un campo `value_boolean` nullable en `property_features`. Aplicar cambios solo con scripts SQL versionados y transaccionales, copia de seguridad, `PRAGMA foreign_keys=ON` y sin `synchronize` del ORM.

| Cambio | Propuesta | Estado de aprobación |
|---|---|---|
| `properties.built_area_m2`, `properties.plot_area_m2` | Dos columnas numéricas separadas; cargar solo medidas cuya etiqueta indique claramente el tipo. | Aprobado (DEC-005). |
| Tabla `home_sections` | `id`, `title`, `criteria_json`, `sort_order`, `is_published`; criterios JSON validados por allowlist en el servicio, sin SQL ejecutable. | Aprobado el concepto/campos funcionales (DEC-007); migración pendiente del diseño completo. |
| `property_images.storage_key` nullable | Guardar una clave relativa segura para archivos nuevos y dejar intacto `original_path` en las filas migradas. | Aprobado (DEC-011). |
| `property_filter_definitions` | `key`, `label`, `value_type`, `options_json`, `operators_json`, `is_filterable`, `is_public`, `sort_order`; `key` identifica el valor correspondiente en `property_features.normalized_key`. | Aprobado (DEC-013). |
| `property_features.value_boolean` nullable | Valor booleano tipado para campos como ascensor, piscina o mascotas; conservar `value_original`. | Aprobado (DEC-013). |

Tipos iniciales propuestos: `boolean`, `number`, `text` y `single_select`; para multiselección se guardarían varias filas bajo la misma clave. El administrador podrá crear filtros y valores para nuevas características sin añadir columnas SQL por cada una. Los operadores y opciones se validan por tipo; no se aceptan nombres de columnas, SQL ni expresiones libres. Los campos fijos como operación, localidad, precio y superficies siguen siendo filtros de primera clase; el catálogo extiende los filtros de características.

Tipos iniciales propuestos: `boolean`, `number`, `text` y `single_select`; para multiselección se guardarían varias filas bajo la misma clave. El administrador podrá crear filtros y valores para nuevas características sin añadir columnas SQL por cada una. Los operadores y opciones se validan por tipo; no se aceptan nombres de columnas, SQL ni expresiones libres. Los campos fijos como operación, localidad, precio y superficies siguen siendo filtros de primera clase; el catálogo extiende los filtros de características.

Separar `storage_key` de `original_path` evita reinterpretar o sobreescribir rutas legacy. Para imágenes migradas, usar `LEGACY_MEDIA_BASE_URL` con la ruta original intacta; para subidas nuevas, generar un nombre aleatorio dentro del volumen y entregar la URL del backend. La administración podrá crear, modificar, ordenar, cambiar portada y borrar imágenes actuales y nuevas. Borrar una imagen legacy elimina solo su relación en la base nueva: no modifica la base ni borra el archivo de origen. Borrar una imagen nueva elimina también su archivo del volumen. Si se decide más adelante que el servicio debe ser autónomo de la web antigua, se planificará una copia verificable de medios al volumen y se resolverán por separado las 10 rutas sin archivo local.

## 5. Volumen y subida de imágenes

- Configurar `MEDIA_ROOT` por entorno. En local apunta a una carpeta de desarrollo; en Dokploy se monta un volumen Docker con nombre en esa ruta. SQLite guarda una clave relativa, nunca una ruta absoluta del host.
- Servir archivos solo a partir de IDs/keys guardados, resolver la ruta bajo `MEDIA_ROOT` y rechazar cualquier recorrido fuera de esa carpeta.
- Usar el interceptor de subida `multipart/form-data` de NestJS y validación de contenido/tamaño; los tipos permitidos y límite concreto se fijarán en el diseño final de la subida. NestJS ofrece `FileInterceptor` y validadores de fichero ([NestJS: subida de archivos](https://docs.nestjs.com/techniques/file-upload)).
- Generar el nombre físico en el servidor. Escribir primero a un temporal y mover al destino final; si falla el registro en SQLite, retirar el temporal. Insertar metadatos/relación en una transacción.
- La selección de portada actualiza las filas relacionadas en una transacción. No imponer una restricción que invalide portadas históricas sin revisar todos los datos.
- Configurar copias de seguridad del volumen con nombre en Dokploy. La copia de seguridad del volumen y la copia de SQLite deben estar coordinadas en el futuro despliegue.

## 6. Criterios de validación técnica

- Probar en una copia de la SQLite; las comprobaciones del backend no escriben en la base de origen ni en `ideal-casa-source`.
- Verificar filtros, orden, paginación, estados, cero literal, características ausentes, transacciones y relaciones.
- Verificar que se puede guardar y servir una imagen nueva en un volumen persistente, reiniciar/recrear el contenedor y seguir leyendo la misma URL.
- Comparar `GET /api/v1/properties/308` con la fila mapeada desde `ps_product.id_product=456`, referencia 13302 y URL pública `http://www.ideal-casa.es/venta-piso-ronda-13302.html`.
- Abrir el endpoint real y conservar la respuesta y la evidencia acordada. Si no está accesible, registrar el bloqueo sin simularlo.

## 7. Decisiones y límites de DESIGN

1. Aprobado `property_images.storage_key` nullable para imágenes nuevas; `original_path` conserva las rutas migradas (DEC-011).
2. Aprobado gestionar y borrar imágenes actuales y nuevas. El borrado legacy quita solo su relación en la base nueva y conserva el archivo de origen; el borrado de una imagen nueva elimina también el archivo del volumen (DEC-012).
3. La autenticación sigue fuera por el alcance local. Antes de desplegar públicamente la API administrativa en Dokploy habrá que acordar protección y exposición.
4. Aprobado el catálogo administrable de filtros tipados y el campo booleano; sus cambios de esquema se implementan durante CONSTRUCTION con una migración aditiva versionada (DEC-013).

La construcción está registrada en `runtime-events.jsonl`; el detalle de implementación y la comprobación HTTP están en `construccion-evidencia.md`. Las decisiones DEC-011, DEC-012 y DEC-013 están aprobadas. La SQLite original de PrestaShop no se modificó.
