# Intent 004 — Frontend de administración exploratorio para Ideal Casa

> **Áreas:** Admin, Angular
> **Vídeo final obligatorio:** false

## Intención

Probar cómo construir un panel de administración para Ideal Casa con el proyecto Angular existente en el workspace. Es un experimento para aprender e iterar el frontal, no una solución definitiva ni un trabajo consolidado.

## Contexto

- El repositorio local `ideal-casa-admin` ya existe como SPA Angular 22 y muestra «Hola mundo». El workspace multi-root `ideal-casa.code-workspace` lo incluye junto al frontend, backend, base de datos y AI-DLC.
- El backend NestJS existente expone endpoints administrativos para consultar, crear y editar inmuebles; consultar, crear y modificar definiciones de filtros; gestionar secciones de portada; y subir, ordenar, marcar portada y borrar imágenes.
- El frontal público existente en `ideal-casa-frontend` permitirá comprobar los cambios visibles en un inmueble.
- La API no ofrece `DELETE` para inmuebles. Sí permite desactivar/activar mediante el estado del inmueble. La API elimina las relaciones de imágenes legacy sin borrar sus archivos fuente; para imágenes nuevas también elimina el archivo administrado.
- En mensajes previos de este intent el usuario pidió que el panel permita las operaciones que ya soporta el backend —incluida la gestión de filtros—, además de cambiar descripciones, imágenes y estado.

## Resultado esperado

Una SPA de administración sencilla y responsive que permita revisar el catálogo, editar inmuebles y sus imágenes, y gestionar las operaciones administrativas acordadas usando la API local cuando exista. Los datos simulados solo se utilizarán para una capacidad sin endpoint disponible y se identificarán como simulados.

## Alcance confirmado

- Dashboard con un resumen sencillo del catálogo.
- Navegación lateral entre las secciones acordadas.
- Tabla paginada de inmuebles, con búsqueda y filtros por referencia, localidad, tipo, operación y estado.
- Consulta del detalle de un inmueble.
- Alta y edición de inmuebles con un formulario como primer ejemplo de formularios administrativos.
- Cambio del estado de publicación y gestión de descripciones.
- Subida, orden, portada y eliminación de imágenes mediante la API existente.
- Gestión de definiciones de filtros dinámicos mediante las operaciones disponibles y comprobación del efecto en el frontal público.
- Gestión de secciones de portada mediante los endpoints administrativos existentes.
- La acción «Eliminar inmueble» lo desactivará mediante PATCH para ocultarlo del frontal y permitir su reactivación; no habrá borrado definitivo.
- Separar componentes de interfaz del acceso a datos para facilitar cambios de API o datos simulados.
- Proponer un diseño moderno, limpio, funcional y adaptable a escritorio y móvil.

## Fuera de alcance

- Autenticación, usuarios, roles y permisos.
- SSR, URLs SEO, SEO y optimización on-page.
- Funcionalidad avanzada de administración o consolidación como producto definitivo.

## Criterios de aceptación

- El panel muestra un dashboard con un resumen del catálogo y navegación lateral entre las secciones acordadas.
- La tabla de inmuebles permite paginar, buscar y filtrar por referencia, localidad, tipo, operación y estado.
- La consulta de detalle muestra los datos administrativos del inmueble seleccionado.
- El alta y la edición de inmuebles usan los endpoints administrativos existentes y validan los campos obligatorios antes de enviar.
- El cambio de estado de publicación y la edición de descripciones se reflejan en el frontal público.
- La subida, el cambio de orden, la selección de portada y la eliminación de imágenes usan los endpoints administrativos existentes.
- La gestión de definiciones de filtros usa los endpoints disponibles y su efecto se comprueba en el frontal público.
- La gestión de secciones de portada usa los endpoints administrativos existentes.
- La acción «Eliminar inmueble» desactiva el inmueble mediante PATCH, lo oculta del frontal y permite reactivarlo; no realiza borrado definitivo.
- Los componentes de interfaz están separados del acceso a datos para permitir cambiar la API o usar datos simulados.
- La interfaz es responsive y usable en escritorio y móvil.
- Los datos simulados solo se usan para capacidades sin endpoint y se identifican como simulados.

## Evidencia observada

La documentación `ideal-casa-backend/API.md` y `src/api/api.controller.ts` muestran:

- `GET/POST/PATCH /api/v1/admin/properties` y `GET /api/v1/admin/properties/:id`.
- `GET/POST/PATCH /api/v1/admin/filters`.
- `GET/POST/PATCH /api/v1/admin/home-sections`.
- `POST/PATCH/DELETE /api/v1/admin/properties/:propertyId/images`.
- No existe `DELETE /api/v1/admin/properties/:id`; el borrado definitivo de un inmueble no se puede invocar desde el API actual.

La revisión fue estática; no se modificaron inmuebles ni otros datos.

## Decisiones resueltas

- **DEC-001:** «Eliminar inmueble» desactiva el inmueble mediante PATCH; se puede reactivar y no se añade borrado definitivo.
- **DEC-002:** El panel incluirá gestión de secciones de portada con los endpoints administrativos existentes.

## Decisiones pendientes

No quedan decisiones pendientes en DISCOVERY.

## Participantes

- Solicitante: usuario.
- Análisis y colaboración: asistente.
