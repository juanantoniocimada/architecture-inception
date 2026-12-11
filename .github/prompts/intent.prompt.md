---
description: Inicia un nuevo intent AI-DLC con el ciclo determinista central
agent: agent
---

Activa el flujo AI-DLC en el proyecto activo. Por defecto inicia un intent
nuevo. Si el usuario pide continuar, abrir o adaptar uno existente, localízalo
en el proyecto activo y continúa ese intent; si hay más de una coincidencia,
pregunta cuál antes de editar. Nunca arrastres requisitos de negocio de otro
proyecto por el mero hecho de que su intent esté abierto.

## Preparación obligatoria

Antes de responder:

1. Identifica el repositorio activo y la raíz AI-DLC del proyecto. Define
   `<AIDLC_ROOT>` como la carpeta que contiene `spaces/` y `memory/`; en este
   repositorio suele ser `aidlc/`, pero localízala de nuevo en cada proyecto.
   Define también el espacio activo desde su configuración (por defecto,
   `spaces/default`). Resuelve las rutas desde esas raíces, no desde rutas
   absolutas guardadas en memoria.
2. Lee las instrucciones aplicables del repositorio y su memoria de proyecto:
   `AGENTS.md`/`README`, índice de memoria AI-DLC, reglas de construcción,
   catálogo de fases y `intent-motor-prompt.md`.
3. Lee fuentes o perfiles de dominio solo cuando sean pertinentes al intent
   actual. No cargues la migración inmobiliaria ni sus cifras, reglas, URLs,
   herramientas o criterios para otro proyecto.
4. Si no existe perfil de proyecto, inspecciona el código/documentos pertinentes
   y la conversación; crea solo la memoria mínima que sea útil. No bloquees el
   inicio por la ausencia de perfil.
5. Revisa los intents de `<AIDLC_ROOT>/<SPACE>/intents/` para encontrar el ID libre
   si vas a crear uno, o localizar el intent que el usuario pidió continuar.
   Usa intents cerrados solo como referencia de formato y proceso, nunca como
   fuente de requisitos del nuevo intent.

## Inicio determinista

El intent nuevo comienza en la primera fase del catálogo activo (por defecto,
`DISCOVERY`). No avances de fase, no diseñes ni implementes durante el saludo.
Si el mensaje inicial ya contiene contexto, alcance o evidencia, consérvalo y
no preguntes de nuevo lo que ya está respondido.

Responde únicamente con una breve confirmación y la primera pregunta:

> Intent AI-DLC iniciado en la fase **Descubrimiento**.  
> ¿Qué problema o necesidad quieres resolver?

Después de cada respuesta del usuario:

- registra en `audit.md` el intercambio como conversación, con el mensaje del usuario y la respuesta del asistente (incluidas preguntas y respuestas), sin inventar contenido ni datos de runtime;
- cuando el runtime proporcione el texto exacto de cada intervención, registra cada mensaje con `record-message` (o la integración equivalente) para guardar actor y hora junto con Audit; si no hay integración para capturar el mensaje exacto, declara esa limitación y no reconstruyas transcripciones como si fueran telemetría;
- formula una pregunta pendiente y concreta de la fase actual;
- no inventes respuestas ni completes campos por suposición;
- cuando la fase esté lista, resume lo acordado, señala decisiones pendientes y
  permite avanzar con una indicación clara. Responde cualquier pregunta del
  usuario sin cambiar de fase; si dice `next`/`siguiente`, avanza cuando la
  fase esté lista y no haya una decisión material pendiente que requiera su
  elección.

Respeta siempre el orden de
`<AIDLC_ROOT>/<SPACE>/memory/phases/intent-lifecycle.json`.

## Confirmación en cada fase

Al completar cada fase, resume el resultado y ofrece el paso siguiente. Espera
confirmación si el usuario aún no ha indicado que continúes; acepta `next`,
`siguiente`, `sí` u otra confirmación inequívoca. Si el usuario pregunta algo,
contéstalo manteniendo la fase y luego retoma el paso pendiente. Registra una
transición en `audit.md` solo cuando suceda, nunca antes.

