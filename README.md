# Architecture Inception

Base reutilizable AI-DLC para documentar y visualizar intents, extraída del
proyecto local Fuerteguagua sin sus intents, auditorías, evidencias ni memoria
de negocio.

## Contenido

- `.github/prompts/intent.prompt.md`: prompt de inicio `/intent` para Copilot.
- `aidlc/spaces/default/memory/`: ciclo, reglas y esquemas.
- `aidlc/spaces/default/intents/`: intents del espacio, inicialmente vacío.
- `aidlc/dashboard/`: panel Angular de consulta.

El prompt y las reglas describen el trabajo semántico asistido por IA. El núcleo
determinista de `aidlc/engine/` mantiene el estado proyectado, valida artefactos,
frena saltos de fase, consume aprobaciones de un solo uso y comprueba vínculos de
trazabilidad. El dashboard sigue siendo de consulta: no inicia intents ni
modifica su estado.

## Núcleo determinista del intent

El registro `runtime-events.jsonl` es la fuente de verdad para fases y
aprobaciones; `intent-state.json` es una proyección reconstruible. El motor lee
el catálogo activo en `intent-lifecycle.json`, comprueba el orden de fases,
valida los artefactos con JSON Schema y requiere evidencia local para cerrar
cada gate. La IA propone y redacta; el motor decide mecánicamente si los datos
permiten avanzar. La comprobación de contenido semántico sigue siendo una
revisión humana/IA y debe apoyarse en evidencia real.

Los comandos se ejecutan desde la raíz del repositorio:

```sh
npm --prefix aidlc/dashboard run intent-engine -- init aidlc/spaces/default/intents/001-nombre
npm --prefix aidlc/dashboard run intent-engine -- status aidlc/spaces/default/intents/001-nombre
npm --prefix aidlc/dashboard run intent-engine -- validate aidlc/spaces/default/intents/001-nombre
npm --prefix aidlc/dashboard run intent-engine -- check aidlc/spaces/default/intents/001-nombre problem-and-evidence --status PASS --actor usuario --evidence file:audit.md
npm --prefix aidlc/dashboard run intent-engine -- record-message aidlc/spaces/default/intents/001-nombre --actor user --text "Mensaje exacto del usuario"
npm --prefix aidlc/dashboard run intent-engine -- approve aidlc/spaces/default/intents/001-nombre --action phase-transition --target INTENT --actor usuario
npm --prefix aidlc/dashboard run intent-engine -- transition aidlc/spaces/default/intents/001-nombre --to INTENT --approval <approval-id>
npm --prefix aidlc/dashboard run intent-engine -- model aidlc/spaces/default/intents/001-nombre --model <model-id> --actor usuario
npm --prefix aidlc/dashboard run intent-engine -- decision aidlc/spaces/default/intents/001-nombre add --id DEC-001 --question "¿Qué opción eliges?" --requires-user true --source "intent.md#Preguntas pendientes" --actor assistant
npm --prefix aidlc/dashboard run intent-engine -- decision aidlc/spaces/default/intents/001-nombre resolve --id DEC-001 --resolution "Opción elegida por el usuario" --actor user
```

El modelo se resuelve por este orden: `--model`, `AIDLC_MODEL`, el último modelo
registrado en los eventos del intent y, si no existe, `No disponible`. `init` lo
sella en `intent.opened` y Audit; las fases siguientes lo heredan y lo registran
automáticamente en cada `transition`/`complete` sin repetir la opción. Si el
runtime cambia de modelo durante el intent, ejecuta `model <directorio> --model
<id> --actor <nombre>`: emite `model.changed` con el modelo anterior y el nuevo,
y el dashboard lo muestra en la fase correspondiente.

`init` requiere `intent.md` y abre un intent en la primera fase del catálogo.
Para un intent ya existente, `adopt <directorio> --phase <FASE>` establece
explícitamente una línea base sin reescribir sus documentos. Cada gate se marca
con `check` solo después de comprobar un fichero de evidencia dentro de la
carpeta del intent. La aprobación interactiva requiere escribir una frase
exacta en un terminal y queda ligada a una acción y alcance; es de un solo uso.
Las integraciones que ejecuten una acción externa deben llamar
`authorize-action` antes del efecto para validar y consumir la aprobación.
Este mecanismo registra identidad declarada por el actor, no una identidad
criptográfica del sistema operativo.

