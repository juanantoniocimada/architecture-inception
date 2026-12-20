# Intent 010 — Inmuebles destacados en la portada

> **Áreas:** Frontend, Admin, Backend, Base de datos y SEO
> **Vídeo final obligatorio:** false

## 1. Intención

La portada de Ideal Casa debe mostrar los 20 inmuebles destacados y el texto
informativo que aparecen actualmente en la portada pública de `ideal-casa.es`.

La portada nueva actualmente solo muestra o enlaza la primera categoría y no
reproduce correctamente la selección de inmuebles destacados ni el texto que
aparece debajo de ellos en la web actual.

## 2. Fuente de verdad y alcance

### Fuente de verdad confirmada

- Analizar directamente la portada pública actual de `ideal-casa.es`.
- Identificar los 20 inmuebles que aparecen como destacados.
- Obtener sus IDs o referencias públicas.
- Relacionarlos con los inmuebles de la base de datos actual.
- Recuperar también el texto de portada que aparece debajo de los inmuebles
  destacados.

No se analizará ni se dedicará tiempo a la base de datos legacy anterior, salvo
que sea imprescindible para resolver una discrepancia concreta.

### Revisión del sistema actual

- Comprobar cómo se identifican los inmuebles actuales.
- Comprobar si existe un campo equivalente a `destacado`.
- Comprobar si existe un campo de orden o prioridad.
- Comprobar si existe contenido configurable para el texto de la portada.
- Comprobar si los 20 inmuebles públicos existen en la base actual.
- Documentar los inmuebles que no puedan relacionarse y el motivo.
- Revisar el admin para comprobar si `destacado` ya existe y si puede marcarse
  y desmarcarse.
- Revisar si el admin ya permite editar el texto de la portada y, si no,
  determinar dónde debe añadirse.
- Determinar si el campo debe añadirse al modelo, API, formulario o listado.

## 3. Resultado esperado

La portada consulta y muestra exactamente 20 inmuebles marcados como
destacados, con imagen, título, información resumida y enlace a su ficha.
También muestra el texto informativo situado debajo de los destacados y ese
texto puede editarse desde el admin.

El estado `destacado` se puede consultar y gestionar desde el admin. Si el
orden es relevante, queda respaldado por un campo de prioridad o posición.

## 4. Implementación esperada

- Añadir o utilizar un campo `destacado` en la base actual.
- Marcar los 20 inmuebles identificados en `ideal-casa.es`.
- Permitir gestionar el estado desde el admin.
- Añadir o utilizar prioridad/posición si la evidencia lo requiere.
- Hacer que la portada consulte los destacados mediante la API.
- Copiar el texto de portada observado en la web legacy y hacerlo configurable
  desde el admin.
- Mantener las URLs actuales de los inmuebles.
- Mantener el renderizado SSR.
- Evitar una selección fija codificada en el frontend.

## 5. Criterios de aceptación

- La portada muestra exactamente 20 inmuebles destacados.
- Corresponden a los inmuebles identificados en la portada pública actual.
- Cada uno muestra imagen, título, resumen y enlace funcional cuando existan.
- El orden observado queda documentado y se conserva cuando sea verificable.
- El admin permite consultar y modificar `destacado`.
- La API devuelve explícitamente los inmuebles destacados.
- La portada no queda limitada a la primera categoría.
- El texto situado debajo de los destacados aparece en la portada.
- El texto puede consultarse y modificarse desde el admin.
- La portada refleja el texto actualizado después de guardarlo.
- Las pruebas verifican selección, orden, imágenes y enlaces.
- No se inventan inmuebles, IDs, campos ni URLs.
- Las discrepancias entre la web pública y la base actual quedan documentadas.

## 6. Fuera de alcance

- Analizar en profundidad la base de datos legacy anterior.
- Cambiar DNS, correo o infraestructura.
- Rediseñar completamente la portada.
- Crear nuevos inmuebles.
- Alterar URLs existentes sin decisión específica.
- Ejecutar la migración final de producción.

## 7. Evidencias necesarias

- Inventario de los 20 inmuebles observados en `ideal-casa.es`.
- Relación entre cada inmueble público y su ID interno.
- Evidencia del campo `destacado` en la base de datos.
- Evidencia del campo en el admin.
- Respuesta de la API con los 20 destacados.
- Captura de la portada mostrando los 20 inmuebles.
- Pruebas de enlaces, imágenes y renderizado SSR.

## 8. Pendientes

- Inventario verificable de los 20 inmuebles de la portada pública.
- Mapeo entre sus referencias públicas y los IDs de la base actual.
- Decidir el nombre y tipo exactos del campo si no existe.
- Confirmar si el orden visible es un requisito funcional.

## 9. Restricciones

- No inventar datos ni afirmar relaciones sin evidencia.
- No sustituir el texto legacy por contenido inventado.
- No cambiar DNS, correo ni infraestructura.
- No avanzar a la migración final como parte de este intent.
- Si este intent llega a modificar la base de datos, el cambio debe incorporarse
  también a `ideal-casa-database/scripts/migrate.py`, el script que pasa la base
  legacy a la nueva (acuerdo del usuario de 2026-12-20). Esto no amplía el
  análisis de la base legacy acordado en este intent.
- Separar siempre hechos confirmados, observaciones, pendientes y bloqueos.
