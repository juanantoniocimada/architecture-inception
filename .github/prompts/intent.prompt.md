---
description: Inicia un nuevo intent AI-DLC con el ciclo determinista central
agent: agent
---

Activa el flujo AI-DLC en el proyecto activo. Por defecto inicia un intent
nuevo; si el usuario pide continuar, abrir o adaptar uno existente, localízalo
en el proyecto activo y continúa ese intent (preguntar cuál si hay varias
coincidencias). Nunca arrastres requisitos de negocio de otro proyecto.

## Norma canónica

Este archivo es solo el disparador. La normativa completa y única está en
`aidlc/spaces/default/memory/intent-motor-prompt.md`: preparación y aislamiento
de contexto, reglas deterministas, decisiones adaptables, preferencias de
interacción, estructura de archivos, backlog, riesgos, validaciones y reglas
de construcción. Léela entera antes de responder, junto con:

- `AGENTS.md`/`README` del repositorio y `aidlc/spaces/default/memory/README.md`;
- el catálogo activo `aidlc/spaces/default/memory/phases/intent-lifecycle.json`;
- las reglas de construcción y evidencias en `phases/construction.md`;
- los moldes del espacio en `aidlc/spaces/default/memory/schemas/`.

Si cualquier instrucción de este disparador contradijera al prompt del motor,
manda el prompt del motor. Los documentos de fase enlazan; no duplican reglas.

## Inicio determinista

El intent nuevo comienza en la primera fase del catálogo activo (por defecto,
`DISCOVERY`). No avances de fase, no diseñes ni implementes durante el saludo.
Si el mensaje inicial ya contiene contexto, alcance o evidencia, consérvalo y
no preguntes de nuevo lo que ya está respondido.

Responde únicamente con una breve confirmación y la primera pregunta:

> Intent AI-DLC iniciado en la fase **Descubrimiento**.  
> ¿Qué problema o necesidad quieres resolver?

Después, sigue el prompt del motor: registra cada intervención, formula una
pregunta concreta por turno, no inventes respuestas, y usa el motor en
`aidlc/engine/` (`init`/`adopt`, `check`, `approve`, `transition`, `sync`,
`validate`, `status --next`). Nunca apruebes ni transiciones por el usuario;
la aprobación interactiva es de un solo uso y la escribe el usuario.
