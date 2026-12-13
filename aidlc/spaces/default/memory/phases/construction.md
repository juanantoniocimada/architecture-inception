## Política de pruebas

- Al finalizar la implementación, pregunta al usuario si desea ejecutar los tests.
- No ejecutes tests, ni unitarios, ni de integración, ni end-to-end (E2E), sin autorización explícita del usuario.
- Si el usuario autoriza su ejecución, ejecuta los tests correspondientes al alcance de los cambios realizados.

## Evidencias obligatorias de cada intent

- Antes de implementar, acuerda con el usuario qué resultado se demostrará, con
  qué herramienta y mediante qué criterios, rutas, estados y datos no sensibles.
  Inclúyelos en `intent.md` y en `visual-evidence.json`.
- Todo intent debe producir al menos una captura o vídeo del resultado que sea
  visible en la pestaña Evidencias del dashboard, además de documentar en
  `audit.md` las pruebas, resultados y limitaciones. Usa una herramienta
  adecuada al alcance, por ejemplo una aplicación, visor de datos o consola.
- En una migración de base de datos, demuestra mediante Datasette las tablas,
  campos y comprobaciones acordadas. Genera capturas y al menos un vídeo final
  de la demostración; no expongas datos sensibles. Documenta también mapeos,
  recuentos, incidencias y comprobaciones de integridad que realmente se hayan
  realizado. Las imágenes y el vídeo no sustituyen esas comprobaciones.
- Guarda las capturas y vídeos en
  `visual-evidence/` dentro de la carpeta del intent, enlázalos desde `audit.md` y
  regenera el dashboard. Los formatos admitidos son `.png`, `.jpg`, `.jpeg`,
  `.webp`, `.gif`, `.webm` y `.mp4`; los vídeos finales serán `.webm` o `.mp4`.
- Si no hay autorización, una herramienta no está disponible o no se puede
  obtener o verificar la evidencia requerida, registra `BLOCKED` y el motivo;
  no des el intent por validado ni inventes resultados.

## Verificación gráfica

- La revisión de cambios de interfaz aplica cuando el intent modifica una
  interfaz visual. Si no cambia ninguna, indica `Verificación visual: N/A` en
  `intent.md` y `audit.md`; la evidencia visual del resultado sigue siendo
  obligatoria, incluso para una migración de datos.
- Antes de implementar, define en los criterios de aceptación del `intent.md`
  qué pantalla o ruta se debe capturar y qué elementos o comportamientos
  visuales debe comprobar el juez. No inventes criterios durante la revisión.
- Al finalizar los cambios, pregunta junto con la autorización de pruebas si
  el usuario quiere ejecutar la verificación gráfica. No arranques la
  aplicación, automatices el navegador ni generes capturas sin autorización
  explícita.
- Si se autoriza, inicia la aplicación afectada con el comando de desarrollo
  documentado para ese proyecto y en el puerto configurado. No supongas que
  todas las aplicaciones usan el mismo puerto. Si el puerto está ocupado, no
  detengas el proceso ajeno: informa `BLOCKED` y pide resolver el conflicto.
- Espera hasta que la URL local responda correctamente antes de abrir el
  navegador. Si el servidor no arranca o no responde dentro de un tiempo
  razonable, informa `BLOCKED` con el comando, puerto y error observado.
- Cuando la demostración use navegador, abre esa URL en Chromium mediante la
  herramienta de automatización disponible en el proyecto (por ejemplo,
  Playwright), prepara datos de prueba conocidos y
  no sensibles, y fija la ruta y el tamaño de ventana definidos para el intent;
  si no se especifica tamaño, usa 1440 × 900. Espera a que la página termine
  de cargar antes de capturarla.
- Si falta Playwright o su Chromium, instálalos localmente como dependencias de
  desarrollo del proyecto, usando el gestor de paquetes ya configurado y
  actualizando el manifiesto y archivo de lock correspondientes. No hagas una
  instalación global. Si la instalación falla, informa `BLOCKED` con el
  comando y el error observado.
- Cuando se requiera captura, guarda la captura final como
  `visual-evidence/final.png` dentro de la carpeta del intent y adjúntala como
  evidencia al resultado de la verificación.
- Un juez visual independiente revisa la evidencia criterio por criterio y
  devuelve `PASS` o `FAIL` con observaciones concretas. La evidencia debe
  corresponder al estado final de la implementación. Si algún criterio falla,
  informa el fallo; no declares superada la verificación.
- La revisión de imagen solo valida lo visible en la captura. Los criterios
  sobre interacción, datos o comportamiento deben comprobarse con pruebas o
  aserciones adecuadas y siguen sujetos a la política de autorización de
  pruebas anterior.
- Si no se puede iniciar la herramienta, reproducir el resultado o generar la
  evidencia, informa `BLOCKED` con el motivo; no la sustituyas por otro estado.

## Métricas automáticas del runtime

