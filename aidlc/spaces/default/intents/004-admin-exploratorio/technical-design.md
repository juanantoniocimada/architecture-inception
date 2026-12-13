# Diseño técnico — Intent 004

## Decisión de arquitectura

El panel será una SPA Angular 22 standalone que consume la API NestJS local existente. Se reutiliza el repositorio `ideal-casa-admin` (actualmente con una pantalla «Hola mundo», rutas vacías y sin `HttpClient`) y no se modifican backend, base de datos ni datos durante este intent. El diseño es exploratorio: prioriza una estructura clara y separable, sin introducir autenticación, estado global externo ni una librería visual.

La aplicación se sirve en modo cliente, sin SSR. El acceso a la API se concentra en servicios tipados y los componentes de pantalla no construyen URLs ni manipulan respuestas en bruto.

## Estructura propuesta

```text
ideal-casa-admin/src/app/
├── app.config.ts                 # Router, HttpClient y configuración global
├── app.routes.ts                 # Rutas del panel
├── app.ts / app.html / app.css   # Shell mínimo con router-outlet
├── core/
│   ├── api/admin-api.service.ts  # Endpoints administrativos tipados
│   ├── api/api-error.ts          # Normalización de errores HTTP
│   └── models/admin.models.ts    # Contratos de inmueble, filtro, sección e imagen
├── layout/
│   └── admin-shell.ts            # Navegación lateral, cabecera y área de contenido
├── shared/
│   ├── confirm-dialog.ts         # Confirmación de acciones reversibles
│   ├── empty-state.ts
│   └── loading-state.ts
└── features/
    ├── dashboard/dashboard-page.ts
    ├── properties/
    │   ├── property-list-page.ts
    │   ├── property-detail-page.ts
    │   ├── property-form-page.ts
    │   └── property-images-panel.ts
    ├── filters/filter-list-page.ts
    └── home-sections/home-sections-page.ts
```

Se usarán componentes standalone, `provideRouter`, `provideHttpClient`, `ReactiveFormsModule` y signals para el estado local de cada pantalla. No se añade NgRx ni otra librería de estado.

## Rutas

| Ruta | Pantalla | Uso |
|---|---|---|
| `/dashboard` | `DashboardPage` | Resumen del catálogo y accesos rápidos |
| `/properties` | `PropertyListPage` | Tabla paginada con búsqueda y filtros |
| `/properties/new` | `PropertyFormPage` | Alta de inmueble |
| `/properties/:id` | `PropertyDetailPage` | Detalle administrativo e imágenes |
| `/properties/:id/edit` | `PropertyFormPage` | Edición de inmueble |
| `/filters` | `FilterListPage` | Definiciones de filtros dinámicos |
| `/home-sections` | `HomeSectionsPage` | Secciones de portada |

`/` redirige a `/dashboard`. Las rutas inexistentes muestran un estado 404 dentro del shell.

## Servicios y contrato HTTP

`AdminApiService` expone métodos tipados y centraliza la base de la API:

| Método del servicio | Endpoint | Uso |
|---|---|---|
| `listProperties(query)` | `GET /api/v1/admin/properties` | Listado administrativo, incluidos inactivos |
| `getProperty(id)` | `GET /api/v1/admin/properties/:id` | Detalle administrativo |
| `createProperty(body)` | `POST /api/v1/admin/properties` | Alta |
| `updateProperty(id, body)` | `PATCH /api/v1/admin/properties/:id` | Edición y cambio de estado |
| `listFilters()` | `GET /api/v1/admin/filters` | Filtros, incluidos los desactivados |
| `createFilter(body)` | `POST /api/v1/admin/filters` | Nueva definición |
| `updateFilter(key, body)` | `PATCH /api/v1/admin/filters/:key` | Edición de definición |
| `listHomeSections()` | `GET /api/v1/admin/home-sections` | Secciones publicadas y en borrador |
| `createHomeSection(body)` | `POST /api/v1/admin/home-sections` | Nueva sección |
| `updateHomeSection(id, body)` | `PATCH /api/v1/admin/home-sections/:id` | Edición, orden y publicación |
| `uploadImage(propertyId, file)` | `POST /api/v1/admin/properties/:propertyId/images` | Subida `multipart/form-data` con campo `file` |
| `updateImage(propertyId, imageId, body)` | `PATCH /api/v1/admin/properties/:propertyId/images/:imageId` | Orden y portada |
| `deleteImage(propertyId, imageId)` | `DELETE /api/v1/admin/properties/:propertyId/images/:imageId` | Eliminación de relación/imagen |

El listado y el detalle reutilizan los campos reales del backend (`data`, `pagination`, `categories`, `features`, `images`, `coverImage`). Los modelos TypeScript reflejan esos nombres; no se renombran ni se inventan campos ausentes.

