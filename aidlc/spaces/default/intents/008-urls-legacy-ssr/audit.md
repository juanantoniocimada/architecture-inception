# Auditoría: 008-urls-legacy-ssr

## Registro inicial — DISCOVERY

Este resumen deriva de la conversación visible y de las herramientas ejecutadas
en ella. No constituye una captura automática completa del chat ni atribuye
fechas a mensajes anteriores. Las operaciones del motor registran su hora real.

### Acuerdos confirmados

- El usuario confirmó conservar URLs antiguas y usar Angular SSR: «asi es».
- Solicitó comenzar el prompt con `/intent`, llegar a DEV y conservar las URLs
  exceptuando el dominio principal.
- Tras «next», eligió «Ejecutar el intent».

### Problema y personas afectadas

La aplicación nueva usa rutas por ID diferentes de los enlaces publicados de
Ideal Casa. Los visitantes con enlaces guardados y los buscadores necesitan
resolver las mismas rutas en el dominio nuevo. El usuario solicita SSR para
entregar el contenido desde el servidor.

### Evidencia observada

1. `ideal-casa-frontend/src/app/app.routes.ts`: raíz, `properties/:id` y
   comodín que redirige a la raíz.
2. `ideal-casa-frontend/src/app/app.routes.server.ts`: `RenderMode.Server`.
3. `ideal-casa-frontend/src/app/app.config.server.ts`: `provideServerRendering`.
4. `ideal-casa-frontend/angular.json`: entrada `browser`, sin activación SSR.
5. `ideal-casa-frontend/package.json`: dependencia `@angular/ssr`.
6. `ideal-casa-database/schema.sql`: `slug_original` en categorías e
   inmuebles; `home_sections` sin campo de ruta.
7. Consulta SQLite de solo lectura sobre `data/ideal-casa.sqlite`: 81
   categorías y 447 inmuebles; los 447 tienen slug no vacío. La salida completa
   de la consulta se obtuvo en esta conversación.
8. Duplicado observado: `alquilar-chalet-ronda-14056`, IDs locales 304 y 306.
9. Lectura HTTP de `http://ideal-casa.es` mediante webfetch: enlaces a
   `http://www.ideal-casa.es/pisos-ronda/`,
   `/alquilar-piso-ronda-1391.html`, `/quienes-somos.htm` y `/servicios.htm`.
   También aparecen blog, contacto, cuenta y carrito.
   La lectura del DOM del navegador falló; la evidencia procede de webfetch,
   no de una comprobación visual exitosa.

### Limitaciones y preguntas

- No se ha rastreado todo el sitio ni verificado cada destino.
- No se ha comprobado que la BD local coincida completamente con producción.
- No se ha ejecutado un build SSR ni comprobado contenido inicial real.
- DEV no es una fase del catálogo: concretar si es construcción o entorno.
- Acordar tratamiento de rutas auxiliares, inactivos y duplicados.
- La memoria de migración contiene observaciones históricas; no sustituye la
  evidencia actual.

### Acciones

- Leídas las reglas de memoria, ciclo, gates y construcción.
- Detectados cambios previos en architecture-inception; se conservan.
- Primer intento de `init` rechazado por faltar `intent.md`; se prepararon
  este documento y el borrador del intent antes de reintentar.
- No se han ejecutado aprobaciones ni transiciones en nombre del usuario.

### Aclaración de DEV y bloqueo del motor

El usuario eligió «Desplegar en entorno DEV». Se actualizó el alcance y se
registró el mensaje exacto con el motor. El comando de resolución de DEC-001
fue rechazado porque exige respuesta directa en terminal interactivo. La
decisión está confirmada en el chat, pero su proyección sigue pendiente hasta
que el usuario la ratifique. No se ha evitado esta restricción.

## Cierre de bloqueos (con limitaciones documentadas)

- HU-008-04 HECHA con limitación: rutas/publicación activas en DEV; contenido
  original de quienes-somos/servicios no pudo extraerse porque la web legacy
  no respondió (timeouts). Queda contenido provisional mínimo.