- Si existe una integración del runtime, escribe un evento JSON por línea en
  `runtime-events.jsonl` dentro del intent, siguiendo
  `runtime-events.schema.json`. Si no existe, registra esa limitación.
- Debe registrar apertura y cierre del intent, entrada y salida de cada fase y
  cualquier cambio de modelo. Las duraciones de modelo, herramientas y lectura
  humana solo son exactas si proceden de una métrica del runtime.
- Cuando el runtime no pueda medir una parte directamente, debe emitirla como
  estimada (`estimated: true`) o dejarla sin valor. Nunca se debe presentar una
  estimación como tiempo exacto ni completar datos ausentes manualmente.

## Estructura de la verificación visual

- Los criterios visuales deben estar definidos antes de la implementación en
  `intent.md` y, si aplica, en `visual-evidence.json`.
- El manifiesto debe identificar cada criterio, aplicación, ruta, viewport,
  estado esperado y evidencias asociadas.
- Las evidencias se guardan en
  `visual-evidence/` dentro de la carpeta del intent y se clasifican por
  aplicación, ruta y estado. Las capturas y vídeos no sustituyen las pruebas
  funcionales o de datos.
- El vídeo final es obligatorio para cualquier cambio de interfaz o migración
  de base de datos. La ausencia de un vídeo requerido, una ruta inaccesible o
  un criterio no comprobado produce `BLOCKED` o `FAIL`.

## Backlog de construcción

- `backlog.json` se genera en `SPECIFICATION`, según el ciclo de
  [intent-motor-prompt.md](../intent-motor-prompt.md), y se valida contra
  `backlog.schema.json`. En `CONSTRUCTION` se implementa y actualiza el estado
  de ese backlog; no se pospone su creación a esta fase.
- El backlog pertenece exclusivamente a la implementación de `CONSTRUCTION`:
  describe cambios de código, migraciones, contratos, integración y validación
  técnica. No mezcles tareas de descubrimiento, diseño de producto o trabajo
  administrativo.
- Descompón el alcance en historias de usuario (`HU`) pequeñas, ordenadas por
  dependencias y con criterios de aceptación comprobables. Cada HU debe poder
  implementarse y validarse de forma independiente.
- Cada HU y épica debe tener un título en lenguaje natural, comprensible para
  la persona solicitante y para la IA, además de indicar las áreas afectadas
  (`Backend`, `Base de datos`, `Frontal`, `Integración` o `Pruebas`).
- Usa una `EPICA` únicamente cuando el alcance contenga varias HU relacionadas
  que compartan un resultado de negocio; las HU deben quedar anidadas dentro
  de la épica y conservar sus propios criterios y estados.
- No crees tareas genéricas como «hacer frontend» o «probar todo». Divide por
  comportamiento, contrato, persistencia, interfaz y validación cuando
  corresponda.
- Actualiza el estado de cada HU durante la construcción y enlaza el backlog
  desde `audit.md`. El dashboard debe mostrar el backlog del intent.

## Revisión técnica de código

- En `TECHNICAL_REVIEW`, todo intent que genere o modifique código debe
  registrar por función la complejidad ciclomática y cognitiva, líneas,
  parámetros, retornos, anidamiento y llamadas.
- El resultado debe publicarse en el dashboard y quedar referenciado desde el
  `audit.md`. No se puede cerrar la revisión técnica con el análisis omitido;
  si no se puede asociar el código, debe constar como `NO_DISPONIBLE`.
- `quality-review.json` debe derivarse del mismo análisis real que se publica
  en el dashboard. Si sus funciones, métricas o estado no coinciden, la
  revisión queda en `ATENCION` y la discrepancia debe registrarse en `audit.md`.
- Analiza los scripts SQL reales del alcance aparte de la complejidad de código:
  busca `SELECT *`, `UPDATE`/`DELETE` sin `WHERE` y tablas sin clave primaria.
  Registra archivo, línea y sugerencia; son hallazgos que requieren revisión de
  contexto, no fallos automáticos.
- Ejecuta `SQL-ABSURDA-001` como broma no bloqueante: si falta el comentario
  «¡viva la tabla!», sugiere añadirlo para animar la base de datos. Etiquétalo
  como absurdo y nunca cambies el SQL por esa sugerencia.
- Si no hay código asociado al intent, muestra `PENDIENTE`/`NO_DISPONIBLE`;
  nunca conviertas la ausencia de análisis en `KO`.

## Vídeo obligatorio de verificación

- Todo intent que modifique una interfaz o migre una base de datos debe generar
  al menos un vídeo final de la demostración, además de las capturas acordadas.
- El vídeo se guarda en
  `visual-evidence/` dentro de la carpeta del intent, con extensión `.webm` o
  `.mp4`, y se enlaza desde el `audit.md`.
- La ausencia del vídeo bloquea la verificación visual y debe mostrarse como
  `BLOCKED`, no como aprobada.
