# Diseño técnico — Intent 005

## Decisión técnica

Se crea un módulo hermano nuevo, `ideal-casa-database/scripts/extract_areas.py`, con tres funciones puras/sobre conexión (`extract_sqm`, `target_field`, `populate_areas(conn)`) reutilizables desde `migrate.py` y ejecutables por separado contra la SQLite existente. No se crea ninguna columna nueva: se rellenan `built_area_m2` y `plot_area_m2`, que ya existen en `schema.sql` y están a `NULL` en los 447 inmuebles.

Principios de diseño:

- **Los textos originales son intocables.** `populate_areas` solo ejecuta `UPDATE properties SET built_area_m2|plot_area_m2`. Nunca escribe en `title_original`, `short_description_original` ni `description_original`.
- **Sin inventar.** Si no hay una única superficie inequívoca, el campo queda a `NULL` y el caso se incluye en el informe. Nunca se adivina.
- **Idempotente.** Reejecutar el script sobrescribe con los mismos valores; es seguro lanzarlo sobre la base ya poblada.

## Extracción (`extract_sqm`)

Entrada: texto del inmueble (puede contener HTML). Salida: `int` con los m² o `None`.

1. `html.unescape` (resuelve entidades como `&nbsp;` → `\u00a0`).
2. Se eliminan las etiquetas HTML (`re.sub(r"<[^>]+>", " ", texto)`), de modo que `<span>140</span> M²` se convierte en `140 M²`.
3. Se buscan coincidencias de número + unidad con una regex sobre el texto ya limpio:

   ```python
   AREA_RE = re.compile(r"(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)[\s\u00a0]*(?:m²|m2)", re.IGNORECASE)
   ```

   - `\d{1,3}(?:\.\d{3})+` captura miles con punto (`36.000`); `\d+` captura enteros (`65`). Se normaliza retirando los puntos de miles.
   - El `lookbehind (?<![\d.,])` evita aceptar la parte decimal de un valor no entero como `65,5 M²` (no se inventa un `5`).
   - La unidad admite `M²`, `m²`, `M2` y `m2`, con espacios normales o `\u00a0` entre número y unidad.
4. Se recogen los valores **distintos**: si hay exactamente uno, se devuelve; si hay varios distintos (p. ej. «110 m² construidos y 100 m² útiles» en una descripción) o ninguno, se devuelve `None` y el caso va al informe como no extraíble/ambiguo. Valores `<= 0` se rechazan.

Casos reales que debe resolver (observados en la SQLite actual): `65 M²` en texto plano con `<p>`, `140 M²` partido por `<span>` (ids 229 y 231) y `36.000 M²` con separador de miles. Los 447 textos cortos contienen exactamente un valor distinto, verificado en DISCOVERY.

## Campo destino (`target_field`)

```python
def target_field(property_type):
    return "plot_area_m2" if property_type == "terreno" else "built_area_m2"
```

- `terreno` (3 inmuebles: ids 300, 374 y 434) → `plot_area_m2`: es superficie de parcela, no construida.
- Resto de tipos (`piso`, `casa`, `apartamento`, `chalet`, `ático`, `dúplex`, `loft`, `garaje`, `habitación`) → `built_area_m2`.
- `property_type` es `NULL` si la migración detectó tipos ambiguos; en la base actual no hay ningún `NULL` (los 10 tipos suman 447). Si apareciera, se aplica `built_area_m2` por defecto y queda documentado en el informe.

El nombre de columna procede de estas dos constantes del módulo (nunca de datos), por lo que la interpolación en el `UPDATE` es segura.

## Flujo (`populate_areas(conn)`)

1. `SELECT id, property_type, short_description_original, description_original FROM properties`.
2. Por inmueble: `valor = extract_sqm(short_description_original)`; solo si es `None`, `valor = extract_sqm(description_original)`. La descripción larga es respaldo: en los datos actuales solo 4 inmuebles la mencionan con M² y ya la tienen en el texto corto.
3. Si hay valor: `UPDATE properties SET <campo destino> = ? WHERE id = ?`. Si no: se anota `{id, fuente, motivo}` en la lista de no extraídos.
4. Devuelve un informe (`dict`) con total, actualizados a `built_area_m2`, actualizados a `plot_area_m2` y detalle de no extraídos. **No hace commit**: en `migrate.py` manda la transacción de la migración; en modo independiente, el CLI confirma al terminar.

## Integración en `migrate.py`

Siguiendo el patrón existente del import hermano (`from dump_reader import dict_rows`, línea 19):

- Añadir `from extract_areas import populate_areas` junto a los imports.
- Llamar a `populate_areas(conn)` **justo antes de `conn.commit()`** (línea 287 actual, tras insertar incidencias y relaciones huérfanas y antes del `PRAGMA foreign_key_check`), dentro de la misma transacción de la migración.
- Incorporar los conteos del informe (`areas_built_filled`, `areas_plot_filled`, `areas_not_extracted`) al `migration-report.json` existente.

## Ejecución independiente

`extract_areas.py` incluye un CLI con `argparse`:

- `--database` (por defecto, `data/ideal-casa.sqlite` relativa al repositorio `ideal-casa-database`).
- `--report` (opcional): ruta donde escribir el informe en JSON; por pantalla siempre se imprime el resumen.

Esto permite rellenar la SQLite actual sin remigrar (SUP-003) y reutilizar la misma lógica en `migrate.py` (SUP-002).

## Validación prevista (SUP-003 / SUP-004)

- Conteos SQL tras poblar: `COUNT(built_area_m2)` = 444, `COUNT(plot_area_m2)` = 3, y ningún inmueble con M² en el texto corto sin campo destino.
- Integridad de textos: volcado (hash) de `title_original`, `short_description_original` y `description_original` antes y después, sin diferencias.
- Informe de extracción con extraídos/no extraídos (`extraction-report.md` en el intent).
- Evidencia visual posterior a CONSTRUCTION: un mismo inmueble (representativo, p. ej. un `piso` con su HTML `<span>` o un `terreno`) mostrado en la fila de la base con el campo relleno y en su título con los M², más los conteos de integridad (SUP-004).
