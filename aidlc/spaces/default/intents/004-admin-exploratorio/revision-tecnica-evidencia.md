# Revisión técnica — Intent 004

## Resultado

**PASS para continuar a validación de negocio.** El panel compila para producción, las pruebas unitarias pasan y los flujos administrativos se comprobaron contra la API real y sobre una copia desechable de la base de datos. El alcance se mantiene en la SPA `ideal-casa-admin`, sin cambios en backend, base de datos ni datos reales.

## Alcance revisado

- Rutas y shell: `/dashboard`, `/properties`, `/properties/new`, `/properties/:id`, `/properties/:id/edit`, `/filters`, `/home-sections` y página 404.
- `AdminApiService`: endpoints administrativos tipados, parámetros del listado, subida/edición/borrado de imágenes y fusión del payload de PATCH.
- Pantallas: dashboard, listado con filtros y paginación, detalle, alta/edición, imágenes, filtros dinámicos y secciones de portada.
- Contrato real del backend: formatos `{ data }`, `{ data, pagination }`, multipart `file`, URLs `/api/v1/media/:id`.
- Inventario AST de complejidad ciclomática de las 15 fuentes de `ideal-casa-admin/src/app` (excluye `*.spec.ts`).

## Comprobaciones observadas

- `npm run build`: correcto. Bundle inicial de 289,37 kB sin comprimir y 78,43 kB de transferencia estimada; los chunks de pantalla se cargan de forma diferida.
- `npm test`: 2 archivos y 7 pruebas unitarias en verde. Cubren parámetros del listado, fusión del payload de PATCH, descripción de errores HTTP y limpieza de HTML heredado.
- `npx prettier --check "src/**/*.{ts,html,css}"`: sin desviaciones tras aplicar el formato.
- Inventario determinista: 131 funciones/métodos, 0 con complejidad ALTA (>20) y 3 en ATENCION (>10): `next` del formulario (19), `toWritePayload` (13) y `describeHttpError` (11).
- Build del panel servido en `http://127.0.0.1:4302/` contra el backend real en `:3000`; las siete rutas principales y la 404 cargaron sin errores de consola.
- Listado real: 23 miniaturas visibles, todas con `naturalWidth > 0` tras habilitar `LEGACY_MEDIA_ROOT` en el backend.
- Detalle `278`: las descripciones heredadas se muestran como texto plano (sin etiquetas HTML visibles).
- Verificación funcional completa sobre copia desechable (backend `:3001`, panel `:4304`): alta de inmueble con categoría y característica, edición, subida/marcado de portada/borrado de imagen, desactivación y reactivación conservando relaciones, alta de filtro, creación/publicación de sección y recarga del editor.
- La copia temporal, los servidores auxiliares y los archivos de verificación se eliminaron al terminar.

## Hallazgos

| ID | Severidad | Estado | Observación |
|---|---|---|---|
| Q-004-01 | INFO | OBSERVED | El PATCH del backend no acepta actualizaciones parciales. El cliente lee el inmueble y envía el payload completo fusionado; el rodeo está documentado en README y construccion-evidencia.md. |
| Q-004-02 | MEDIA | RESOLVED | El listado podía aplicar respuestas de peticiones anteriores al cambiar filtros con rapidez. Se añadió un contador `lastRequest` en `PropertyListPage.load` para descartar respuestas obsoletas. |
| Q-004-03 | INFO | OBSERVED | Tres funciones en umbral de atención, ninguna ALTA. Son mapeos de campos y normalización de errores; se aceptan en el prototipo y quedan inventariadas. |
| Q-004-04 | INFO | OBSERVED | 17 suscripciones HTTP sin `takeUntilDestroyed`; no se observó fuga práctica porque `HttpClient` completa y las pantallas son de vida corta. |
| Q-004-05 | INFO | OBSERVED | Confirmaciones con `window.confirm` nativo y sin autenticación; ambas quedan fuera del alcance aprobado del panel exploratorio. |
| Q-004-06 | INFO | OBSERVED | Las descripciones con HTML se convierten a texto plano con `stripHtml`, sin `innerHTML` ni `bypassSecurityTrust`. |
| Q-004-07 | INFO | OBSERVED | Cobertura automatizada limitada a pruebas unitarias; el CRUD se verificó manualmente sobre una copia desechable, sin suite e2e. |

## Desviaciones respecto al diseño

El diseño proponía archivos separados para el shell, los estados vacíos/carga, el diálogo de confirmación y la normalización de errores. La implementación resolvió esas piezas dentro de `App`, las propias pantallas y `describeHttpError` en el servicio. La separación de responsabilidades se mantiene y no hay impacto funcional; se acepta como simplificación del prototipo.

## Limitaciones conocidas

- No se ejecutaron escrituras reales sobre la base de datos principal; todo el CRUD se comprobó en la copia desechable.
- El backend debe arrancarse con `LEGACY_MEDIA_ROOT` para servir las fotos del catálogo antiguo; sin esa variable las imágenes legacy responden 400.
- No hay autenticación, autorización ni suite e2e; el panel es exploratorio.

## Evidencia relacionada

- [Construcción y verificación funcional](construccion-evidencia.md)
- [Plan y estado de las HUs](backlog.json)
- [Trazabilidad requisito→backlog](traceability.json)
- [Inventario de calidad y complejidad](quality-review.json)
