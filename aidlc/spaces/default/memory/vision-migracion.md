# Visión de la migración de Ideal Casa

Este documento describe la visión general compartida de la migración. No es
un intent ni sustituye las decisiones, el alcance o los criterios de aceptación
de cada intent. Se actualizará a medida que se confirmen nuevas decisiones.

## Esquema visual

```mermaid
flowchart LR
    subgraph OLD["🔴 ESCENARIO ACTUAL"]
        direction TB
        CODE["Aplicación antigua<br/>PrestaShop · PHP"]
        DB["Base de datos antigua<br/>MySQL · volcado SQL"]
        CODE --- DB
    end

    subgraph MIGRATION["🟠 MIGRACIÓN POR INTENTS"]
        direction TB
        SELECT["Identificar funciones<br/>inmobiliarias"]
        CLEAN["Seleccionar y limpiar datos<br/>Tecnología: por definir"]
        SELECT --> CLEAN
        INT1["Intent 1<br/>Migrar la base de datos"]
        INT2["Intent 2<br/>Desarrollar el backend"]
        INT3["Intent 3<br/>Desarrollar el frontend"]
        CLEAN --> INT1 --> INT2 --> INT3
    end

    subgraph FUTURE["🟢 ESCENARIO FUTURO"]
        direction TB
        FRONT["Nueva interfaz<br/>Angular · TypeScript"]
        BACK["Nuevo backend<br/>NestJS · Node.js · TypeScript"]
        NEWDB["Nueva base de datos<br/>SQLite local · Datasette"]
        FRONT --> BACK --> NEWDB
    end

    CODE --> SELECT
    DB --> SELECT
    INT1 --> NEWDB
    INT2 --> BACK
    INT3 --> FRONT

    AI["🔵 SISTEMA DE INTENTS<br/>AI-DLC · Copilot<br/>Markdown · JSON<br/>Dashboard Angular"]
    AI -. "guía intent a intent" .-> MIGRATION

    classDef old fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef migration fill:#ffedd5,stroke:#ea580c,color:#7c2d12
    classDef future fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef system fill:#dbeafe,stroke:#2563eb,color:#1e3a8a

    class CODE,DB old
    class SELECT,CLEAN migration
    class FRONT,BACK,NEWDB future
    class AI system
```

El esquema representa la dirección deseada, no una integración ya terminada.
SQLite y Datasette son herramientas locales actuales; la tecnología de base de
datos para producción está pendiente de confirmar.

## División inicial en intents

```mermaid
%%{init: {"themeVariables": {"fontSize": "18px"}}}%%
flowchart LR
    I1["01 · DATOS<br/>Migrar la base antigua<br/>a una base limpia"]
    I2["02 · BACKEND<br/>Desarrollar la lógica<br/>según las necesidades"]
    I3["03 · FRONTEND<br/>Construir la interfaz<br/>según las necesidades"]

    I1 --> I2 --> I3

    classDef datos fill:#dbeafe,stroke:#2563eb,stroke-width:3px,color:#1e3a8a
    classDef backend fill:#f3e8ff,stroke:#9333ea,stroke-width:3px,color:#581c87
    classDef frontend fill:#dcfce7,stroke:#16a34a,stroke-width:3px,color:#14532d
    class I1 datos
    class I2 backend
    class I3 frontend
```

1. **Migrar la base de datos antigua a la nueva**: seleccionar y trasladar
   los datos necesarios a una base limpia.
2. **Desarrollar el nuevo backend**: cubrir las necesidades inmobiliarias que
   se vayan definiendo y consumir la nueva base de datos.
3. **Desarrollar el nuevo frontend**: construir la interfaz de acuerdo con las
   necesidades que se vayan definiendo.

Esta es la división inicial acordada; el alcance concreto y la posible
subdivisión de cada intent se decidirán antes de su ejecución. Estos intents
todavía no se han creado.

## Objetivo y criterios confirmados

- Dividir la migración en varios intents, no intentar resolverla como un único
  cambio.
