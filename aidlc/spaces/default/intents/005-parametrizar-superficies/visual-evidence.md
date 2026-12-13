# Evidencia visual posterior a CONSTRUCTION — Intent 005 (SUP-004)

Capturas tomadas con Chrome headless sobre Datasette sirviendo la SQLite local (`ideal-casa-database/data/ideal-casa.sqlite`, puerto 8015, descarga deshabilitada). **No** se usó `start-ui.sh` porque recrea la base desde `schema.sql`.

| Captura | URL en Datasette | Qué demuestra |
|---|---|---|
| [`visual-evidence/01-piso-casa-229.png`](visual-evidence/01-piso-casa-229.png) | `/ideal-casa/properties/229` | Fila completa: `short_description_original` = «<p>Casa de `<span>140</span>` M², 3 dormitorios, 2 baños.</p>» (caso con HTML partido) y `built_area_m2 = 140.0`. El título conserva sus M² y el campo parametrizado coincide. |
| [`visual-evidence/02-terreno-300.png`](visual-evidence/02-terreno-300.png) | `/ideal-casa/properties/300` | Terreno con «Terreno de 36.000 M²» en el título y `plot_area_m2 = 36000.0` (con `built_area_m2` vacío): la superficie de parcela va a su campo, no al construido. |
| [`visual-evidence/03-conteos-integridad.png`](visual-evidence/03-conteos-integridad.png) | consulta SQL de conteos | Integridad global: `built_filled = 443`, `plot_filled = 3`, `total = 447`. El único inmueble sin rellenar es el id 447 (doble superficie: construida y parcela en el mismo texto), documentado en `extraction-report.md`. |

Complemento de integridad (no visual): hash SHA-256 de los textos originales antes/después idéntico (`6328e0af…f6ae`), detallado en `extraction-report.md` y `construccion-evidencia.md`.
