# Revisión de resultados — Intent 005

## Resultado

La superficie de los inmuebles queda parametrizada en la SQLite local sin tocar ningún texto original:

- **443** inmuebles con `built_area_m2` (construidos) + **3** con `plot_area_m2` (terrenos) rellenados desde el título visible (`short_description_original`), con `description_original` como respaldo no necesario.
- **1** caso sin rellenar y documentado: id 447 («Casa de 78 M², parcela de 3.500 m2», doble superficie en el mismo texto), dejado a `NULL` por la regla de valor único inequívoco.
- Integridad demostrada: hash SHA-256 de los textos originales idéntico antes/después; conteos 443/3/447 en captura; filas 229 (HTML `<span>`) y 300 (terreno) visibles en Datasette.
- Código: `ideal-casa-database/scripts/extract_areas.py` (nuevo, complejidad máx. 4) integrado en `migrate.py` para futuras reproducciones. Copia previa conservada: `ideal-casa.sqlite.pre-areas.bak`.

## Métricas disponibles (observadas, no estimadas)

- Extracción: 446/447 inmuebles rellenados (99,8%); 1 documentado como no extraíble (0,2%).
- Calidad (TECHNICAL_REVIEW): 4 funciones, 0 ALTA, 0 ATENCIÓN, complejidad ciclomática máxima 4, anidamiento máximo 2.
- Fases recorridas con aprobación escrita del usuario en cada transición: DISCOVERY → INTENT → SPECIFICATION → DESIGN → CONSTRUCTION → TECHNICAL_REVIEW → BUSINESS_VALIDATION → OUTCOME_REVIEW. Gates en PASS: los 8 definidos en `phase-gate-policy.json`.

## Lecciones aprendidas

1. **Flujo de aprobación real**: la frase `APPROVE …` la escribe el usuario en el chat y el asistente la alimenta al prompt TTY del motor (pty/`expect`). Pedirla en una ventana Terminal externa no funcionó con este usuario y dejó procesos colgados bloqueando el lock del intent. En intents 002–005 el patrón válido es siempre chat → motor.
2. **Evidencia visual en el dashboard**: las capturas viven en `visual-evidence/` dentro del directorio del intent y el generador las publica desde ahí al regenerar.
3. **Peligro en `start-ui.sh`**: recrea `ideal-casa.sqlite` desde `schema.sql` (línea 11). Para evidencias se lanzó Datasette directamente desde el `.venv` del repo, sin pasar por ese script.
4. **Datos reales mandan sobre el diseño**: el texto corto contiene también `\u00a0` y valores partidos por `<span>`; el caso dual del id 447 no estaba previsto en el backlog inicial y se resolvió con la regla «sin inventar» ya acordada, documentándolo en lugar de forzar el relleno.

## Pendientes / posibles intents de seguimiento

- **Id 447 (dual)**: parseo separado construida/parcela («Casa de 78 M²» → `built_area_m2`, «parcela de 3.500 m2» → `plot_area_m2`) si se quiere el 447/447.
- **Migración completa de prueba**: ejercitar de extremo a extremo la integración en `migrate.py` (en este intent se verificó por compilación + ejecución independiente de la misma función, por el alcance acordado de no remigrar).
- **Tests automatizados** para `extract_areas.py` (hoy: 9 casos ad hoc + ejecución completa con hash de integridad).
- **Entorno de producción**: no existe todavía; cuando se cree, el script debe ejecutarse allí antes de dar por parametrizadas las superficies en producción.

## Cierre

Con el gate `outcome-review` en PASS y esta revisión registrada, el intent se cierra con la aprobación `intent-complete` del usuario. Sin decisiones bloqueantes abiertas (`decisions.json` vacío).
