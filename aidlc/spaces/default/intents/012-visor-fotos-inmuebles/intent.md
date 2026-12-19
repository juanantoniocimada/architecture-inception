# Intent 012 — Visor de fotos de inmuebles

> **Áreas:** Frontend, Admin, Backend y UX
> **Vídeo final obligatorio:** false

## 1. Intención

Convertir el slider de imágenes de Ideal Casa en un visor de fotos completo,
tanto en el frontal público como en el admin, reproduciendo el comportamiento
del visor existente en la web legacy.

## 2. Contexto

### Situación actual

Existe un slider, pero no ofrece un visor de fotografías completo y consistente
entre el frontal y el admin.

### Revisión previa

- Analizar el visor de fotos de la web legacy.
- Revisar cómo se almacenan y ordenan las imágenes actuales.
- Revisar cómo el frontal consume las imágenes.
- Revisar cómo el admin muestra y gestiona las imágenes.
- Identificar las diferencias entre frontal y admin.

## 3. Resultado esperado

Los inmuebles disponen de un visor de fotos usable en el frontal público y en
el panel admin, con un comportamiento principal coherente y basado en la
evidencia observada en legacy.

## 4. Funcionalidad esperada

- Slider de imágenes.
- Imagen principal visible.
- Miniaturas o navegación entre imágenes.
- Flechas anterior/siguiente.
- Visor ampliado tipo lightbox.
- Cierre del visor.
- Navegación con teclado si existe en legacy.
- Diseño responsive.
- Conservación del orden actual de las imágenes.
- Gestión coherente desde el admin.

## 5. Criterios de aceptación

- El frontal permite visualizar todas las fotos de un inmueble.
- El admin permite visualizarlas con el mismo comportamiento principal.
- La imagen principal y las miniaturas funcionan correctamente.
- El lightbox se abre, navega y cierra correctamente.
- Las imágenes conservan su orden.
- No se rompen las URLs ni la API actual.
- El visor funciona en móvil y escritorio.
- La implementación se valida con evidencias visuales en frontal y admin.
- No se inventan imágenes ni se modifican datos de inmuebles fuera del alcance.

## 6. Fuera de alcance

- Cambiar la fuente de almacenamiento de imágenes.
- Migrar nuevas imágenes.
- Rediseñar toda la ficha del inmueble.
- Cambiar DNS, correo o infraestructura.

## 7. Evidencias necesarias

- Evidencia del comportamiento del visor legacy.
- Inventario de cómo se ordenan y sirven las imágenes actuales.
- Captura del visor funcionando en el frontal.
- Captura del visor funcionando en el admin.
- Verificación responsive.
- Verificación de navegación, lightbox, cierre y orden de imágenes.

## 8. Restricciones

- No cambiar la fuente de almacenamiento.
- No inventar imágenes ni relaciones.
- No modificar URLs ni infraestructura.
- Documentar las diferencias observadas entre legacy, frontal y admin.
