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
