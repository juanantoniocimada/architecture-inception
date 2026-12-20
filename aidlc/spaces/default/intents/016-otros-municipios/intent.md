# Intent 016 — Sección Otros municipios

> **Áreas:** Legacy, Base de datos, Backend, Frontend y navegación
> **Vídeo final obligatorio:** false

## 1. Intención

Recuperar en la nueva aplicación la sección “Otros municipios” que existe en
la web legacy de Ideal Casa.

## 2. Situación actual

En la web legacy aparece una opción llamada “Otros municipios” que enlaza a:

`/cerca-ronda/`

Esta ruta muestra categorías o enlaces correspondientes a distintos pueblos y
municipios, no un listado directo de inmuebles.

En la aplicación actual, esta opción no se muestra porque las categorías cuyo
nombre contiene “otros municipios” se excluyen expresamente.

## 3. Objetivo

Analizar la sección legacy de “Otros municipios” y reproducir su función en la
nueva aplicación.

## 4. Análisis previo

- Analizar visual y funcionalmente la sección legacy `/cerca-ronda/`.
- Identificar pueblos, municipios, categorías, nombres, orden y enlaces.
- Comprobar si existen subcategorías para cada pueblo.
- Comparar esta estructura con la base de datos actual.
- Verificar si la base nueva ya puede representar esta jerarquía.
- Modificar la base de datos actual solo si es necesario para soportar la
  sección.
- Documentar cualquier cambio de esquema, relación o dato realizado.
- Mantener los cambios reversibles y no duplicar información existente.

## 5. Requisitos funcionales

- Mostrar “Otros municipios” en la navegación correspondiente.
- Crear o recuperar la sección equivalente a `/cerca-ronda/`.
- Mostrar los pueblos y categorías observados en la sección legacy.
- Mantener el orden y la jerarquía cuando puedan verificarse.
- Permitir navegar desde cada pueblo hacia sus categorías.
- No asumir que la sección es un listado directo de inmuebles.
- No ocultar ni descartar esta categoría por su nombre.
- Garantizar que API, base de datos y frontend representan correctamente la
  sección.

## 6. Criterios de aceptación

- “Otros municipios” aparece visible donde corresponda.
- `/cerca-ronda/` funciona mediante acceso directo y navegación.
- La sección muestra pueblos o categorías, no un listado incorrecto de
  inmuebles.
- La base de datos soporta la estructura necesaria.
- Los nombres, enlaces y jerarquía coinciden con la evidencia legacy aprobada.
- Las categorías enlazadas llevan a sus destinos correctos.
- La navegación funciona en escritorio y móvil.
- No se rompen las categorías ni rutas existentes.
- Todo cambio de base de datos queda documentado.

## 7. Fuera de alcance

- Crear municipios, categorías o inmuebles sin correspondencia verificable.
- Modificar URLs existentes sin documentarlo.
- Cambiar DNS, correo o infraestructura.
- Rediseñar completamente la navegación.

## 8. Evidencias necesarias

- Capturas o inventario de la sección legacy.
- Relación de pueblos, municipios, categorías, orden y enlaces observados.
- Comparativa con la estructura de la base de datos actual.
- Evidencia de cualquier cambio de esquema o relación.
- Verificación de API y navegación en frontend.
- Verificación responsive y de acceso directo a `/cerca-ronda/`.

## 9. Restricciones

- No inventar pueblos, categorías, enlaces ni jerarquías.
- No duplicar datos que ya existan correctamente.
- Modificar la base de datos solo con necesidad demostrada.
- Todo cambio en la base de datos debe incorporarse también a
  `ideal-casa-database/scripts/migrate.py`, el script que pasa la base legacy a
  la nueva (acuerdo del usuario de 2026-12-20), de modo que la reconstrucción
  desde el volcado legacy reproduzca el cambio.
- Documentar los cambios y mantenerlos reversibles.