- Construir una nueva aplicación inmobiliaria a partir de lo que sea útil del
  sistema anterior. No se busca una copia idéntica de PrestaShop ni conservar
  su funcionamiento ajeno a la inmobiliaria.
- Identificar tanto en el código como en la base de datos antiguos lo relacionado
  con Ideal Casa y sus pisos. Las funciones concretas que se conservarán se
  decidirán más adelante.
- Crear una base de datos limpia y migrar únicamente la información necesaria,
  por ejemplo nombres y rutas de fotos. La selección exacta se definirá en los
  intents correspondientes.
- No conservar los identificadores antiguos por defecto; utilizarlos cuando
  sean necesarios. La estrategia concreta de identificación y relaciones está
  por definir.
- Crear una interfaz moderna e intuitiva. El usuario indicará más adelante qué
  elementos y comportamientos del sistema antiguo deben conservarse.

## Sistemas y carpetas

Las carpetas están al mismo nivel que `architecture-inception/` en el workspace:

| Carpeta | Papel en la migración |
| --- | --- |
| `ideal-casa-source/` | Código antiguo de PrestaShop e Ideal Casa; fuente para identificar la funcionalidad inmobiliaria relevante. |
| `ideal-casa-database-source/` | Volcado SQL de la base de datos MySQL antigua; fuente para identificar los datos que convenga migrar. |
| `ideal-casa-database/` | Base SQLite local para el nuevo sistema, con Datasette para exploración. El destino de producción está pendiente de decisión. |
| `ideal-casa-backend/` | Nuevo backend NestJS, destinado a consumir la nueva base y reproducir las funciones inmobiliarias que se acuerden. |
| `ideal-casa-frontend/` | Nueva interfaz Angular, prevista como una experiencia moderna e intuitiva. |
| `architecture-inception/` | Sistema AI-DLC, memoria compartida, documentación de intents y dashboard de consulta. |

La existencia de estas carpetas no significa que la migración, la carga de
datos ni la integración entre componentes estén completadas.

## Forma de trabajo: AI-DLC y Copilot

El sistema de intents es el método central para guiar la migración. Copilot
debe recurrir a esta memoria y al ciclo AI-DLC, trabajar intent a intent y no
saltar fases ni dar por confirmadas decisiones que no lo estén.

1. Iniciar un intent nuevo con `/intent`, en la fase de descubrimiento.
2. Identificar y confirmar la necesidad, el alcance y los criterios verificables.
3. Diseñar y construir solo lo acordado para ese intent.
4. Revisar y validar el resultado; documentar evidencias, bloqueos y decisiones.
5. Continuar con otros intents según las prioridades que se acuerden.

El ciclo completo y sus reglas están en
[intent-lifecycle.md](./phases/intent-lifecycle.md) y
[construction.md](./phases/construction.md). Las transiciones requieren
confirmación explícita del usuario. Las pruebas y la verificación visual
requieren también su autorización, según las reglas de construcción.

Todo intent debe mostrar evidencias de su resultado en el dashboard. En una
migración de base de datos se usarán capturas y un vídeo de Datasette con las
comprobaciones acordadas, sin exponer datos sensibles; estas evidencias no
sustituyen las pruebas de integridad. Los comandos de los servicios nuevos
están en [entornos locales](./entornos-locales.md).

Cada intent conserva su propia documentación y auditoría en
`../intents/<id>-<slug>/`. El dashboard muestra los datos generados: no inicia
intents ni decide transiciones. El proceso está asistido por IA; no hay un motor
que aplique automáticamente las transiciones ni una integración automática de
eventos de runtime.

## Pendiente de concretar

- Funciones inmobiliarias, pantallas y comportamientos antiguos que se
  conservarán o cambiarán.
- Datos y rutas de fotos necesarios, tratamiento de identificadores y
  relaciones, y método de limpieza y carga.
- Diseño definitivo de datos, tecnología de producción e integración entre
  frontend, backend y base de datos.
- División, orden y dependencias de los intents.

Para cada intent, distinguir las decisiones confirmadas del comportamiento
observado y de las cuestiones pendientes. Consultar el código y los datos
antiguos cuando sea relevante; no inventar requisitos ni métricas.