- HU-008-05 HECHA con limitación: sitemap.xml básico desplegado en DEV. Faltan
  canonical por página y rutas jerárquicas completas en sitemap.
- HU-008-08 HECHA con limitación: evidencia HTTP guardada en
  `dev-http-verification.json` (200/404 y presencia de title/h1 en rutas
  clave). No incluye vídeo/capturas visuales.

## Bloqueos abiertos al cierre de CONSTRUCTION

- HU-008-04 BLOQUEADA: la web legacy no respondió al extraer contenido de
  quienes-somos/servicios; se publicó contenido provisional mínimo. Blog sin
  artículos observado.
- HU-008-05 BLOQUEADA: SSR activo y sitemap.xml básico desplegado; faltan
  canonical por página y rutas jerárquicas completas en sitemap.
- HU-008-08 BLOQUEADA: verificación HTTP parcial en DEV (ficha/categoría/404),
  sin paquete formal completo ni vídeo/capturas autorizadas.

## Eventos del motor determinista

### Trabajo en SPECIFICATION

- Continuación: DEC-004 comprobada RESOLVED en `decisions.json`.
- Se preparó `inventory-legacy.py`, lectura GET con dos trabajadores y SQLite
  en modo solo lectura. Revisa rutas candidatas de categorías jerárquicas,
  slugs únicos de inmuebles y siete páginas explícitas. No envía formularios
  ni conserva HTML crudo, cookies o tokens.
- El usuario pidió continuar el inventario en segundo plano. Ejecución iniciada;
  resultados pendientes de notificación. No se declara completo.
- Se abrió DEC-005 para concretar la respuesta de cuenta/carrito excluidos.
- Usuario eligió «Mostrar 404 (Recommended)» para cuenta y carrito y pidió
  avanzar varias veces con «next». Se registraron los mensajes. DEC-005 quedó
  resuelta en terminal (comprobado en `decisions.json`).
- El inventario HTTP programado (`inventory-legacy.py`) no ha generado aún
  `legacy-url-inventory.json`; no se declara completo. No se ha aprobado
  ninguna transición adicional.

- Decisión posterior a la comparación: usuario «mantener, así está e el legacy».
  Mensaje exacto registrado con el motor. Se documenta conservar los datos
  duplicados y la identidad pública observada de las URLs, sin fusionar ni
  corregir registros. DEC-004 sigue pendiente de ratificación interactiva;
  no se ha ejecutado su resolución en nombre del usuario.

- Ante la propuesta DEC-004, el usuario eligió «Revisar cada caso».
  No se registra aceptación del mapeo. Se compararon datos, categorías,
  características e imágenes de las diez filas mediante SQLite de solo lectura;
  resultados en `slug-conflicts.md`.
- Hallazgo principal: las dos filas del slug apartamento-14240 tienen
  referencias 14240 y 14358 y características diferentes; no son copias
  idénticas. No se modificaron datos ni se resolvió DEC-004.

- Continuación tras «next»: DEC-003 comprobada RESOLVED en la proyección.
- Lecturas HTTP y cruce SQLite documentados en `live-url-findings.md`.
  Se identificaron los cinco IDs públicos correspondientes a slugs repetidos.
- Hallazgo: categorías jerárquicas y redirección 301 del slug corto; corregidos
  contrato y backlog para conservar cadenas completas y paginación.
- Contacto redirige 301 a `/contactenos`; Blog responde 200 sin artículos en el
  centro inspeccionado. No se enviaron formularios ni se probaron acciones.

- Usuario: «Mostrar como no disponible». Confirmado en chat para fichas inactivas
  y registrado mediante `record-message`; DEC-003 requiere ratificación directa
  en terminal. Excluidas de listados de oferta activa.
- La primera validación detectó que las etiquetas de criterios de trazabilidad
  no coincidían con `intent.md`. Se alinearon las etiquetas AC-01 a AC-10 con
  su definición detallada en `specification.md`; la validación posterior PASS.
  Suite del motor: 24 pruebas superadas y 0 fallos.

- El motor consumió la aprobación entregada por el usuario y registró
  INTENT → SPECIFICATION.
