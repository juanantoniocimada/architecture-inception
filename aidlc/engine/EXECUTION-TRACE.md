# Seguimiento técnico del motor

El detalle del intent muestra una frase: **motor → operación → destino**.
Los enlaces abren `mapa-interactivo.html#focus=…&node=…` y señalan nodos y
caminos existentes del mapa global. No hay un grafo independiente por intent.

`execution-trace.mjs` observa las lecturas, escrituras, append y reemplazos
atómicos dentro del intent; el comando `decision resolve` registra también
la consulta de la decisión y la espera de confirmación. Solo se observa el
proceso CLI instrumentado, no acciones externas del agente o de otros programas.

Las observaciones se guardan por ejecución en
`spaces/<espacio>/telemetry/<carpeta-intent>/<run>.json`.
Son telemetría auxiliar, no eventos del ciclo ni evidencia para aprobar gates.
No se modifica el estado del intent con estos registros. No contienen el
contenido de ficheros, argumentos del CLI, respuestas ni mensajes de error.
Las últimas 200 operaciones de cada ejecución quedan disponibles para recorrerlas
una frase cada vez; no se ralentiza el motor para simular una animación.

El watcher regenera los datos y la interfaz conserva su polling de 5 segundos:
las operaciones breves pueden terminar entre refrescos y quedan como pasos
registrados. El loader requiere ejecución activa, PID vivo y señal reciente.
La señal se actualiza cada 2 segundos y caduca a los 10 segundos; un proceso
interrumpido no deja un loader infinito. Los errores de telemetría no cambian
el resultado de los comandos.

El servidor DEV desactiva la recarga completa de Angular para conservar el
detalle abierto durante las actualizaciones. Los cambios de código requieren
recarga manual; las observaciones siguen entrando por polling.

Sin observaciones se muestra la decisión o comprobación pendiente como espera,
nunca como una operación en ejecución. Los cambios de fuentes regeneran el mapa
global; los latidos de telemetría solo regeneran la frase.

Comprobaciones: `node --test aidlc/engine/execution-trace.test.mjs`,
`node --test aidlc/engine/engine.test.mjs`, build del dashboard y prueba del
enlace al mapa global en navegador.

Verificación realizada el 2026-12-20:
- 26 pruebas correctas (24 del motor y 2 de telemetría).
- Build del dashboard correcto.
- `validate` del intent 001: PASS con avisos previos de revisión caducada y
  preguntas sin decisión; ejecución observada de 16 pasos.
- Navegador: sin detalle técnico ni canvas local, recorrido de pasos y enlace
  al mapa global con gate, motor y checklist resaltados.
- Cambio real `status` → `validate` reflejado por polling con el mismo
  `performance.timeOrigin`: el detalle permanece abierto sin recargar la página.
