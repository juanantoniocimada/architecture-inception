# Evidencia de construcción — Intent 005

## SUP-001 — `extract_areas.py` creado

Nuevo módulo `ideal-casa-database/scripts/extract_areas.py` con `extract_sqm`, `target_field`, `populate_areas(conn)` y CLI (`--database`, `--report`).

Pruebas de `extract_sqm` (9/9 OK, salida real):

- `<p>Piso de 65 M², …</p>` → 65
- `<span>140</span> M²` → 140
- `Terreno de 36.000 M²` → 36000
- `110 m² construidos y 100 m² útiles` → None (ambiguo, no se inventa)
- `65,5 M²` → None (decimal no aceptado)
- sin superficie / vacío / None → None
- `&nbsp;` entre número y unidad → se resuelve (85)

`target_field`: `terreno` → `plot_area_m2`; resto/`None` → `built_area_m2`.

## SUP-002 — Integración en `migrate.py`

- Línea 20: `from extract_areas import populate_areas` (hermano, como `dump_reader`).
- Línea 288: `area_report = populate_areas(conn)` justo antes de `conn.commit()`, dentro de la misma transacción.
- Línea 325: conteos `areas_built_filled`, `areas_plot_filled`, `areas_not_extracted` en `migration-report.json`.
- `python3 -m py_compile` OK en ambos ficheros. No se ejecutó una migración completa: el alcance acordado era poblar la SQLite ya migrada sin remigrar; la integración queda lista para futuras reproducciones.

## SUP-003 — Ejecución y validación sobre la SQLite local

Copia previa: `ideal-casa-database/data/ideal-casa.sqlite.pre-areas.bak`. Hash de textos antes de ejecutar: `6328e0afdca5e276a523a413ffbd2fb404fde42aa7561a642029dd5f4849f6ae`.

Salida real del script (informe en `extraction-report.json`):

```json
{"total": 447, "built_area_m2": 443, "plot_area_m2": 3,
 "not_extracted": [{"id": 447, "source": "description_original",
   "reason": "sin superficie inequívoca en el título ni en la descripción"}]}
```

Verificación posterior:

- `COUNT(built_area_m2)=443`, `COUNT(plot_area_m2)=3`, total 447.
- Casos `<span>`: id 229 → 140, id 231 → 115. Terrenos: 300 → 36000, 374 → 800, 434 → 6000 (todos en `plot_area_m2`).
- Hash de textos después: **idéntico** al inicial → ningún texto original ha cambiado.
- Detalle completo (incl. id 447: «Casa de 78 M², parcela de 3.500 m2», doble superficie sin asignar) en `extraction-report.md`.

## SUP-004 — Evidencia visual

Tres capturas de Datasette sobre la SQLite local, verificadas leyendo los PNG:

- `visual-evidence/01-piso-casa-229.png` — título con `<span>140</span> M²` y `built_area_m2 = 140.0` en la misma fila.
- `visual-evidence/02-terreno-300.png` — «Terreno de 36.000 M²» con `plot_area_m2 = 36000.0`.
- `visual-evidence/03-conteos-integridad.png` — conteos 443 / 3 / 447.

Índice y explicación en `visual-evidence.md`. Datasette se sirvió directamente con el `.venv` del repo (puerto 8015); no se usó `start-ui.sh` porque recrea la base desde `schema.sql`.
