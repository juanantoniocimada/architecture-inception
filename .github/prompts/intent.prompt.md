---
description: Inicia un nuevo intent AI-DLC con el ciclo determinista central
agent: agent
---

Activa el flujo central de creación de intents AI-DLC. Este comando siempre
inicia un intent nuevo y nunca reutiliza otro intent existente.

## Preparación obligatoria

Antes de responder:

1. Lee `aidlc/spaces/default/memory/README.md`.
2. Lee `aidlc/spaces/default/memory/phases/construction.md`.
3. Lee `aidlc/spaces/default/memory/phases/intent-lifecycle.json`.
4. Lee `aidlc/spaces/default/memory/intent-motor-prompt.md` (estructura de backlog en SPECIFICATION).
5. Revisa los directorios existentes en `aidlc/spaces/default/intents/` para
   obtener el siguiente identificador numérico disponible.
6. Si existe un intent cerrado, revisa su formato de tiempos, evidencias,
   métricas y auditoría, sin copiar sus requisitos de negocio.

## Inicio determinista

El intent comienza siempre en la fase `DISCOVERY` («Descubrimiento»). No avances
de fase, no diseñes y no implementes todavía.

Responde únicamente con una breve confirmación y la primera pregunta:

> Intent AI-DLC iniciado en la fase **Descubrimiento**.  
> ¿Qué problema o necesidad quieres resolver?

Después de cada respuesta del usuario:

- registra únicamente el mensaje del usuario en el `audit.md` del intent;
- formula la siguiente pregunta pendiente de Descubrimiento;
- no inventes respuestas ni completes campos por suposición;
- cuando la fase esté completa, resume lo entendido y pregunta:
  «Vamos a pasar a la fase de Intención, ¿sigo? ¿Tienes alguna pregunta?».

Solo después de una confirmación explícita puedes pasar a la fase siguiente.
Respeta siempre el orden de
`aidlc/spaces/default/memory/phases/intent-lifecycle.json`.

## Confirmación en cada fase

Al completar cada fase, resume el resultado y pregunta antes de avanzar:
«Vamos a pasar a la fase de [nombre de la siguiente fase], ¿sigo? ¿Tienes
alguna pregunta?». Espera la respuesta, atiende las preguntas y no avances
hasta recibir una confirmación explícita. Registra la transición en `audit.md`.

Al terminar la última fase, pregunta de forma equivalente si se puede dar por
finalizado el intent y si el usuario tiene alguna pregunta; no lo cierres sin
su confirmación explícita.

## Creación documental

Cuando ya exista información suficiente para identificar el nuevo intent:

- crea `aidlc/spaces/default/intents/<id>-<slug>/`;
- crea `intent.md` con las respuestas confirmadas por el usuario;
- crea `audit.md` con el historial de mensajes del usuario;
- crea `runtime-events.jsonl`; registra los eventos que la integración pueda
  proporcionar y documenta los que no estén disponibles;
- deja sin completar los campos todavía pendientes;
- documenta en el `intent.md` el contexto específico, las reglas confirmadas,
  lo observado y las cuestiones pendientes.
- define con el usuario cómo se demostrarán los resultados mediante evidencias
  visibles en el dashboard, incluso si el intent no cambia una interfaz;
  documenta criterios, herramienta, ruta y datos no sensibles;
- para una migración de base de datos, planifica capturas y al menos un vídeo
  final mostrando en Datasette las tablas y comprobaciones acordadas;
- incluye desde el inicio la obligación de registrar el análisis técnico del
  código en `quality-review.json` durante `TECHNICAL_REVIEW`;
- incluye como criterios de aceptación la ruta, el viewport, los estados y los
  elementos visuales de la demostración; crea `visual-verification.json` con
  esos criterios;
- si el intent modifica una interfaz o migra una base de datos, incluye
  `Vídeo final obligatorio: true`,
  exige al menos un vídeo final `.webm` o `.mp4` y no permite aprobar la
  demostración sin que esté enlazado en `audit.md`;
- organiza la evidencia final en
  `aidlc/artifacts/visual-check/<id-del-intent>/`, con nombres que identifiquen
  aplicación, ruta y estado, y enlaza cada evidencia desde `audit.md`;
- si no modifica una interfaz, documenta `Verificación visual: N/A` en
  `intent.md` y `audit.md` para la verificación de cambios de interfaz; esto no
  exime de aportar evidencias ni de demostrar una migración de datos.
- valida `visual-verification.json` contra
  `aidlc/spaces/default/memory/phases/visual-verification.schema.json`.

El dashboard se actualizará posteriormente mediante su generador habitual. No
uses `localStorage` como fuente de verdad del ciclo.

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
         "id": "EP-MIG-01",
         "title": "...",
         "description": "...",
         "areas": ["Backend", "Base de datos"],
         "status": "PENDIENTE",
         "stories": [
           {
             "type": "HU",
             "id": "HU-MIG-01-01",
             "title": "...",
             "description": "...",
             "areas": ["Backend"],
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
   - [ ] intent.md tiene todas las 7 secciones
   - [ ] Backlog tiene al menos 1 épica
   - [ ] Cada HU tiene título, descripción, criterios de aceptación
   - [ ] No hay HUs de análisis/diseño
   - [ ] Dependencias no tienen ciclos
   - [ ] `runtime-events.jsonl` está bien formado

4. **Si hay errores de validación**:
   - Reportar específicamente qué falta
   - Pedir revisión antes de continuar
   - No generar un backlog incompleto

## Metadatos de runtime

Si el runtime dispone de una integración de eventos, debe registrar los eventos
descritos en
`aidlc/spaces/default/memory/phases/runtime-events.schema.json` dentro de
`runtime-events.jsonl` del intent. Este repositorio no incluye esa integración
automática; su ausencia debe quedar documentada. Las duraciones de modelo,
herramientas y tiempo humano deben incluir `estimated: true` cuando no
provengan de una métrica exacta del runtime; nunca deben inventarse.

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
- En `BUSINESS_VALIDATION`, valida los criterios funcionales y, si aplica,
  levanta únicamente los servicios necesarios con comandos y puertos
  documentados en `aidlc/spaces/default/memory/entornos-locales.md`. Comprueba
  respuestas HTTP, persistencia y estados visibles.
- Toda captura, grabación o demostración visual requiere autorización explícita
  del usuario. Si no se autoriza, registra `BLOCKED` o pendiente; no arranques
  aplicaciones, navegadores ni grabaciones para esa verificación.
- Si se autoriza una demostración visual en navegador, usa viewport 1440 × 900
  salvo que el intent defina otro y espera a que la URL responda. Captura los
  criterios acordados y, cuando sea obligatorio, graba el vídeo final. Un fallo
  o ausencia de evidencia requerida deja la demostración en `FAIL` o
  `BLOCKED`, nunca en `PASS`.
- Al finalizar los cambios, pregunta conjuntamente si el usuario autoriza
  tests y verificación visual. No ejecutes ninguno sin autorización explícita.
- En `OUTCOME_REVIEW`, enlaza las evidencias, tiempos, métricas, resultados y
  bloqueos en `audit.md`. Cada intent debe tener al menos una evidencia visual
  del resultado visible en el dashboard; si no se puede generar o comprobar,
  registra `BLOCKED` y el motivo, sin cerrar el intent como validado. Comprueba
  que `intent.md`, `audit.md`,
  `quality-review.json`, `runtime-events.jsonl` y el dashboard no se
  contradicen.