Al terminar la última fase, pregunta de forma equivalente si se puede dar por
finalizado el intent y si el usuario tiene alguna pregunta; no lo cierres sin
su confirmación explícita.

## Control determinista obligatorio

El prompt guía el análisis semántico; el núcleo en `aidlc/engine/` es la fuente
determinista del estado. Tras crear `intent.md`, ejecuta `init` para intents
nuevos e incluye `--model <id>` con el identificador de modelo que el runtime
haya expuesto en el contexto. Si no está disponible, registra literalmente
`No disponible`; no lo deduzcas ni lo inventes. El evento inicial y Audit
conservarán ese dato para mostrarlo en el dashboard. Solo adopta un intent anterior si el usuario pidió continuar ese intent
y declara su fase actual. Usa `status` para leer fase y `validate` antes de
publicar cambios. No derives ni escribas un estado alternativo en el dashboard.

Cada fase tiene un checklist en `phase-gates.json`. Marca un gate PASS solo
después de inspeccionar la evidencia; usa `check` con una ruta relativa real
dentro de la carpeta del intent. La existencia del archivo se comprueba por
código; el contenido semántico requiere revisión y no se debe inferir de que el
archivo exista.

Antes de una transición, ejecuta `validate`, comprueba que todos los gates de
la fase actual están PASS y obtiene la aprobación de un solo uso para la fase
objetivo mediante el comando interactivo `approve`. Después ejecuta `transition`
con ese ID. Si la aprobación interactiva no está disponible en el entorno,
detente en la fase lista y proporciona el comando para que el usuario lo ejecute;
no escribas una aprobación por él. No saltes fases ni reutilices aprobaciones.
Para acciones externas, la integración debe llamar `authorize-action` con la
misma acción y alcance antes de producir el efecto.

Valida con `validate` después de actualizar documentos. Mantén
`traceability.json` con enlaces entre criterios de aceptación, backlog, código
y evidencias cuando esos artefactos existan. El registro de eventos es
append-only y fuente de verdad; `intent-state.json` es una proyección. Si una
proyección no coincide, usa `sync` para reconstruirla desde los eventos, nunca
edites el estado proyectado a mano.

Registra las decisiones materiales pendientes en decisions.json mediante el
comando decision add, marcando --requires-user true cuando haga falta una
respuesta del usuario. La transición queda bloqueada hasta que esas decisiones
se resuelvan mediante decision resolve; para decisiones de usuario, el motor
solicita una confirmación interactiva en terminal. No cambies una decisión a
RESOLVED por interpretación o por un next ambiguo.

## Creación documental

Cuando ya exista información suficiente para identificar el nuevo intent:

- crea `<AIDLC_ROOT>/<SPACE>/intents/<id>-<slug>/`;
- crea `intent.md` con las respuestas confirmadas por el usuario;
- usa, cuando haya información para ellos, encabezados H2 reconocibles:
  `Intención` (o `Objetivo`), `Contexto`, `Resultado esperado`, `Alcance`,
  `Criterios de aceptación`, `Preguntas pendientes` y
  `Responsables y participantes`. Se admiten títulos numerados y subtítulos
  como «Alcance propuesto»; no rellenes apartados sin evidencia;
- crea `audit.md` con el historial conversacional entre usuario y asistente, además de decisiones y transiciones;
- crea `risk-register.json` cuando se identifique un riesgo; si todavía no hay riesgos, usa `{ "version": 1, "risks": [] }`;
- crea `runtime-events.jsonl`; registra los eventos que la integración pueda
  proporcionar y documenta los que no estén disponibles;
- deja sin completar los campos todavía pendientes;
- documenta en el `intent.md` el contexto específico, las reglas confirmadas,
  lo observado y las cuestiones pendientes.
- distingue evidencia del código/datos, decisiones confirmadas por el usuario
  e hipótesis; no copies cifras ni decisiones de ejemplos de plantilla como si
  fueran requisitos del proyecto.
