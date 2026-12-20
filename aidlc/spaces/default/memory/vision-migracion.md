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

## Acuerdos operativos confirmados (2026-12-20)

Comunicados por el usuario en esta fecha:

- Los entornos actuales están en DEV. Para la migración no se duplicarán los
  entornos de momento: solo se cambiará el nombre del proyecto en Dokploy. Se
  gestiona en el intent 009; el nombre nuevo concreto no se ha indicado.
- Todo intent que vaya a tocar la base de datos debe tocar también
  `ideal-casa-database/scripts/migrate.py`, el script que pasa la base legacy a
  la nueva. La regla aplica a los intents pendientes que modifiquen la BD.
- El tratamiento SEO de la fuente legacy (URL del admin, metadatos, sitemaps,
  robots.txt y canonical) se analiza en el intent 011.

Estos son acuerdos del usuario, no resultados verificados. Cada intent conserva
su estado y su evidencia en su propio `intent.md` y `audit.md`.

## Sistemas y carpetas

Las carpetas están al mismo nivel que `architecture-inception/` en el workspace:

| Carpeta | Papel en la migración |
| --- | --- |
| `ideal-casa-source/` | Código antiguo de PrestaShop e Ideal Casa; fuente para identificar la funcionalidad inmobiliaria relevante. |
| `ideal-casa-database-source/` | Volcado SQL de la base de datos MariaDB antigua; fuente para identificar los datos que convenga migrar. |
| `ideal-casa-database/` | Base SQLite local para el nuevo sistema, con Datasette para exploración. El destino de producción está pendiente de decisión. |
| `ideal-casa-backend/` | Nuevo backend NestJS, destinado a consumir la nueva base y reproducir las funciones inmobiliarias que se acuerden. |
| `ideal-casa-frontend/` | Nueva interfaz Angular, prevista como una experiencia moderna e intuitiva. |
| `architecture-inception/` | Sistema AI-DLC, memoria compartida, documentación de intents y dashboard de consulta. |

La existencia de estas carpetas no significa que la migración, la carga de
datos ni la integración entre componentes estén completadas.

Para el detalle de las tablas candidatas, las relaciones de anuncios y fotos,
las limitaciones de la copia legacy y las cautelas de datos, consulta el
[inventario de la fuente legacy](./fuente-legacy-datos.md). Ese inventario es
observacional y no fija el mapeo destino.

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
[intent-motor-prompt.md](./intent-motor-prompt.md) y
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

## Inventario observado del ecosistema (2026-12-07)

Este inventario describe lo presente en el workspace local
`/Users/juanantonioduranramirez/Documents/ideal-casa/`. No confirma que los
componentes estén desplegados, conectados entre sí ni sincronizados con
Hostinger.

### Componentes observados

- `ideal-casa-source/`: copia local de código antiguo de PrestaShop en PHP con
  administración, clases, configuración, recursos e imágenes. En esta copia
  faltan los directorios raíz `modules/`, `controllers/`, `override/` y
  `themes/`; por eso no basta para reconstruir todo el comportamiento
  personalizado. No se ha determinado qué funciones deben migrarse.
- `ideal-casa-database-source/chicoind_ideal.sql`: volcado MariaDB/MySQL de la
  tienda antigua. El volcado declara 259 tablas `CREATE TABLE`, con nombres
  `ps_*` de PrestaShop. El catálogo contiene anuncios inmobiliarios dentro del
  modelo genérico de producto; las categorías, características y fotos se
  relacionan mediante tablas separadas. Puede contener datos personales o de
  negocio; no copiar registros sensibles a esta memoria ni al dashboard. El
  detalle y los límites están en `fuente-legacy-datos.md`.
- `ideal-casa-database/`: base local SQLite y Datasette. El esquema actual solo
  define `properties(id, title, description, created_at)`; la tabla está vacía
  en la copia examinada. Datasette se inicia localmente en
  `127.0.0.1:8001` y el README lo describe como interfaz de consultas de
  lectura. Esto no demuestra una migración del volcado antiguo.
- `ideal-casa-backend/`: proyecto NestJS. El código examinado sigue siendo el
  starter: `GET /` responde `Hello World!`; no se observó driver, módulo de
  persistencia ni conexión a la base de datos en `package.json` o `src/`.
- `ideal-casa-frontend/`: proyecto Angular. La aplicación visible contiene un
  encabezado «ideal casa» y un `router-outlet`; las rutas están vacías. No se
  observó integración con el backend en los archivos examinados.
- `architecture-inception/`: flujo AI-DLC, memoria del proyecto y dashboard
  de consulta de intents. La carpeta de intents del espacio default no contiene
  intents de negocio actualmente. El dashboard documentado presenta archivos;
  no ejecuta el ciclo ni modifica estados automáticamente.

### Estado de integración y despliegue

- No se encontraron archivos `Dockerfile` ni manifiestos Compose en este
  workspace al inventariar los componentes (excluyendo dependencias, entornos
  virtuales y metadatos Git). La configuración que pudiera existir en
  Hostinger no está representada aquí y queda por verificar.
- La visión futura sigue siendo una aplicación Angular → NestJS → base de
  datos, pero el código presente no acredita esa conexión ni una base de
  producción. El README de la base la define como herramienta local; la
  tecnología de producción continúa pendiente.
- El workspace también contiene `dist/`, caches, dependencias instaladas,
  entornos virtuales, repositorios Git anidados y una copia grande del sistema
  antiguo. Son artefactos/copias locales observados, no evidencia de despliegue
  ni de migración completada.

### Separación entre hechos y decisiones

Los puntos anteriores son observaciones de los archivos locales, no requisitos
confirmados ni decisiones nuevas. Siguen pendientes la selección de datos y
funciones inmobiliarias, el modelo de datos definitivo, las relaciones e
identificadores, el almacenamiento de fotos, la base de producción, la
arquitectura de despliegue y la configuración real de Hostinger. Antes de
planificar una migración o conectar servicios, verificar las copias fuente y
confirmar esos puntos en el intent correspondiente.