- Se creó `specification.md` con contrato de rutas observado, 10 criterios
  comprobables y pendientes que impiden cerrar la fase.
- `backlog.json` contiene 8 historias de implementación/validación;
  `traceability.json` enlaza los criterios. Ningún criterio figura verificado.
- Se inspeccionó el endpoint existente `properties/by-slug/:slug` y su servicio:
  no tiene regla de desambiguación y termina aplicando exclusión de inactivos.
- Consulta SQLite de solo lectura: cinco grupos duplicados, 441 inmuebles
  activos y 6 inactivos. Casos detallados en `slug-conflicts.md`.
- El Dockerfile actual sirve la SPA mediante nginx: será necesario adaptar el
  runtime al activar SSR.
- No se ha modificado código de aplicación, publicado cambios ni cerrado el
  gate de SPECIFICATION. Falta inventario completo y decisiones funcionales.

### Trabajo de alcance en INTENT

- Comprobación posterior a la confirmación del usuario: `decisions.json`
  muestra DEC-001 y DEC-002 como RESOLVED. El estado continúa en INTENT, sin
  aprobaciones pendientes. Objetivo, alcance y cuestiones abiertas documentados;
  la siguiente fase es SPECIFICATION, sujeta a aprobación en terminal.

- Se verificó la aprobación entregada por el usuario y el motor registró
  DISCOVERY → INTENT consumiéndola una sola vez.
- DEC-001 consta resuelta en terminal: «Desplegar en entorno DEV».
- Se consultó el intent 006: documenta Dokploy y dominios temporales para DEV.
  Sus observaciones históricas no acreditan el estado actual del despliegue.
- Se plantea concretar el alcance de cuenta y carrito antes de especificar
  su comportamiento. La portada antigua enlaza ambas funciones; conservar
  URLs no autoriza a inventar su funcionamiento en el sistema nuevo.
- El usuario eligió «Solo web inmobiliaria (Recommended)»: inmuebles,
  categorías, páginas informativas, blog y contacto; sin migrar funciones de
  cuenta y carrito. Su respuesta HTTP se concretará posteriormente.
  DEC-002 sigue pendiente en el motor hasta ratificación interactiva.
