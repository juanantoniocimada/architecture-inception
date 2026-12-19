# Mejoras del motor IA (AI-DLC)

Registro de propuestas de mejora del motor AI-DLC de `architecture-inception`.
Este fichero es solo una lista de propuestas: anotar una mejora aquí **no** la
da por aplicada. Cada propuesta necesita, antes de ejecutarse, su propio intent
o tarea con evidencia y tests.

## MEJ-001 — Borrar la fase INTENT: no hace nada

- **Estado:** propuesta, no aplicada.
- **Origen:** intent `006-despliegue-entorno-dev`.

### Propuesta

Eliminar la fase `INTENT` del ciclo (`DISCOVERY → SPECIFICATION → DESIGN → …`)
porque no aporta trabajo propio: es un checkpoint documental redundante.

### Explicación (caso intent 006)

La fase INTENT fue deliberadamente breve. El artefacto exigido (`intent.md`)
ya existía desde DISCOVERY porque el motor lo requiere para inicializar el
intent, y las decisiones DEC-001..005 se cerraron durante DISCOVERY. En INTENT
solo se actualizó la cabecera de fase, se verificó que el objetivo, el contexto
(confirmado/observado/pendiente), el alcance y las preguntas están
documentados, y se marcó el gate `intent-context-scope` en PASS con
`intent.md` como evidencia. No se implementó código, ni backlog, ni diseño
técnico, ni despliegue en Dokploy, ni commits; esas tareas corresponden a
SPECIFICATION, DESIGN y CONSTRUCTION. Por tanto, INTENT actuó como checkpoint
documental, no como fase de construcción.

### Evidencia en el código

- `aidlc/spaces/default/memory/phases/intent-lifecycle.json`: `INTENT` se
  define como "Validate what, why, scope, and open questions", trabajo que ya
  se hace al redactar `intent.md` en DISCOVERY.
- `aidlc/spaces/default/memory/phases/phase-gate-policy.json`: el único gate
  de INTENT es `intent-context-scope`, con `intent.md` como artefacto
  requerido — el mismo fichero que DISCOVERY ya exige para abrir el intent.
- Intent 006: `runtime-events.jsonl` muestra la transición
  `DISCOVERY → INTENT` y el gate `intent-context-scope` en PASS sin ningún
  artefacto nuevo generado en la fase.

### Qué habría que tocar si se aprueba (pendiente, no hecho)

1. Quitar `INTENT` de `intent-lifecycle.json` y de `phase-gate-policy.json`;
   decidir si el gate `intent-context-scope` se funde en DISCOVERY (p. ej.
   junto a `problem-and-evidence`) o en SPECIFICATION.
2. Actualizar `intent-motor-prompt.md` (orden de fases y paso a paso), el
   `README.md` de `architecture-inception` y los ejemplos de comandos.
3. Ajustar el dashboard y el mapa interactivo si listan fases desde el
   catálogo (deberían leer el catálogo nuevo sin cambios, verificarlo).
4. Actualizar/añadir casos en `aidlc/engine/engine.test.mjs` y ejecutar
   `validate` sobre los intents existentes.
5. Tratar los intents existentes que ya pasaron por INTENT: el histórico en
   `runtime-events.jsonl` no se reescribe (es la fuente de verdad); los
   intents activos que estén en INTENT necesitan una regla de migración
   explícita (p. ej. `adopt` a la fase equivalente nueva).

### Riesgo a vigilar

Si se borra sin más, se pierde el checkpoint explícito de "objetivo, contexto
y alcance documentados" antes de SPECIFICATION. La propuesta solo tiene
sentido si ese checkpoint queda absorbido por DISCOVERY o SPECIFICATION, no
eliminado sin sustituir.
