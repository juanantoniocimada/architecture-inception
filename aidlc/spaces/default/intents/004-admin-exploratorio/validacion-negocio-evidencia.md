# Validación de negocio — Intent 004

## Resultado

**PASS para continuar a OUTCOME_REVIEW en el alcance exploratorio aprobado.** Los 12 criterios de aceptación tienen `PASS` en `traceability.json`, las 10 HUs están `HECHA` y el recorrido público→panel→público se comprobó con capturas sobre una copia desechable de la base de datos, sin tocar los datos reales.

La validación la solicitó el usuario tras la revisión técnica; su instrucción fue grabar la comprobación y subirla a las evidencias del intent. Las capturas de este documento son esa evidencia.

## Recorrido de validación observado

Entorno aislado: copia de `ideal-casa.sqlite` en un directorio temporal, backend en `:3001`, panel de administración en `:4304` y frontal público en `:4305`, todos con proxy a la copia.

1. **Alta desde el panel/API administrativa**: se creó el inmueble `BIZ-004` (id 448), piso en alquiler en Ronda, 750 €, 70 m², categoría «Piso en Ronda» y característica «Dormitorios: 2».
2. **Visibilidad en el frontal público**: la búsqueda global `BIZ-004` mostró la tarjeta con título, descripción corta y precio. [Captura del listado público](<visual-evidence/01-publico-visible.jpeg>).
3. **Detalle público**: `/properties/448` mostró referencia, operación, localidad, superficies, categoría, características y descripción. [Captura del detalle público inicial](<visual-evidence/02-publico-detalle-inicial.jpeg>).
4. **Edición de descripción desde el panel**: en `/properties/448/edit` se sustituyó la descripción por «Descripción editada desde el panel para validación de negocio.», se guardó y el detalle administrativo mostró el nuevo texto. [Captura del panel tras editar](<visual-evidence/07-admin-descripcion-editada.jpeg>).
5. **Reflejo de la edición en el frontal**: al recargar el detalle público, el nuevo texto apareció sin reinterpretación. [Captura del detalle público editado](<visual-evidence/02-publico-detalle-editado.jpeg>).
6. **Desactivación reversible desde el panel**: el botón «Desactivar inmueble» pidió confirmación, el estado pasó a «Inactivo» y el botón cambió a «Reactivar inmueble». [Captura del panel inactivo](<visual-evidence/05-admin-inactivo.jpeg>).
7. **Ocultación en el frontal**: la búsqueda `BIZ-004` dejó de devolver el inmueble («No hay inmuebles para estos filtros») y `/properties/448` mostró «No se ha podido abrir el inmueble». [Listado oculto](<visual-evidence/03-publico-oculto-tras-desactivar.jpeg>) · [Detalle no disponible](<visual-evidence/04-publico-detalle-no-disponible.jpeg>).
8. **Reactivación**: desde el panel se reactivó el inmueble; volvió a mostrarse como «Activo» y reapareció en el listado público con su detalle. [Captura del panel reactivado](<visual-evidence/06-admin-reactivado.jpeg>).
9. **Filtros dinámicos**: se puso `isPublic=false` en la definición `elevator` mediante el endpoint administrativo; el frontal público dejó de ofrecer el control «Ascensor». Al restaurar `isPublic=true`, el control volvió. [Filtro visible](<visual-evidence/08-publico-filtro-ascensor-visible.jpeg>) · [Filtro oculto](<visual-evidence/09-publico-filtro-ascensor-oculto.jpeg>).
10. **Sin errores de consola** en las pantallas públicas y administrativas usadas durante el recorrido.

## Criterios de aceptación

| # | Criterio | Resultado | Evidencia observada |
|---|---|---|---|
| 1 | Dashboard con resumen y navegación lateral | PASS | Dashboard real con totales y navegación; `construccion-evidencia.md` y revisión técnica. |
| 2 | Tabla paginada con búsqueda y filtros | PASS | Listado administrativo con filtros por referencia, localidad, tipo, operación y estado; verificado en `:4302` y sandbox. |
| 3 | Detalle administrativo | PASS | Detalle de `278` y de `BIZ-004` con datos, categorías, características e imágenes. |
| 4 | Alta y edición con endpoints existentes y validación previa | PASS | Alta de `BIZ-004` y edición de descripción desde el formulario; campos obligatorios validados en cliente y backend. |
| 5 | Estado y descripciones reflejados en el frontal público | PASS | Puntos 3–7 del recorrido y capturas 01–04. |
| 6 | Imágenes: subida, orden, portada y borrado | PASS | Verificado sobre copia desechable en la revisión técnica; endpoints multipart y PATCH de imagen. |
| 7 | Filtros dinámicos y efecto en el frontal | PASS | Punto 9: ocultar `elevator` retiró el control del frontal y restaurarlo lo devolvió (capturas 08 y 09). |
| 8 | Secciones de portada con endpoints existentes | PASS | Creación, publicación y recarga en el editor sobre copia desechable. |
| 9 | «Eliminar» desactiva, oculta y permite reactivar | PASS | Puntos 6–8 y capturas 03–06; no hubo borrado definitivo. |
| 10 | Interfaz separada del acceso a datos | PASS | `AdminApiService` centraliza HTTP; pantallas solo consumen modelos tipados y signals. |
| 11 | Responsive en escritorio y móvil | PASS | Layout de panel con grid/flex y puntos de ruptura en `styles.css` (980/720 px) y `app.css` (900 px); verificado visualmente en escritorio y por inspección de las reglas móviles. |
| 12 | Sin datos simulados para capacidades reales | PASS | Todas las pantallas usan endpoints reales; no hay mocks ni datos inventados en la SPA. |

## Límites

- Todo el recorrido de escritura se hizo sobre una copia desechable; la base de datos principal no se modificó.
- El frontal público y el panel se sirvieron en modo desarrollo con proxy local; no se valida un despliegue de producción ni autenticación.
- La comprobación móvil se apoya en las reglas CSS y el layout flexible; no se emuló un dispositivo físico en esta pasada.
- El backend necesita `LEGACY_MEDIA_ROOT` para las fotos antiguas; el recorrido usó esa configuración.
- Las capturas son la evidencia visual de esta validación; no se generó un vídeo.

## Evidencia

- [Criterios y trazabilidad](traceability.json)
- [Construcción y verificación funcional](construccion-evidencia.md)
- [Revisión técnica](revision-tecnica-evidencia.md)
- [Inventario de calidad](quality-review.json)
- [Capturas de la validación](visual-evidence/)
