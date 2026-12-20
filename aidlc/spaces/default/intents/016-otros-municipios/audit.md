# Auditoría

## Acuerdo confirmado por el usuario (2026-12-20)

Todo intent que vaya a tocar la base de datos debe tocar también
`ideal-casa-database/scripts/migrate.py`, el script que pasa la base legacy a la
nueva. Este intent contempla cambios de BD solo si son necesarios para
“Otros municipios”; cualquier cambio debe reflejarse en ese script. No se han
ejecutado cambios en la base ni se han avanzado fases por este acuerdo.

## Eventos del motor determinista

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-19T23:14:45.242Z`

### Mensaje — user — 2026-12-19T23:14:45.506Z
> /intent
> 
> Recuperar en la nueva aplicación la sección “Otros municipios” que existe en la web legacy de Ideal Casa.
> 
> ## Situación actual
> 
> En la web legacy aparece una opción llamada “Otros municipios” que enlaza a:
> 
> `/cerca-ronda/`
> 
> Esta ruta muestra categorías o enlaces correspondientes a distintos pueblos y municipios, no un listado directo de inmuebles.
> 
> En la aplicación actual, esta opción no se muestra porque las categorías cuyo nombre contiene “otros municipios” se excluyen expresamente.
> 
> ## Objetivo
> 
> Analizar la sección legacy de “Otros municipios” y reproducir su función en la nueva aplicación.
> 
> ## Análisis previo
> 
> - Analizar visual y funcionalmente la sección legacy `/cerca-ronda/`.
> - Identificar los pueblos, municipios, categorías, nombres, orden y enlaces.
> - Comprobar si existen subcategorías para cada pueblo.
> - Comparar esta estructura con la base de datos actual.
> - Verificar si la base de datos nueva ya puede representar esta jerarquía.
> - Modificar la base de datos actual solo si es necesario para soportar la sección.
> - Documentar cualquier cambio de esquema, relación o dato realizado.
> - Mantener los cambios reversibles y no duplicar información existente.
> 
> ## Requisitos funcionales
> 
> - Mostrar “Otros municipios” en la navegación correspondiente.
> - Crear o recuperar la sección equivalente a `/cerca-ronda/`.
> - Mostrar los pueblos y categorías observados en la sección legacy.
> - Mantener el orden y la jerarquía cuando puedan verificarse.
> - Permitir navegar desde cada pueblo hacia sus categorías.
> - No asumir que la sección es un listado directo de inmuebles.
> - No ocultar ni descartar esta categoría por su nombre.
> - Garantizar que la API, la base de datos y el frontend representan correctamente la sección.
> 
> ## Criterios de aceptación
> 
> - “Otros municipios” aparece visible donde corresponda.
> - `/cerca-ronda/` funciona mediante acceso directo y navegación.
> - La sección muestra pueblos o categorías, no un listado incorrecto de inmuebles.
> - La base de datos soporta la estructura necesaria.
> - Los nombres, enlaces y jerarquía coinciden con la evidencia legacy aprobada.
> - Las categorías enlazadas llevan a sus destinos correctos.
> - La navegación funciona en escritorio y móvil.
> - No se rompen las categorías ni rutas existentes.
> - Todo cambio de base de datos queda documentado.
> 
> ## Fuera de alcance
> 
> - Crear municipios, categorías o inmuebles sin correspondencia verificable.
> - Modificar URLs existentes sin documentarlo.
> - Cambiar DNS, correo o infraestructura.
> - Rediseñar completamente la navegación.

### Mensaje — user — 2026-12-20T10:08:53.020Z
> todos los intents que vayan a tocar la base de datos deben tocar el script que pasaba la bd legacy a la nueva