La base de la API será configurable. En desarrollo se añadirá `proxy.conf.json` para enviar `/api` a la instancia local de NestJS (documentada en `:3000`; el puerto puede ajustarse por entorno) y se actualizará `angular.json` para que `ng serve` use ese proxy. Así el navegador trabaja contra el mismo origen y no depende de CORS.

## Flujo de datos

1. El shell carga la navegación y el dashboard solicita la primera página administrativa para calcular el resumen (total, activos e inactivos) a partir de `pagination.total` y de los datos disponibles, sin endpoint nuevo.
2. `PropertyListPage` mantiene en la URL o en signals la página, el tamaño, la búsqueda y los filtros por referencia, localidad, tipo, operación y estado. Cada cambio vuelve a la página 1 y cancela la petición anterior.
3. `PropertyDetailPage` obtiene el detalle por ID, incluyendo inmuebles inactivos, y muestra datos, categorías, características e imágenes ordenadas.
4. `PropertyFormPage` comparte formulario para alta y edición, valida los campos obligatorios antes de enviar y muestra los errores de la API sin perder lo introducido. `title` se trata como obligatorio, coherente con el DTO del backend; el resto de campos opcionales se envían solo si tienen valor.
5. El cambio de estado y las descripciones usan `PATCH` sobre el inmueble. La acción «Eliminar» abre una confirmación y envía `active: false`; nunca invoca un `DELETE` de inmueble, que no existe en la API.
6. `PropertyImagesPanel` sube archivos con `FormData`, recarga el detalle tras cada cambio, permite reordenar y marcar portada con `PATCH`, y elimina con `DELETE` mostrando la diferencia entre imágenes legacy y nuevas.
7. `FilterListPage` lista, crea y edita definiciones. La clave es estable y no editable en edición; la UI explica que no se puede cambiar el tipo si ya hay valores asociados ni quitar opciones en uso, y muestra el error de la API si ocurre.
8. `HomeSectionsPage` lista, crea y edita secciones con título, criterios, orden y publicación. Los criterios se editan como pares clave/valor validados en cliente antes de enviar el objeto JSON que espera el backend.

## Formularios y validación

- Formularios reactivos con validadores síncronos para obligatorios, números no negativos y campos de texto.
- El formulario de inmueble incluye título, referencia, descripciones, slug, tipo, operación, localidad, precio, superficies, estado, categorías y características según el contrato existente.
- Precio y superficies aceptan valores nulos; no se convierten a `0` salvo que el usuario introduzca explícitamente ese valor.
- Los errores de validación del backend se presentan junto al formulario, con un mensaje general y el detalle disponible.
- Las acciones destructivas o de ocultación piden confirmación explícita.

## Interfaz y estados

- Shell con cabecera, navegación lateral y contenido; en viewport estrecho la navegación pasa a un menú desplegable.
- Estilos propios y consistentes; sin librería UI externa.
- Estados de carga, error, vacío y éxito diferenciados en cada pantalla.
- Tabla responsive con desplazamiento horizontal controlado en móvil.
- Las imágenes se muestran con la URL entregada por la API y un estado alternativo si fallan; no se buscan ni asignan archivos desde el cliente.

## Datos simulados

Todas las capacidades del alcance tienen endpoint administrativo. No se prevén datos simulados; si durante la construcción apareciera una capacidad sin endpoint, se encapsulará en un adaptador identificado como simulado y visible en la interfaz, sin mezclarlo con respuestas reales.

## Verificación

- Compilación de producción con `npm run build`.
- Pruebas unitarias de servicios y formularios con la configuración existente del proyecto.
- Recorrido manual contra el backend local: listado, detalle, alta/edición, estado, imágenes, filtros y secciones.
- Evidencia visual del panel en `visual-evidence/` dentro de este intent (capturas y vídeo del flujo principal) para las fases posteriores.

## Riesgos y mitigaciones

- **API sin autenticación**: el panel es local y exploratorio; no se exponen credenciales ni se amplía el alcance de seguridad.
- **Sin `DELETE` de inmuebles**: se implementa desactivación reversible y se comunica en la UI.
- **Imágenes legacy sin archivo**: se respeta la URL y se muestra un estado alternativo; no se inventan imágenes.
- **Puerto/origen del backend variable**: la base de la API y el proxy quedan configurables; un fallo de conexión se muestra como error de entorno.
- **Criterios de portada con estructura libre**: se validan como objeto clave/valor y se muestran los errores del backend.
- **Alcance amplio para una prueba**: el backlog se implementa por historias y se puede iterar sin consolidar el panel como producto final.

## Relación con los criterios de aceptación

El diseño cubre los doce criterios de `intent.md`: dashboard y navegación, tabla con búsqueda/filtros, detalle, alta/edición, estado y descripciones, imágenes, filtros, secciones de portada, desactivación reversible, separación interfaz/datos, interfaz responsive y uso explícito de datos simulados solo si faltara un endpoint.