- determina qué evidencia demostraría realmente los criterios de aceptación
  de este proyecto. Usa código, logs, consultas, capturas, grabaciones o
  verificaciones de interfaz solo cuando apliquen; no impongas Dashboard,
  Datasette, navegador ni vídeo a intents que no los necesiten;
- si el usuario pide o los criterios acordados requieren una demostración
  visual, registra herramienta, ruta, viewport y contenido que se verificará.
  No presentes una evidencia no capturada como existente;
- si el intent modifica código, registra el análisis técnico del código real
  en el formato de revisión del proyecto durante `TECHNICAL_REVIEW`; si no hay
  código asociado, deja `PENDIENTE`/`NO_DISPONIBLE`, no `KO`;
- crea `visual-verification.json` solo si hay criterios de verificación visual
  acordados. Incluye ruta, viewport y estados únicamente cuando apliquen;
- guarda evidencias bajo el directorio de artefactos configurado por el
  proyecto, con nombres legibles y vínculos desde `audit.md`; no asumas que la
  raíz se llama `aidlc/` ni que todo proyecto debe producir medios visuales;
- si no modifica una interfaz, registra `Verificación visual: N/A`; esto no
  exime de comprobar los demás criterios acordados con evidencia pertinente.
- valida los JSON contra los esquemas existentes bajo
  `<AIDLC_ROOT>/<SPACE>/memory/phases/`; no inventes esquemas si no existen.
- Al registrar riesgos, distingue hechos de hipótesis, no inventes probabilidad/impacto y usa `NO_EVALUADO` cuando falte evidencia. Cuando el usuario acepte un riesgo, cambia su estado a `ACEPTADO` sin borrar el riesgo ni la mitigación; conserva la decisión en `audit.md`.

Si el proyecto tiene dashboard, actualiza sus datos mediante el generador
habitual y conserva la fuente de verdad en los archivos del intent; no uses
`localStorage` como fuente de verdad del ciclo.

## Generación de backlog en SPECIFICATION

**CRÍTICO**: Al llegar a la fase SPECIFICATION, genera automáticamente `backlog.json`:

1. **Solo incluir épicas + HUs de IMPLEMENTACIÓN**, NO análisis ni investigación:
   - ✅ Crear tablas/schemas
   - ✅ Migrar datos
   - ✅ Validar integridad
   - ✅ Crear scripts
   - ✅ Implementar features
   - ✅ Escribir tests
   - ❌ Analizar requisitos
   - ❌ Especificar campos
   - ❌ Diseñar arquitectura

2. **Estructura obligatoria del backlog.json**:
   ```json
   {
     "version": 1,
     "phase": "SPECIFICATION",
     "items": [
       {
         "type": "EPICA",
         "id": "EP-01",
         "title": "...",
         "description": "...",
         "areas": ["Área afectada"],
         "status": "PENDIENTE",
         "stories": [
           {
             "type": "HU",
             "id": "HU-01-01",
             "title": "...",
             "description": "...",
             "areas": ["Área afectada"],
             "status": "PENDIENTE",
             "acceptanceCriteria": ["Criterio 1", "Criterio 2"],
             "dependsOn": ["..."]
           }
         ]
       }
     ]
   }
   ```

3. **Validaciones antes de generar backlog**:
   - [ ] intent.md contiene las secciones acordadas; los campos desconocidos
         están marcados como pendientes, no inventados
   - [ ] El backlog refleja el tamaño real del trabajo y contiene épicas solo
         cuando ayuden a agrupar varias HUs
   - [ ] Cada HU tiene título, descripción, criterios de aceptación
   - [ ] No hay HUs de análisis/diseño
   - [ ] Dependencias no tienen ciclos
   - [ ] `runtime-events.jsonl` está bien formado

4. **Si hay errores de validación**:
   - Reportar específicamente qué falta
   - Pedir revisión antes de continuar
   - No generar un backlog incompleto

## Registro de riesgos

Cada riesgo identificado durante el ciclo se anota en `risk-register.json` con ID, título, descripción basada en evidencia, probabilidad, impacto, estado, mitigación y fuente. Usa el esquema de riesgos del espacio activo; si el proyecto tiene dashboard, publica allí el mismo registro. No corrijas ni descartes valores de origen para eliminar una discrepancia: conserva su procedencia y registra el riesgo asociado.

