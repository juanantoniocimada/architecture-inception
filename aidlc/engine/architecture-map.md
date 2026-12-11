# Arch Inception: archivos principales y cómo se conectan

Ejemplo: el desarrollador escribe **«/intent crear un formulario con teléfono,
base de datos y backend»**. El esquema muestra qué archivos participan y cómo
se pasan el trabajo. Cada caja empieza por el nombre del archivo.

```mermaid
flowchart TD
  DEV[Desarrollador escribe /intent<br/>«Crear formulario con teléfono,<br/>base de datos y backend»]

  PROMPT[<b>.github/prompts/intent.prompt.md</b><br/>Extensión: .md<br/>Arranca el flujo /intent]
  GUIDE[<b>intent-motor-prompt.md</b><br/>Extensión: .md<br/>Guía a la IA para entender este proyecto]
  INTENT[<b>intent.md</b><br/>Extensión: .md<br/>Guarda el objetivo acordado]
  AUDIT[<b>audit.md</b><br/>Extensión: .md<br/>Resume conversación, acuerdos y avances]
  BACKLOG[<b>backlog.json</b><br/>Extensión: .json<br/>Divide el objetivo en tareas]
  TRACE[<b>traceability.json</b><br/>Extensión: .json<br/>Une objetivos, tareas y pruebas]

  PHASES[<b>intent-lifecycle.json</b><br/>Extensión: .json<br/>Indica el orden de las fases]
  GATEPOLICY[<b>phase-gate-policy.json</b><br/>Extensión: .json<br/>Indica qué revisar antes de avanzar]
  ENGINE[<b>intent-engine.mjs</b><br/>Extensión: .mjs<br/>Aplica las reglas y registra cada avance]
  EVENTS[<b>runtime-events.jsonl</b><br/>Extensión: .jsonl<br/>Guarda el historial que permite reconstruir el intent]
  STATE[<b>intent-state.json</b><br/>Extensión: .json<br/>Indica la fase actual]
  GATES[<b>phase-gates.json</b><br/>Extensión: .json<br/>Muestra revisiones aprobadas o pendientes]
  DECISIONS[<b>decisions.json</b><br/>Extensión: .json<br/>Muestra preguntas que esperan respuesta]

  GENERATOR[<b>generate-intents.mjs</b><br/>Extensión: .mjs<br/>Prepara la información para mostrarla]
  INDEX[<b>intents.json</b><br/>Extensión: .json<br/>Resumen que lee el dashboard]
  DASHBOARD[Dashboard<br/>Muestra fase, Audit, tareas,<br/>riesgos y evidencias]

  DEV -->|inicia| PROMPT
  PROMPT -->|pasa el control a| GUIDE
  GUIDE -->|la IA entiende y documenta el pedido en| INTENT
  GUIDE -->|la IA resume la conversación en| AUDIT
  INTENT -->|la IA organiza el trabajo en| BACKLOG
  INTENT -->|la IA enlaza objetivos con tareas en| TRACE
  PHASES -->|marca el orden para| ENGINE
  GATEPOLICY -->|marca las revisiones para| ENGINE
  INTENT -->|el motor comprueba el objetivo de| ENGINE
  BACKLOG -->|el motor comprueba las tareas de| ENGINE
  TRACE -->|el motor comprueba los enlaces de| ENGINE
  ENGINE -->|registra fases, decisiones y aprobaciones en| EVENTS
  EVENTS -->|se resume en| STATE
  EVENTS -->|se resume en| GATES
  EVENTS -->|se resume en| DECISIONS
  INTENT --> GENERATOR
  AUDIT --> GENERATOR
  BACKLOG --> GENERATOR
  TRACE --> GENERATOR
  EVENTS --> GENERATOR
  STATE --> GENERATOR
  GATES --> GENERATOR
  DECISIONS --> GENERATOR
  GENERATOR -->|genera| INDEX
  INDEX -->|lo presenta en| DASHBOARD

  classDef person fill:#DBEAFE,stroke:#2563EB,color:#172554,stroke-width:2px;
  classDef ai fill:#F3E8FF,stroke:#9333EA,color:#581C87,stroke-width:2px;
  classDef rules fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px;
  classDef files fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
  classDef view fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
  class DEV person;
  class PROMPT,GUIDE ai;
  class ENGINE,PHASES,GATEPOLICY rules;
  class INTENT,AUDIT,BACKLOG,TRACE,EVENTS,STATE,GATES,DECISIONS,INDEX files;
  class GENERATOR,DASHBOARD view;
```

**Colores:** azul = desarrollador; morado = instrucciones de la IA; verde =
reglas y motor; amarillo = archivos donde queda guardada la información;
turquesa = preparación y consulta del dashboard.

Las cajas son los archivos principales. Las frases sobre las flechas explican
qué entrega uno al siguiente. El motor controla el orden y las comprobaciones;
la IA interpreta el pedido y prepara los documentos; el desarrollador aclara y
confirma lo que solo él puede decidir.
