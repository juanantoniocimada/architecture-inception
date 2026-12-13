# AI-DLC

Este repositorio contiene un flujo reutilizable de intents. Al iniciar un
intent, consulta `aidlc/spaces/default/memory/README.md` y los documentos
relevantes de `aidlc/spaces/default/memory/phases/`.

El prompt `/intent` inicia un intent nuevo en la fase de descubrimiento. Cada
transición requiere la confirmación del usuario y debe documentarse en el
`audit.md` del intent. El dashboard es de solo lectura y no inicia intents
ni guarda transiciones.

No inventes requisitos, eventos ni métricas. Separa las decisiones confirmadas,
el comportamiento observado y las cuestiones pendientes.

Para el ciclo `/intent`, aplica también el núcleo determinista descrito en
`aidlc/engine/` y en `.github/prompts/intent.prompt.md`: valida artefactos,
mantén el registro de eventos como fuente de verdad, no saltes fases y no
registres aprobaciones en nombre del usuario.

**Territorio generado — prohibido leerlo o editarlo:** `aidlc/dashboard/public/`,
`aidlc/dashboard/dist/`, `aidlc/dashboard/.angular/`, `aidlc/dashboard/node_modules/`
y `aidlc/engine/node_modules/`. Son salidas regenerables; la fuente canónica es
`aidlc/spaces/default/intents/` (y la memoria del espacio). Tampoco recorras esas
carpetas con búsquedas: están ignoradas por git a propósito.
