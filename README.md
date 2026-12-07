# Architecture Inception

Base reutilizable AI-DLC para documentar y visualizar intents, extraída del
proyecto local Fuerteguagua sin sus intents, auditorías, evidencias ni memoria
de negocio.

## Contenido

- `.github/prompts/intent.prompt.md`: prompt de inicio `/intent` para Copilot.
- `aidlc/spaces/default/memory/`: ciclo, reglas y esquemas.
- `aidlc/spaces/default/intents/`: intents del espacio, inicialmente vacío.
- `aidlc/dashboard/`: panel Angular de consulta.

El prompt y las reglas describen un proceso asistido por IA; no incluyen un
motor que aplique las transiciones ni una integración automática de eventos de
runtime. El dashboard no inicia intents ni modifica su estado: muestra los
documentos y transiciones disponibles en los archivos.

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
`visual-verification.json`. Las evidencias visuales se buscan en
`aidlc/artifacts/visual-check/<id-o-carpeta-del-intent>/`. El generador publica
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
