# Entornos locales de Ideal Casa

Estos son los entornos nuevos disponibles en el workspace. Son servicios
independientes: que respondan no demuestra que estén integrados ni que la
migración esté terminada. Los comandos se ejecutan desde la carpeta indicada,
al mismo nivel que `architecture-inception/`.

| Entorno | Carpeta | Comando | Dirección |
| --- | --- | --- | --- |
| Frontend Angular | `ideal-casa-frontend/` | `npm start` | `http://localhost:4300/` |
| Backend NestJS | `ideal-casa-backend/` | `npm run start:dev` | `http://localhost:3000/` |
| Base SQLite y visor Datasette | `ideal-casa-database/` | `./start-ui.sh` | `http://127.0.0.1:8001/` |
| Dashboard de intents | `architecture-inception/aidlc/dashboard/` | `npm start` | `http://localhost:4301/` |

El visor Datasette requiere el entorno virtual indicado en el README de la
base de datos. `start-ui.sh` aplica `schema.sql` a `data/ideal-casa.sqlite`
antes de iniciar Datasette; no presupongas que el arranque es de solo lectura.
El dashboard regenera sus datos al arrancar.

Antes de iniciar un servicio, comprueba si el puerto ya está ocupado y si el
proceso existente es el servicio esperado. No detengas ni reinicies procesos
ajenos sin autorización. Comprueba que cada URL responda antes de utilizarla y
registra cualquier conflicto o fallo como bloqueo, sin simular el resultado.

Para un intent, levanta solo los servicios necesarios para su validación y
solicita las autorizaciones de pruebas y verificación visual exigidas por
el ciclo. No arranques el sistema antiguo como parte de esta guía.

Datasette puede servir para demostrar una migración de datos: muestra las
tablas y comprobaciones acordadas sin exponer datos sensibles. Las capturas o
vídeos de la demostración no sustituyen las pruebas de integridad ni la
validación funcional.
