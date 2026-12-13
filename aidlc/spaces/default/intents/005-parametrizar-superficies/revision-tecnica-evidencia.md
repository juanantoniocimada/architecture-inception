# Evidencia de revisión técnica — Intent 005

## Alcance revisado

- Módulo nuevo `ideal-casa-database/scripts/extract_areas.py` (sha256 `20a068c004b49c6ce00c86bf7e04a8bd040103144caf273b7fb20abb892254f6`): `extract_sqm`, `target_field`, `populate_areas`, `main`.
- Integración en `migrate.py` (import hermano, llamada antes de `conn.commit()`, conteos en `migration-report.json`): verificada por compilación y revisión del punto de llamada. No se ejecutó una migración completa, fuera del alcance acordado.

## Análisis estático (AST determinista)

Umbrales: ALTA (>20), ATENCIÓN (>10), OK (≤10). Resultados:

| Función | Línea | Complejidad ciclomática | Líneas | Parámetros | Retornos | Anid. máx. | Llamadas | Estado |
|---|---|---|---|---|---|---|---|---|
| `extract_sqm` | 18 | 3 | 10 | 1 | 3 | 1 | 10 | OK |
| `target_field` | 30 | 2 | 3 | 1 | 1 | 0 | 0 | OK |
| `populate_areas` | 35 | 4 | 29 | 1 | 1 | 2 | 8 | OK |
| `main` | 66 | 2 | 14 | 0 | 0 | 1 | 12 | OK |

Resumen: 4 funciones, 0 ALTA, 0 ATENCIÓN, complejidad máxima 4. El detalle completo (con el código de cada función) está en `quality-review.json`, que es la misma fuente que muestra el dashboard.

## Comprobaciones técnicas registradas

- `python3 -m py_compile` sin errores en `extract_areas.py` y `migrate.py`.
- 9 casos de `extract_sqm` verificados (HTML partido `<span>140</span> M²`, miles `36.000 M²`, ambiguo → `None`, decimal → `None`, entidades `&nbsp;`).
- Ejecución real sobre los 447 inmuebles: 443 `built_area_m2` + 3 `plot_area_m2`; único no extraído el id 447 (documentado).
- Hash SHA-256 de los textos originales idéntico antes/después: los textos no se modifican.
- El nombre de columna del `UPDATE` sale de constantes del módulo (`terreno` → parcela; resto → construida), nunca de datos.
- Capturas Datasette verificadas leyendo los PNG (filas 229 y 300, conteos 443/3/447).

## Limitaciones y hallazgos (ver `quality-review.json`)

- **Q-005-01** — Id 447 con doble superficie (78 M² construidos + parcela 3.500 m²) queda a `NULL` por diseño, documentado.
- **Q-005-02** — Decimales con coma rechazados intencionadamente (sin inventar); no hay casos en los datos actuales.
- **Q-005-03** — `property_type` NULL caería a `built_area_m2` por defecto; no hay NULL en la base actual.
- **Q-005-04** — Integración en `migrate.py` no ejercitada con migración completa (fuera del alcance); misma función `populate_areas` sí ejecutada en modo independiente.
- **Q-005-05** — Sin suite de pruebas automatizada; verificación ad hoc + ejecución completa + hash + capturas.

## Conclusión

Revisión técnica sin bloqueos: complejidad baja en todas las funciones, integridad de datos demostrada y limitaciones documentadas. Apto para pasar a BUSINESS_VALIDATION.
