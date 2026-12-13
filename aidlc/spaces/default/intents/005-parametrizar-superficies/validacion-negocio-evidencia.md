# Evidencia de validación de negocio — Intent 005

Validación realizada contra la necesidad solicitada: parametrizar la superficie de los inmuebles sin modificar los textos originales, dejando evidencia verificable con la máxima integridad de datos. Resultado por criterio de aceptación (`intent.md` §5):

| # | Criterio | Resultado | Evidencia |
|---|---|---|---|
| 1 | Existe un script reproducible que extrae la superficie y rellena el campo correspondiente. | **CUMPLIDO** — `extract_areas.py` creado (`extract_sqm`, `target_field`, `populate_areas`, CLI); ejecutado sobre la SQLite real. | `construccion-evidencia.md`, `revision-tecnica-evidencia.md` |
| 2 | Los 447 inmuebles con M² en el título tienen el campo destino rellenado; los casos no extraíbles quedan documentados. | **CUMPLIDO con excepción documentada** — 443 `built_area_m2` + 3 `plot_area_m2` rellenados; único no extraído el id 447 (doble superficie construida+parcela en el mismo texto), dejado a `NULL` y documentado sin inventar. | `extraction-report.md` / `.json`, captura de conteos |
| 3 | Los textos originales no han cambiado. | **CUMPLIDO** — hash SHA-256 de (`id`, `title_original`, `short_description_original`, `description_original`) idéntico antes y después (`6328e0af…f6ae`). | `extraction-report.md`, `construccion-evidencia.md` |
| 4 | `migrate.py` invoca la lógica de extracción para futuras reproducciones. | **CUMPLIDO (código)** — import + llamada a `populate_areas(conn)` antes del `commit()` + conteos en `migration-report.json`; verificado con `py_compile`. Limitación registrada: no se ejecutó una migración completa, fuera del alcance acordado (hallazgo Q-005-04). | `construccion-evidencia.md`, `revision-tecnica-evidencia.md` |
| 5 | La validación deja evidencia de conteos y resultados. | **CUMPLIDO** — informe de extracción (JSON + MD) con conteos y caso no extraído; conteos SQL 443/3/447 en captura. | `extraction-report.md`, `visual-evidence/03-conteos-integridad.png` |
| 6 | **Evidencia posterior a CONSTRUCTION**: vídeo o captura verificable con la fila de BD rellena y el título con sus M², con integridad de datos. | **CUMPLIDO** — 3 capturas Datasette: fila 229 (título con `<span>140</span> M²` y `built_area_m2 = 140.0`), terreno 300 (`plot_area_m2 = 36000.0`) y conteos globales. Publicadas en el dashboard (`public/evidence/005-parametrizar-superficies/`) y mostradas al solicitante, que confirmó verlas («ok»). | `visual-evidence.md`, `visual-evidence/*.png` |

## Decisiones confirmadas por el solicitante durante el intent

- Sin entorno de producción todavía: alcance limitado a la SQLite local de desarrollo.
- Destino: `built_area_m2` para construidos, `plot_area_m2` para los 3 terrenos.
- Evidencia visual con ambas vistas (fila de BD + título) y máxima integridad de datos; inmueble representativo elegido (229 y 300).
- Script llamado desde `migrate.py`, además de ejecutable por separado.

## Conclusión

La necesidad queda satisfecha en la SQLite local: la superficie está parametrizada y consultable/filtrable, los títulos conservan sus metros cuadrados intactos y la única excepción (id 447) está documentada con su motivo. La trazabilidad (`traceability.json`) pasa a `verification: PASS` en los 6 enlaces con esta evidencia. Pendiente fuera de este intent, si se desea: parseo dual para el id 447 y una migración completa de prueba que ejercite la integración en `migrate.py`.
