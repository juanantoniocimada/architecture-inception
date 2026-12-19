# Intent 015 — Rango de precio dinámico

> **Áreas:** Frontend y UX
> **Vídeo final obligatorio:** false

## 1. Intención

Hacer que el texto informativo del filtro de precio se actualice
dinámicamente cuando el usuario modifique el rango.

## 2. Situación actual

En el filtro de precio aparece un texto informativo como:

`Rango: 0 € - 330.000 €`

Actualmente, ese rango permanece fijo aunque el usuario modifique el filtro.

## 3. Resultado esperado

El texto debe mostrar en todo momento los valores reales seleccionados por el
usuario. El rango informativo y el filtro aplicado deben permanecer
sincronizados.

## 4. Criterios de aceptación

- El texto del rango cambia cuando el usuario modifica el filtro.
- Los valores mínimo y máximo mostrados coinciden con la selección actual.
- El texto no permanece fijo en `Rango: 0 € - 330.000 €` cuando la selección cambia.
- El filtro aplicado y el rango informativo representan los mismos valores.
- El comportamiento funciona en escritorio y móvil.

## 5. Alcance

### Dentro del alcance

- Actualización dinámica del texto informativo del rango.
- Sincronización entre controles de precio, estado del filtro y texto visible.
- Verificación visual y funcional del filtro.

### Fuera del alcance

- Cambiar los límites disponibles del filtro.
- Rediseñar el panel completo de filtros.
- Cambiar otros filtros de inmuebles.
- Cambiar URLs, DNS, correo o infraestructura.

## 6. Evidencias necesarias

- Captura del rango inicial.
- Captura del rango después de modificar el valor mínimo.
- Captura del rango después de modificar el valor máximo.
- Verificación de que la consulta utiliza los mismos valores mostrados.
- Verificación en escritorio y móvil.

## 7. Restricciones

- No inventar valores de rango.
- No modificar otros filtros fuera de este alcance.
- Mantener separado este intent del intent 013 de visibilidad de filtros.
