# Intent 013 — Filtros únicamente en listados

> **Áreas:** Frontend, UX y navegación
> **Vídeo final obligatorio:** false

## 1. Intención

Los filtros de inmuebles deben aparecer únicamente en las páginas de listados
y categorías.

## 2. Contexto

Actualmente la estructura de la aplicación permite que los filtros formen parte
de la presentación general, aunque funcionalmente no deben aparecer en todas
las páginas.

Según el comportamiento observado en la web legacy, los filtros se utilizaban
para ayudar a encontrar inmuebles dentro de listados o categorías. La portada
y las fichas individuales no mostraban ese bloque de filtrado.

## 3. Requisitos funcionales

- Mostrar filtros en listados y categorías de inmuebles.
- Ocultar completamente los filtros en la portada.
- Ocultar completamente los filtros en el detalle de cada inmueble.
- Mantener la funcionalidad de filtrado en las páginas donde sí corresponde.
- Dar a la portada una presentación propia, sin reutilizar el layout de listado.

## 4. Criterios de aceptación

- La portada no muestra filtros.
- Los listados y categorías muestran y permiten utilizar filtros.
- Las fichas de inmuebles no muestran filtros.
- La navegación y distribución visual son coherentes en escritorio y móvil.
- El comportamiento respeta la separación funcional observada en la web legacy.

## 5. Alcance

### Dentro del alcance

- Controlar en qué tipos de página se muestra el bloque de filtros.
- Mantener los filtros operativos en listados y categorías.
- Verificar la presentación en portada, listados, categorías y detalles.
- Validar el comportamiento responsive.

### Fuera del alcance

- Rediseñar los filtros.
- Cambiar los criterios o valores disponibles de filtrado.
- Modificar la fuente de datos de los inmuebles.
- Cambiar URLs, DNS, correo o infraestructura.
- Modificar la ficha del inmueble más allá de ocultar los filtros.

## 6. Evidencias necesarias

- Evidencia del comportamiento de filtros en la web legacy.
- Captura o verificación de la portada sin filtros.
- Captura o verificación de un listado con filtros operativos.
- Captura o verificación de una categoría con filtros operativos.
- Captura o verificación de una ficha sin filtros.
- Verificación en escritorio y móvil.

## 7. Pendientes

- Confirmar qué rutas actuales se consideran portada, listado y categoría.
- Confirmar el conjunto exacto de páginas que debe compartir el layout de listado.

## 8. Restricciones

- No inventar un comportamiento legacy no observado.
- No eliminar la funcionalidad de filtrado de listados o categorías.
- No mezclar este intent con la unificación del header del detalle.
