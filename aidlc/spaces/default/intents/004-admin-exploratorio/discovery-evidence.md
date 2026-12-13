# Evidencia de DISCOVERY — Intent 004

## Necesidad observada

Ideal Casa ya tiene un frontend público para consultar inmuebles y una API NestJS con operaciones administrativas. Se necesita un panel Angular exploratorio para revisar el catálogo y probar cambios administrativos, viendo su efecto en el frontal existente.

## Repositorios y estado inicial

- `ideal-casa-admin`: repo Git local creado recientemente, Angular 22 standalone, SPA sin SSR. La pantalla inicial muestra «Hola mundo».
- `ideal-casa-backend`: API NestJS con endpoints administrativos para inmuebles, filtros, secciones de portada e imágenes.
- `ideal-casa-frontend`: frontal público que permitirá comprobar los cambios visibles.
- La workspace multi-root `ideal-casa.code-workspace` incluye los repositorios activos de Ideal Casa y AI-DLC.

## Evidencia del API

Revisados `ideal-casa-backend/API.md` y `src/api/api.controller.ts`:

- Inmuebles: GET/POST/PATCH para listado y detalle administrativo, incluyendo inactivos.
- Filtros dinámicos: GET/POST/PATCH del catálogo de definiciones.
- Secciones de portada: GET/POST/PATCH, incluyendo publicación, orden y criterios.
- Imágenes: POST/PATCH/DELETE para subir, cambiar orden/portada y eliminar.
- No existe DELETE para inmuebles. El alcance acordado es desactivar mediante PATCH y permitir reactivar; no se añadirá borrado definitivo.
- El usuario confirma incluir gestión de secciones de portada y de filtros dinámicos.

La revisión fue de código y documentación; no se modificaron datos de inmuebles, imágenes, filtros o secciones.

## Decisiones de descubrimiento registradas

- **DEC-001:** «Eliminar inmueble» desactiva de forma reversible.
- **DEC-002:** incluir gestión de secciones de portada.

## Resultado

El problema, los repositorios implicados, las capacidades reales del API y los límites acordados están documentados. No quedan decisiones abiertas en DISCOVERY.
