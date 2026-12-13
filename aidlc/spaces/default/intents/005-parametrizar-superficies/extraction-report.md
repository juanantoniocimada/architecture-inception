# Informe de extracción de superficies — Intent 005 (SUP-003)

Script: `ideal-casa-database/scripts/extract_areas.py` · Ejecución: `python3 scripts/extract_areas.py --database data/ideal-casa.sqlite --report <este informe en JSON>`. Informe JSON completo: `extraction-report.json` (en este directorio).

## Resultado

| Campo | Inmuebles rellenados |
|---|---|
| `built_area_m2` | 443 |
| `plot_area_m2` | 3 |
| Sin superficie inequívoca (documentado) | 1 (id 447) |
| **Total** | **447** |

- Fuente principal: `short_description_original` (título visible). Respaldo `description_original` no fue necesario en ningún caso: los 447 títulos cortos contienen M².
- Destino: `terreno` → `plot_area_m2`; resto de tipos → `built_area_m2`.

## Casos especiales verificados

| id | Tipo | Texto corto (recortado) | Campo relleno |
|---|---|---|---|
| 229 | casa | `<span>140</span> M²` | `built_area_m2 = 140` |
| 231 | casa | valor dentro de `<span>` | `built_area_m2 = 115` |
| 300 | terreno | 36.000 M² | `plot_area_m2 = 36000` |
| 374 | terreno | 800 M² | `plot_area_m2 = 800` |
| 434 | terreno | 6.000 M² | `plot_area_m2 = 6000` |

## Caso no extraído (sin inventar)

- **id 447** (`casa`): el título corto contiene **dos superficies distintas** — «Casa de 78 M², parcela de 3.500 m2» — y la descripción también mezcla parcela (3.500 m2) y superficie útil (68 m2). Con la regla de extracción de un único valor inequívoco, el caso queda a `NULL` en ambos campos y documentado aquí, en lugar de asignar un valor posiblemente erróneo. Si se desea, puede resolverse en un intent de seguimiento con parseo dual (construida/parcela).

## Integridad de los textos originales

Hash SHA-256 de (`id`, `title_original`, `short_description_original`, `description_original`) de los 447 inmuebles, antes y después de la extracción:

- Antes: `6328e0afdca5e276a523a413ffbd2fb404fde42aa7561a642029dd5f4849f6ae`
- Después: `6328e0afdca5e276a523a413ffbd2fb404fde42aa7561a642029dd5f4849f6ae`
- **Idénticos**: ningún texto original ha cambiado.

Copia de seguridad previa a la ejecución: `ideal-casa-database/data/ideal-casa.sqlite.pre-areas.bak`.
