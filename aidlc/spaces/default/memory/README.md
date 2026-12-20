# Memoria del espacio

Esta carpeta contiene las reglas reutilizables del ciclo de intents:

- [Fases](./phases/intent-lifecycle.json) (descripción y reglas: [intent-motor-prompt.md](./intent-motor-prompt.md))
- [Política de gates por fase](./phases/phase-gate-policy.json)
- [Esquema de decisiones pendientes](../../../engine/schemas/decisions.schema.json)
- [Construcción y validación](./phases/construction.md)
- [Esquema de backlog](./schemas/backlog.schema.json)
- [Esquema de eventos de runtime](./schemas/runtime-events.schema.json)
- [Esquema de evidencia visual](./schemas/visual-evidence.schema.json)
- [Esquema de revisión de calidad](./schemas/quality-review.schema.json)
- [Esquema del registro de riesgos](./schemas/risk-register.schema.json)
- [Entornos locales de Ideal Casa](./entornos-locales.md)
- [Inventario de la fuente legacy y datos](./fuente-legacy-datos.md)
- [Mapa interactivo del motor](../../../../mapa-interactivo.html): grafo de
  configuración, fases, comandos, intents y sus archivos. Se abre también desde
  la opción «Mapa interactivo» del menú del dashboard (`/mapa-interactivo.html`).
  Es generado; para actualizarlo tras cambiar un intent ejecuta
  `npm --prefix aidlc/dashboard run mapa` desde `architecture-inception/`.
  `watch-intents.mjs` también lo regenera cuando detecta cambios.

Para cada intent de la migración de Ideal Casa, consulta también la
[visión de la migración](./vision-migracion.md), que reúne el contexto y las
decisiones compartidas del proyecto.

La memoria de negocio específica de cada proyecto debe documentarse aquí
separando lo confirmado por el usuario, lo observado y lo pendiente. No incluyas
credenciales ni datos personales.

Para intents que estudien la migración, consulta también el inventario de la
fuente legacy. Sus mapeos son hipótesis basadas en el esquema y el código
disponibles; no son decisiones de migración ni sustituyen el análisis y la
confirmación del alcance.
