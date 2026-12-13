# Evidencia de CONSTRUCTION — Intent 004

Fecha: 2026-12-11

## Alcance implementado

Se implementaron las 4 épicas y 10 historias del backlog en `ideal-casa-admin`:

- Shell con cabecera, navegación lateral y menú móvil.
- Dashboard con resumen del catálogo y accesos rápidos.
- Listado administrativo con búsqueda, filtros por referencia/localidad/tipo/operación/estado, ordenación, paginación y cambio de estado.
- Detalle administrativo con datos, categorías, características e imágenes.
- Formulario compartido de alta y edición con validación, categorías y características.
- Gestión de imágenes: subida, portada, orden y eliminación.
- Gestión de filtros dinámicos.
- Gestión de secciones de portada con criterios clave/valor.

## Archivos principales

- `ideal-casa-admin/src/app/core/models/admin.models.ts`
- `ideal-casa-admin/src/app/core/api/admin-api.service.ts`
- `ideal-casa-admin/src/app/app.config.ts`, `app.routes.ts`, `app.ts/html/css`
- `ideal-casa-admin/src/app/features/dashboard/dashboard-page.ts`
- `ideal-casa-admin/src/app/features/properties/property-list-page.ts`
- `ideal-casa-admin/src/app/features/properties/property-detail-page.ts`
- `ideal-casa-admin/src/app/features/properties/property-form-page.ts`
- `ideal-casa-admin/src/app/features/filters/filter-list-page.ts`
- `ideal-casa-admin/src/app/features/home-sections/home-sections-page.ts`
- `ideal-casa-admin/src/app/features/not-found-page.ts`
- `ideal-casa-admin/src/styles.css`
- `ideal-casa-admin/proxy.conf.json` y `angular.json`

## Comprobaciones realizadas

- `npm run build`: compilación de producción correcta.
- Backend local en `127.0.0.1:3000` y panel en `127.0.0.1:4303` mediante proxy `/api`.
- Dashboard: 447 inmuebles, 441 activos, 6 inactivos, 4 filtros y 0 secciones.
- Listado: carga administrativa y filtro por referencia `13302` devuelve la fila esperada.
- Detalle `278`: datos, categoría, características e imágenes (0 en ese inmueble).
- Formulario de edición `278`: carga título, referencia, 1 categoría seleccionada y 4 características.
- Filtros: lista de 4 definiciones; edición de `bedrooms` carga la clave como solo lectura.
- Secciones de portada: pantalla operativa sin secciones registradas.
- Consola del navegador sin errores de aplicación en las pantallas probadas.

## Verificación funcional completa sobre copia desechable

Para no tocar los datos reales se copió la base de datos a un directorio temporal y se levantó un backend aislado en el puerto `3001` con el panel en `4304`. Resultados:

- Alta: creado el inmueble `TEST-004` (id 448) con tipo, operación, precio, superficies, descripciones, categoría y característica. Redirige al detalle y conserva todos los datos.
- Edición: cambio de título desde el formulario mantiene categoría, característica e imágenes.
- Desactivación y reactivación: PATCH con `active` alternado, conservando categorías y características; el inmueble deja de ser visible y puede reactivarse.
- Imágenes: subida multipart, marcado como portada y eliminación correctos.
- Filtros: creación de `verification004` y edición de `bedrooms` correctas.
- Secciones: creación de «Sección de verificación», publicación y recarga en el editor correctas.
- Las pantallas implicadas no generan errores de consola.
- La copia temporal, el backend auxiliar y los archivos de verificación se eliminaron al terminar.

## Incidencias del contrato del backend detectadas

- `PATCH /admin/properties/:id` no acepta actualizaciones parciales: los campos declarados sin `declare` llegan como `undefined` y anulan `title_original` (NOT NULL) o fallan porque `categories` no es una lista. El panel lo resuelve leyendo el inmueble y enviando el payload completo fusionado, sin modificar el backend.
- Las imágenes legacy requieren `LEGACY_MEDIA_ROOT`; sin esa variable el backend responde 400 en `/api/v1/media/:id`. Se confirmó que con la variable apuntando a `ideal-casa-source` las miniaturas del listado y del detalle cargan correctamente.

## Limitaciones conocidas

- No se ejecutaron altas, ediciones ni borrados reales sobre la base de datos principal; todo el CRUD se verificó en la copia desechable.
- Las imágenes legacy responden 400 si el backend no tiene `LEGACY_MEDIA_ROOT`; es el comportamiento documentado del backend y la interfaz muestra el hueco de imagen sin romper la pantalla.
- El puerto `4302` estaba ocupado por una instancia anterior del dev server con el código previo; se reinició para servir el panel nuevo en la URL habitual.