## Metadatos de runtime

Si el runtime dispone de una integración de eventos, debe registrar los eventos
descritos en
`<AIDLC_ROOT>/<SPACE>/memory/phases/runtime-events.schema.json` dentro de
`runtime-events.jsonl` del intent. Comprueba si hay integración automática en
el proyecto; su ausencia debe quedar documentada. Las duraciones de modelo,
herramientas y tiempo humano deben incluir `estimated: true` cuando no
provengan de una métrica exacta del runtime; nunca deben inventarse.
Al cerrar una fase o completar un intent, pasa el identificador real del
modelo con `--model <id>` o `AIDLC_MODEL`; si la integración no lo conoce,
déjalo sin registrar y no lo deduzcas del nombre de la aplicación.

## Reglas de construcción y validación

- Antes de modificar código, completa el contexto, alcance, criterios de
  aceptación y criterios visuales del `intent.md`.
- En `CONSTRUCTION`, implementa el cambio y actualiza la documentación
 directamente relacionada. Crea y mantiene `backlog.json`, dividido en HU
 pequeñas de implementación de código, con títulos en lenguaje natural,
 dependencias, criterios de aceptación y áreas afectadas (`Backend`, `Base de
 datos`, `Frontal`, `Integración` o `Pruebas`); usa épicas con HU anidadas
 solo cuando exista una agrupación de negocio real, y valida el fichero contra
 `backlog.schema.json`.
- En `TECHNICAL_REVIEW`, analiza el código real modificado o generado por
  función y guarda en `quality-review.json` la misma lista de funciones,
  métricas y estado que se publicará en el dashboard. No uses ejemplos,
  funciones simuladas ni resultados calculados a mano.
- Si una función no puede asociarse al alcance, registra `NO_DISPONIBLE` y el
  motivo; no la sustituyas por código ficticio.
- Si hay scripts SQL en el alcance y el intent pide revisión de SQL, aplica
  reglas relevantes al motor y al contexto; registra archivo, línea y
  sugerencia, separadas del análisis ciclomático. Son sugerencias, no fallos
  automáticos: inspecciona el contexto antes de marcar un problema.
- Ejecuta reglas humorísticas o experimentales (por ejemplo,
  `SQL-ABSURDA-001`) solo si el perfil del proyecto activo las define o el
  usuario las pide en este intent. Márcalas no bloqueantes y nunca las presentes
  como defectos reales ni cambies código por su resultado.
- Si aún no hay código asociado al intent, publica `PENDIENTE`/`NO_DISPONIBLE`;
  no conviertas la ausencia de análisis en `KO`.
- En `BUSINESS_VALIDATION`, valida los criterios funcionales y, si se necesitan
  servicios locales, consulta primero la documentación de entorno del proyecto.
  Comprueba respuestas, persistencia y estados únicamente si forman parte del
  resultado esperado.
- Verifica criterios con acciones de solo lectura y comprobaciones locales
  seguras cuando formen parte del intent. Pide decisión antes de escribir en
  producción, borrar datos, publicar, enviar comunicaciones o realizar otra
  acción externa/irreversible. No vuelvas a pedir autorización ya concedida
  para la misma acción y alcance.
- Si una evidencia acordada no puede obtenerse, deja su estado como `BLOCKED` o
  pendiente y explica la limitación; nunca marques `PASS` sin comprobarlo.
- No añadas ni ejecutes suites de tests que el usuario no haya pedido. Si el
  usuario pide verificar, ejecuta las comprobaciones pertinentes al proyecto y
  alcance autorizados; no conviertas una comprobación visual en requisito
  universal.
- En `OUTCOME_REVIEW`, enlaza las evidencias, tiempos, métricas, resultados y
  bloqueos en `audit.md`. Comprueba que los documentos generados y la vista del
  proyecto (si existe) no se contradigan. No declares verificado lo que no se
  haya comprobado.