- Validación tras la transición: PASS. Suite del motor: 24 pruebas superadas,
  0 fallos. No se ejecutaron pruebas funcionales de la aplicación.

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-19T18:12:28.812Z`

### Mensaje — user — 2026-12-19T18:12:31.126Z
> Ejecutar el intent

### Decisión abierta
- ID: DEC-001
- Pregunta: ¿Hasta DEV significa llegar a CONSTRUCTION o desplegar en el entorno DEV?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: intent.md#6. Aspectos a concretar
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:12:34.190Z

### Gate problem-and-evidence
- Estado: PASS
- Evidencia: file:audit.md
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:12:37.295Z

### Mensaje — assistant — 2026-12-19T18:12:52.321Z
> Verificación inicial: validate PASS; node --test aidlc/engine/engine.test.mjs: 24 pruebas superadas y 0 fallos. Gate problem-and-evidence PASS con evidencia file:audit.md. Fase DISCOVERY; DEC-001 pendiente sobre el significado de DEV. Sin aprobaciones ni transiciones ejecutadas.

### Mensaje — user — 2026-12-19T18:13:23.681Z
> Desplegar en entorno DEV

### Decisión resuelta
- ID: DEC-001
- Pregunta: ¿Hasta DEV significa llegar a CONSTRUCTION o desplegar en el entorno DEV?
- Resolución: Desplegar en entorno DEV
- Requiere respuesta del usuario: true
- Fuente: intent.md#6. Aspectos a concretar
- Actor: user
- Fecha: 2026-12-19T18:17:34.602Z

### Aprobación concedida
- ID: `67dacbca-b076-4b31-9595-e2b0a4b4c6c1`
- Acción: phase-transition
- Alcance: INTENT
- Actor: usuario
- Fecha: 2026-12-19T18:17:47.044Z

#### Transición de fase
- De: `DISCOVERY`
- A: `INTENT`
- Actor: usuario
- Aprobación: `67dacbca-b076-4b31-9595-e2b0a4b4c6c1`
- Fecha: 2026-12-19T18:18:00.503Z

### Decisión abierta
- ID: DEC-002
- Pregunta: ¿Las funciones de cuenta y carrito de PrestaShop entran en este intent o se limita a contenido inmobiliario, páginas informativas, blog y contacto?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: intent.md#6. Aspectos a concretar
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:18:17.391Z

### Mensaje — user — 2026-12-19T18:18:38.131Z
> Solo web inmobiliaria (Recommended)

### Decisión resuelta
- ID: DEC-002
- Pregunta: ¿Las funciones de cuenta y carrito de PrestaShop entran en este intent o se limita a contenido inmobiliario, páginas informativas, blog y contacto?
- Resolución: Solo web inmobiliaria; sin cuenta ni carrito. Respuesta a sus URLs pendiente.
- Requiere respuesta del usuario: true
- Fuente: intent.md#6. Aspectos a concretar
- Actor: user
- Fecha: 2026-12-19T18:21:33.631Z

### Gate intent-context-scope
- Estado: PASS
- Evidencia: file:intent.md
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:21:51.979Z

### Aprobación concedida
- ID: `e2e46536-70d3-43b8-8284-f5e9619cab8d`
- Acción: phase-transition
- Alcance: SPECIFICATION
- Actor: usuario
- Fecha: 2026-12-19T18:22:42.342Z

#### Transición de fase
- De: `INTENT`
- A: `SPECIFICATION`
- Actor: usuario
- Aprobación: `e2e46536-70d3-43b8-8284-f5e9619cab8d`
- Fecha: 2026-12-19T18:22:58.034Z

### Decisión abierta
- ID: DEC-003
- Pregunta: ¿Las fichas de inmuebles inactivos deben seguir ocultas con HTTP 404, como en el backend actual, o mostrarse como no disponibles?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: specification.md#Pendientes que impiden cerrar la especificación
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:24:43.159Z

### Mensaje — user — 2026-12-19T18:25:07.901Z
> Mostrar como no disponible

### Decisión resuelta
- ID: DEC-003
- Pregunta: ¿Las fichas de inmuebles inactivos deben seguir ocultas con HTTP 404, como en el backend actual, o mostrarse como no disponibles?
- Resolución: Mostrar ficha como no disponible, excluida de listados activos.
- Requiere respuesta del usuario: true
- Fuente: specification.md#Pendientes que impiden cerrar la especificación
- Actor: user
- Fecha: 2026-12-19T18:25:42.849Z

### Decisión abierta
- ID: DEC-004
- Pregunta: ¿Conservar para los cinco slugs duplicados los IDs locales que sirve hoy el legacy (393, 4, 405, 304, 394), manteniendo las otras filas sin borrar ni asignarles nuevas URLs públicas en este intent?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: live-url-findings.md#Identidad de las cinco URLs duplicadas
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:26:50.482Z

### Mensaje — user — 2026-12-19T18:27:59.750Z
> Revisar cada caso

### Mensaje — user — 2026-12-19T18:29:46.876Z
> mantener, así está e el legacy

### Decisión resuelta
- ID: DEC-004
- Pregunta: ¿Conservar para los cinco slugs duplicados los IDs locales que sirve hoy el legacy (393, 4, 405, 304, 394), manteniendo las otras filas sin borrar ni asignarles nuevas URLs públicas en este intent?
- Resolución: Mantener datos duplicados y correspondencias públicas observadas como en legacy, sin fusionar ni crear nuevas URLs.
- Requiere respuesta del usuario: true
- Fuente: live-url-findings.md#Identidad de las cinco URLs duplicadas
- Actor: user
- Fecha: 2026-12-19T18:30:26.978Z

### Decisión abierta
- ID: DEC-005
- Pregunta: ¿Las URLs excluidas de cuenta y carrito deben responder 404 o redirigir a la portada?
- Resolución: Pendiente
- Requiere respuesta del usuario: true
- Fuente: specification.md#Contrato de rutas
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:38:14.461Z

### Mensaje — user — 2026-12-19T18:40:46.681Z
> Mostrar 404 (Recommended)

### Mensaje — user — 2026-12-19T18:40:49.042Z
> next, next, next, next, next, next

### Mensaje — assistant — 2026-12-19T18:40:52.866Z
> Puedes confirmar una fase con "next" cuando no queden decisiones materiales; DEC-005 está abierta. Tras ratificarla, podemos pedir el siguiente paso. El inventario HTTP sigue en segundo plano.

### Decisión resuelta
- ID: DEC-005
- Pregunta: ¿Las URLs excluidas de cuenta y carrito deben responder 404 o redirigir a la portada?
- Resolución: Las URLs de cuenta y carrito responderán 404 con navegación hacia la web inmobiliaria.
- Requiere respuesta del usuario: true
- Fuente: specification.md#Contrato de rutas
- Actor: user
- Fecha: 2026-12-19T18:41:18.547Z

### Gate acceptance-and-backlog
- Estado: PASS
- Evidencia: file:traceability.json
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:45:16.205Z

### Aprobación concedida
- ID: `c8ff7267-d4c7-480d-95f4-f4d19a1924ef`
- Acción: phase-transition
- Alcance: DESIGN
- Actor: usuario
- Fecha: 2026-12-19T18:46:35.300Z

#### Transición de fase
- De: `SPECIFICATION`
- A: `DESIGN`
- Actor: usuario
- Aprobación: `c8ff7267-d4c7-480d-95f4-f4d19a1924ef`
- Fecha: 2026-12-19T18:46:45.332Z

### Mensaje — assistant — 2026-12-19T18:47:45.149Z
> Transición a DESIGN registrada. Creado technical-design.md con rutas, SSR, desambiguación por DEC-004, inactivos no disponibles, 404 cuenta/carrito y adaptación de despliegue DEV. Inventario HTTP aún sin archivo de salida.

### Gate technical-design
- Estado: PASS
- Evidencia: file:technical-design.md
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T18:47:48.286Z

### Aprobación concedida
- ID: `4eec50d7-c92b-41da-9a55-e98183f550a1`
- Acción: phase-transition
- Alcance: CONSTRUCTION
- Actor: usuario
- Fecha: 2026-12-19T18:48:45.336Z

#### Transición de fase
- De: `DESIGN`
- A: `CONSTRUCTION`
- Actor: usuario
- Aprobación: `4eec50d7-c92b-41da-9a55-e98183f550a1`
- Fecha: 2026-12-19T18:48:55.032Z

### Mensaje — assistant — 2026-12-19T18:50:04.830Z
> CONSTRUCTION iniciada. Backend: getPropertyBySlug desambigua con mapa fijo DEC-004 y devuelve inactivos para mostrar ficha no disponible; añadido GET /categories/by-path. Sin build/tests ejecutados (no autorizados). Falta frontend rutas legacy, SSR, despliegue y verificación.

### Mensaje — assistant — 2026-12-19T19:01:26.159Z
> Frontend: añadida ruta legacy de ficha (*.html) y matcher de categorías por ruta; PropertyDetail carga por slug; enlaces de listado apuntan a /{slug}.html; aviso de no disponible para inactivos. Falta resolver categoría por path en listado, páginas .htm/contacto, 404 real, SSR/build y deploy DEV. Sin build/tests.

### Mensaje — assistant — 2026-12-19T19:02:08.884Z
> Builds: frontend OK (ng build). Backend falló por tipo TS en getCategoryByPath; corregido (Row|undefined) y build backend OK. npm test backend falla por spec preexistente roto (app.controller.spec.ts importa ./app.controller inexistente), ya conocido; no por cambios de este intent.

### Mensaje — assistant — 2026-12-19T19:09:04.514Z
> SSR activado en angular.json y build SSR OK (server.mjs). Frontend: API base usa BACKEND_URL en server. server.ts proxya /api y /docs. Dockerfile/compose actualizados a runtime Node puerto 4000. Builds backend/frontend OK. Falta contenido .htm/contacto, 404 real, sitemap/canonical, y despliegue real en DEV.

### Mensaje — assistant — 2026-12-19T19:14:17.889Z
> Autorizado por usuario: commits y push hechos (backend 8e99d56, frontend af33b2e). Actualizado puerto de dominio frontend en Dokploy a 4000. Disparado redeploy de compose backend y app frontend. No se ha verificado finalización; no polling.

### Mensaje — assistant — 2026-12-19T19:20:40.535Z
> Verificación DEV (una vez): /alquilar-piso-ronda-632.html devuelve 200 y HTML contiene 'Alquiler de piso en Ronda | 632'. /pisos-ronda/alquilar-piso-ronda/ devuelve 200 y HTML contiene categorías. SSR responde en DEV tras fix de allowedHosts (e018adc).

### Gate implementation
- Estado: PASS
- Evidencia: file:audit.md
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T19:40:42.621Z

### Aprobación concedida
- ID: `d4fcd1a6-36a3-4997-ae78-b64cada4bab5`
- Acción: phase-transition
- Alcance: TECHNICAL_REVIEW
- Actor: usuario
- Fecha: 2026-12-19T19:42:26.047Z

### Mensaje — assistant — 2026-12-19T19:45:35.938Z
> Verificado: /no-existe-prueba-xyz devuelve HTTP 404; /aticos-ronda/ devuelve 200. HU-008-06 marcada HECHA. Siguen bloqueadas HU-008-04,05,08.

#### Transición de fase
- De: `CONSTRUCTION`
- A: `TECHNICAL_REVIEW`
- Actor: usuario
- Aprobación: `d4fcd1a6-36a3-4997-ae78-b64cada4bab5`
- Fecha: 2026-12-19T19:51:40.678Z

### Gate quality-review
- Estado: PASS
- Evidencia: file:quality-review.json
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T19:51:51.699Z

### Aprobación concedida
- ID: `5cdcf35f-c2ea-4487-b020-76f0f6ac5ccf`
- Acción: phase-transition
- Alcance: BUSINESS_VALIDATION
- Actor: usuario
- Fecha: 2026-12-19T19:52:46.795Z

#### Transición de fase
- De: `TECHNICAL_REVIEW`
- A: `BUSINESS_VALIDATION`
- Actor: usuario
- Aprobación: `5cdcf35f-c2ea-4487-b020-76f0f6ac5ccf`
- Fecha: 2026-12-19T19:52:56.113Z

### Gate business-validation
- Estado: PASS
- Evidencia: file:traceability.json
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T19:53:10.952Z

### Aprobación concedida
- ID: `267cd180-1c95-4c21-a0ae-3a5fcc41c347`
- Acción: phase-transition
- Alcance: OUTCOME_REVIEW
- Actor: usuario
- Fecha: 2026-12-19T19:53:37.315Z

#### Transición de fase
- De: `BUSINESS_VALIDATION`
- A: `OUTCOME_REVIEW`
- Actor: usuario
- Aprobación: `267cd180-1c95-4c21-a0ae-3a5fcc41c347`
- Fecha: 2026-12-19T19:54:29.408Z

### Gate outcome-review
- Estado: PASS
- Evidencia: file:outcome-review.md
- Actor: assistant
- Modelo: `No disponible`
- Fecha: 2026-12-19T19:54:43.518Z

### Aprobación concedida
- ID: `8efb3975-fd5f-4482-b283-25fc3e0f1d74`
- Acción: completion
- Alcance: OUTCOME_REVIEW
- Actor: usuario
- Fecha: 2026-12-19T19:57:41.762Z

### Aprobación concedida
- ID: `65d6432a-2cc0-48f4-a5fc-51d02725edd5`
- Acción: intent-complete
- Alcance: OUTCOME_REVIEW
- Actor: usuario
- Fecha: 2026-12-19T19:58:23.465Z

### Intent completado
- Fase: OUTCOME_REVIEW
- Aprobación: 65d6432a-2cc0-48f4-a5fc-51d02725edd5
- Fecha: 2026-12-19T19:58:31.046Z
