# Ciclo determinista de intents AI-DLC

Este documento define el ciclo común para todos los intents del espacio
`default`. La definición de fases está en
[intent-lifecycle.json](./intent-lifecycle.json).

## Fases

### DISCOVERY (Descubrimiento)
Confirmar el problema, las personas afectadas y la evidencia disponible.

### INTENT (Intención)
Validar el qué, el porqué, el alcance y las preguntas pendientes.

### SPECIFICATION (Especificación)
Convertir la intención en comportamiento comprobable. **En esta fase se genera el backlog** con épicas y HUs de implementación (solo tareas de construcción, no análisis).

### DESIGN (Diseño)
Decidir la solución técnica sin alterar el objetivo de negocio.

### CONSTRUCTION (Construcción)
Implementar el cambio y su documentación relacionada. Se ejecutan las tareas del backlog generado en SPECIFICATION.

### TECHNICAL_REVIEW (Revisión técnica)
Comprobar calidad, compatibilidad y criterios técnicos.

### BUSINESS_VALIDATION (Validación de negocio)
Comprobar con el área solicitante que se resuelve la necesidad.

### OUTCOME_REVIEW (Revisión de resultados)
Registrar aprendizaje, métricas y próximos intents.

## Reglas

- **Backlogs en SPECIFICATION**: El backlog.json se genera en fase SPECIFICATION y contiene SOLO épicas y HUs de implementación (creación de scripts, migración de datos, etc.), nunca análisis o especificación de requisitos. Estos ya están en el intent.md.
- Todos los intents usan las fases centrales salvo una excepción documentada y
  aprobada.
- Las fases se ejecutan en el orden definido por `intent-lifecycle.json`.
- Una transición solo puede avanzar a la fase inmediatamente siguiente.
- Cada transición requiere confirmación explícita del usuario.
- Al completar cada fase, resume su resultado y pregunta: «Vamos a pasar a la
  fase de [nombre de la siguiente fase], ¿sigo? ¿Tienes alguna pregunta?».
  Espera la respuesta y atiende las preguntas antes de avanzar; no confundas una
  pregunta o la ausencia de respuesta con una confirmación.
- Al completar la última fase, pregunta si se puede dar por finalizado el intent
  y si el usuario tiene alguna pregunta. No cierres el intent sin confirmación
  explícita.
- Cada transición se registra en el audit del intent con fase anterior, fase
  siguiente, actor, fecha y preguntas del usuario.
- El audit del intent conserva la conversación entre el usuario y el asistente,
  incluidas preguntas, respuestas y decisiones relevantes. No inventes mensajes
  ni métricas de runtime.
- La ausencia de información en un intent se muestra como pendiente, no se
  completa con suposiciones.
- El estado de una transición no se considera persistente en Git hasta que una
  herramienta con permisos de escritura lo registre en el audit del intent.
- Si existe una integración del runtime, registra sus eventos en
  `runtime-events.jsonl` usando
  [runtime-events.schema.json](./runtime-events.schema.json); si no existe,
  deja constancia de los datos no disponibles.
- Las duraciones no disponibles se muestran como estimadas o no disponibles;
  nunca se presentan como exactas ni se completan manualmente.
- En `TECHNICAL_REVIEW` se ejecuta el análisis estático del código generado:
  complejidad ciclomática y cognitiva, líneas, parámetros, retornos,
  anidamiento y llamadas. El resultado debe quedar visible en el detalle del
  intent antes de permitir la validación de negocio.
- Todo intent debe aportar evidencias del resultado, incluyendo al menos una
  captura o vídeo visible en el dashboard y enlazado en `audit.md`. Si no puede
  obtenerse o comprobarse, registra `BLOCKED` y el motivo.
- En intents con cambios de interfaz o migración de datos se requieren capturas
  y al menos un vídeo final `.webm` o `.mp4`, enlazados en `audit.md`; sin el
  vídeo la demostración queda bloqueada. Para migraciones de datos, usa
  Datasette para mostrar las comprobaciones acordadas sin datos sensibles.
- La demostración visual se organiza mediante `visual-verification.json`, con
  criterios, aplicaciones, rutas, viewport, estados y evidencias. Un intent sin
  cambios de interfaz declara `Verificación visual: N/A` solo para la revisión
  de interfaz; debe producir igualmente las evidencias de su resultado.
- Las pruebas y las capturas o grabaciones requieren autorización explícita del
  usuario; las evidencias visuales no sustituyen las pruebas funcionales o de
  integridad de datos.
- `quality-review.json` y el análisis publicado en el dashboard deben proceder
  del mismo código y coincidir en funciones, métricas y estado; una
  discrepancia impide cerrar la revisión técnica como aprobada.

## Estados de transición

```text
CURRENT_PHASE -> NEXT_PHASE
CURRENT_PHASE -> BLOCKED
CURRENT_PHASE -> CANCELLED
```

No se permiten saltos de fase ni transiciones implícitas causadas por la
existencia de un documento.

## Trigger de inicio

El trigger oficial para iniciar un intent nuevo es `/intent`, definido
en `.github/prompts/intent.prompt.md`.

El trigger:

- crea una nueva sesión de trabajo de intent, sin reutilizar otro intent;
- comienza siempre en `DISCOVERY` («Descubrimiento»);
- hace la primera pregunta sobre el problema o necesidad;
- conserva las respuestas del usuario en el `audit.md` del intent;
- exige confirmación explícita antes de cada cambio de fase.

El dashboard representa el estado publicado, pero no inicia sesiones ni
determina transiciones.