`traceability.json` permite vincular cada criterio de aceptación con IDs de
backlog, ficheros de código y evidencias. El validador comprueba que las
referencias existan y que los criterios aparezcan en `intent.md`. Los casos de
regresión del núcleo determinista están en `aidlc/engine/engine.test.mjs`;
ejecútalos con `node --test aidlc/engine/engine.test.mjs`
cuando se solicite una verificación.

Para conservar cada intervención de Audit, el adaptador de conversación debe
llamar `record-message` con el texto exacto y el actor; admite `--stdin` para
pasar el contenido sin interpolarlo en una línea de shell. El repositorio no
incluye todavía una integración automática con la API de conversación de
Copilot/Codex: sin ese adaptador, el registro de mensajes sigue dependiendo del
prompt. Los eventos nuevos se encadenan con SHA-256 para detectar cambios; el
hash no impide que alguien con acceso al repositorio reescriba el archivo y
recalcule toda la cadena.

Las decisiones abiertas se guardan en decisions.json y se proyectan desde
eventos append-only. Una decisión marcada requiresUser: true bloquea las
transiciones mientras siga OPEN; su resolución se confirma en el terminal. Se
puede bloquear un intent con block --reason ... --actor ..., y reanudarlo
requiere una aprobación de un solo uso (approve --action resume --target FASE
seguido de resume --approval ID). Completar OUTCOME_REVIEW también requiere
aprobación interactiva (approve --action intent-complete --target
OUTCOME_REVIEW y luego complete --approval ID).

La política adaptable de gates por fase se configura en
`aidlc/spaces/<espacio>/memory/phases/phase-gate-policy.json`. Selecciona otro
espacio con `AIDLC_SPACE=<espacio>`; el motor falla cerrado si el catálogo y la
política no coinciden.

## Dashboard

Requiere Node.js compatible con Angular 20 y npm.

```sh
cd aidlc/dashboard
npm ci
npm start
```

Abre <http://localhost:4301/>. `npm start` y `npm run build` regeneran los datos
del panel a partir de `aidlc/spaces/default/intents/`. Para reflejar cambios
posteriores, ejecuta `npm run intents` o reinicia el panel.

La sección **Memoria** muestra los archivos Markdown situados directamente en
`aidlc/spaces/default/memory/`. Para añadir la visión de la migración, crea
allí `vision-migracion.md` y regenera los datos del panel. Los documentos se
publican en los datos del dashboard: revisa su contenido antes de exponerlo
y no incluyas información sensible. El lector representa los bloques de
diagramas Mermaid y muestra el código si no puede renderizarlos.

Cada intent es una carpeta con `intent.md` y, opcionalmente, `audit.md`,
`backlog.json`, `quality-review.json`, `runtime-events.jsonl` y
`visual-evidence.json`. Las evidencias visuales viven en la carpeta
`visual-evidence/` dentro de cada intent. El generador publica
los Markdown y evidencias en el dashboard, así que no debe exponerse sin
revisar su contenido ni publicar datos sensibles en este repositorio público.
Todo intent requiere evidencias visibles; una migración de datos requiere
capturas y vídeo de las comprobaciones acordadas en Datasette. Consulta la
[guía de entornos locales](./aidlc/spaces/default/memory/entornos-locales.md)
y las [reglas de construcción](./aidlc/spaces/default/memory/phases/construction.md).

El análisis de código solo busca archivos explícitamente mencionados en el
intent dentro de directorios de código de este repositorio, fuera de `aidlc`.
No analiza automáticamente los repositorios vecinos. La métrica etiquetada como
complejidad cognitiva es una aproximación del generador original, no un análisis
estándar; no debe usarse como sustituto de una herramienta de calidad.
