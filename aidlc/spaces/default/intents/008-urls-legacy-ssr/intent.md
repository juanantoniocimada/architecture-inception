# Intent 008 — Conservar URLs legacy con Angular SSR

> **Áreas:** Frontend, Backend, Base de datos, SEO
> **Vídeo final obligatorio:** true

## 1. Intención

Conservar en el Angular nuevo las rutas públicas de Ideal Casa, cambiando
únicamente el dominio principal, y entregar su contenido mediante SSR.
El usuario confirmó esta intención y pidió ejecutar el prompt hasta llegar a DEV.

## 2. Contexto

### Confirmado por el usuario
- Mantener los duplicados tal como están en el legacy, sin fusionar ni corregir
  registros. Conservar la correspondencia pública observada de sus URLs
  (DEC-004 ratificada en terminal).
- Mantener Angular y usar SSR.
- Las fichas inactivas se muestran como no disponibles y quedan fuera de los
  listados de oferta activa (DEC-003 ratificada en terminal).
- Migrar solo la web inmobiliaria: inmuebles, categorías, páginas informativas,
  blog y contacto. Cuenta y carrito quedan fuera de la migración funcional.
- Igualdad con ideal-casa.es a nivel de URL exceptuando el dominio principal.
- Implementar, validar y desplegar en el entorno DEV siguiendo las aprobaciones
  del motor; el usuario lo confirmó mediante «Desplegar en entorno DEV».

### Observado
- La portada consultada por HTTP enlaza categorías como `/pisos-ronda/`,
  inmuebles como `/alquilar-piso-ronda-1391.html` y páginas como
  `/quienes-somos.htm` y `/servicios.htm`.
- La inspección posterior muestra subcategorías anidadas, como
  `/pisos-ronda/alquilar-piso-ronda/`, y una redirección 301 de contacto a
  `/contactenos`. Evidencia en `live-url-findings.md`.
- La BD local contiene 81 categorías y 447 inmuebles con `slug_original`;
  hay slugs de inmueble repetidos.
- `home_sections` no define slug ni URL.
- El frontend define `/properties/:id`; las demás rutas desconocidas redirigen
  a la raíz.
- Existen `@angular/ssr`, `app.config.server.ts` y `RenderMode.Server`, pero
  `angular.json` solo configura la entrada del navegador.

### Restricciones
- No cambiar slugs, relaciones ni datos originales sin decisión autorizada.
- La BD local y la portada no prueban un inventario completo de producción.
- Seguir el motor; cada transición requiere aprobación del usuario en terminal.

## 3. Resultado esperado

Las URLs inventariadas resuelven el contenido correspondiente en el nuevo
dominio y entregan HTML inicial renderizado en servidor. La fase actual es
SPECIFICATION; implementación y validación permanecen pendientes.

## 4. Alcance

### Dentro del alcance
- Inventario y correspondencia de rutas, extensiones, barras y parámetros
  necesarios para identificar contenido.
- Rutas de categorías, inmuebles y páginas informativas.
- Resolución acordada de ambigüedades por slugs duplicados.
- SSR, metadatos por página, canonical y sitemap con dominio configurable.
- Enlaces internos, redirecciones alternativas y códigos HTTP correctos.
- Despliegue del resultado en el entorno DEV y verificación de sus URLs y SSR.

### Fuera del alcance
- Funciones de cuenta y carrito de PrestaShop. La respuesta a sus URLs antiguas
  queda pendiente de concretar.
- Cambiar datos fuente o publicar cambios sin las decisiones correspondientes.
- Afirmar una conservación efectiva del posicionamiento sin medición.

## 5. Criterios de aceptación

Propuesta derivada del prompt autorizado; criterios AC-01 a AC-10 concretados en
[specification.md](specification.md), con pendientes explícitos antes de cerrar
la fase. Implementación en [backlog.json](backlog.json) y correspondencias en
[traceability.json](traceability.json).

Resumen:
- AC-01: Equivalencia de rutas del inventario acordado
- AC-02: Categorías y relaciones reales
- AC-03: Identidad de fichas y duplicados
- AC-04: Información, blog y contacto
- AC-05: HTML inicial y metadatos SSR
- AC-06: Acceso directo, recarga y navegación
- AC-07: Estados HTTP y redirecciones
- AC-08: Canonical, sitemap y enlaces
- AC-09: Despliegue SSR en DEV y rollback
- AC-10: Demostración visual y evidencia HTTP

## 6. Aspectos a concretar

- DEV significa despliegue en el entorno de desarrollo, confirmado en el chat.
  DEC-001 fue resuelta por el usuario en terminal.
- Inventario completo y tratamiento de URLs auxiliares de PrestaShop
  (cuenta, carrito, contacto y otras), sin asumir su migración funcional.
  DEC-002: resuelta por el usuario en terminal: solo web inmobiliaria.
  DEC-005: ratificada en terminal: cuenta y carrito responderán 404 con
  navegación hacia la web inmobiliaria.
- Correspondencia de slugs duplicados y de registros inactivos acordada en
  DEC-003 y DEC-004; pendiente de implementación.
- Disponibilidad de contenidos informativos y blog.
- Dominio destino, despliegue y protocolo; no cambiar el dominio de producción.
  El intent 006 documenta Dokploy y dominios temporales para DEV; verificar
  su estado y evidencias actuales antes de diseñar el despliegue SSR.

## 7. Responsables

- Usuario: decisiones de negocio y aprobaciones de transición.
- Asistente: inspección, documentación y ejecución de los pasos autorizados.

## 8. Riesgos

- Duplicados: una misma ruta puede corresponder a varios inmuebles locales.
- Inventario incompleto: la portada no demuestra todas las rutas existentes.
- SSR: tener dependencias no acredita renderizado de contenido en servidor.
- Alcance auxiliar: igualdad de URLs no decide cómo migrar funciones de tienda.

Evidencia inicial y limitaciones en [audit.md](audit.md).
