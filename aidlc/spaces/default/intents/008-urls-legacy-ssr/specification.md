# Especificación — URLs legacy y SSR

Estado: borrador en SPECIFICATION. No acredita implementación ni verificación.

## Contrato de rutas

La equivalencia se mide por ruta y parámetros necesarios para identificar
contenido, sustituyendo el dominio. No basta con devolver 200: deben coincidir
la entidad o página esperada y sus enlaces.

| Familia observada | Ruta | Comportamiento requerido |
| --- | --- | --- |
| Portada | `/` | Portada inmobiliaria con HTML inicial |
| Categoría | `/{cadena-de-slugs}/` | Jerarquía publicada, por ejemplo `/pisos-ronda/alquilar-piso-ronda/`; categoría exacta y relaciones verificadas |
| Inmueble | `/{slug}.html` | Ficha del inmueble identificado sin ambigüedad |
| Información | `/quienes-somos.htm`, `/servicios.htm` | Contenido correspondiente con origen documentado |
| Blog | `/blog.htm` | Conservar ruta; contenido y detalle de artículos pendientes de inventario |
| Contacto | `/index.php?controller=contact` → `/contactenos` | Conservar 301 observado y formulario en destino; envío no verificado |
| Inicio alternativo | `/index.php` | Destino de portada; código/redirección a concretar |
| Cuenta y carrito | Rutas legacy observadas | Fuera de migración funcional; DEC-005 ratificada: 404 con navegación a la web inmobiliaria |
| Ruta nueva por ID | `/properties/:id` | Política de redirección al slug pendiente de diseño |

No se declara este inventario exhaustivo. La categoría `root` o `home` de la BD
no demuestra por sí sola una URL pública. Tampoco todos los registros locales
constituyen rutas públicas válidas.

## Criterios verificables

- AC-01: El inventario acordado relaciona URL fuente, URL destino, tipo, identidad
  esperada y procedencia. Cada ruta conserva extensión, barras y parámetros
  relevantes. Los casos sin correspondencia quedan explícitos.
- AC-02: Las categorías se resuelven por su slug exacto y los resultados respetan
  relaciones de BD y la política acordada de descendientes/publicación, sin
  inferir pertenencia únicamente desde palabras del slug.
- AC-03: Las fichas resuelven la identidad acordada. Los slugs ambiguos no se
  resuelven tomando arbitrariamente la primera fila ni modificando datos fuente.
- AC-04: Las páginas informativas, blog y contacto mantienen sus rutas y el
  contenido/comportamiento acordado; contenidos ausentes no se inventan.
- AC-05: GET directo sin ejecutar JavaScript devuelve HTML con contenido propio,
  título, descripción y canonical de la página. Los errores del backend no se
  presentan como páginas válidas vacías.
- AC-06: Acceso directo, recarga y navegación interna mantienen ruta y entidad.
  Los filtros y paginación conservan los parámetros necesarios del contrato.
- AC-07: Las rutas válidas responden 200; inexistentes, 404 real. Redirecciones,
  inactivos y rutas excluidas siguen las políticas que se acuerden, sin bucles.
- AC-08: Enlaces internos, canonical y sitemap usan el dominio configurado.
  Sitemap no incluye rutas ambiguas/no publicables ni apunta al legacy por error.
- AC-09: DEV sirve el runtime SSR y permite repetir las comprobaciones HTTP;
  build y despliegue tienen evidencia, configuración documentada y rollback.
- AC-10: Tras autorización, capturas y vídeo muestran portada, categoría y ficha
  en DEV con datos/fotos y navegación coherentes; se añaden comprobaciones HTTP
  de HTML inicial y estados. Una captura no demuestra SSR.

## Evidencia técnica actual

- El backend ya expone `GET properties/by-slug/:slug` en `src/api/api.controller.ts`.
  `getPropertyBySlug` en `src/api/api.service.ts` hace una búsqueda por slug sin
  regla de desambiguación; después aplica `getProperty`, que excluye inactivos.
- `buildWhere` excluye `active_source != 1` del listado público; su tramo de
  filtros inspeccionado trabaja por tipo, operación y localidad, no demuestra
  filtrado exacto por relaciones de categoría.
- El Dockerfile del frontend sirve estáticos con nginx. Activar SSR exige también
  adaptar el runtime de despliegue, no solo el build Angular.
- La consulta SQLite de solo lectura registró 441 activos y 6 inactivos.
- Hay cinco slugs repetidos, detallados en `slug-conflicts.md`.

## Pendientes que impiden cerrar la especificación

1. Verificar inventario público completo y contenido de páginas/blog/contacto.
2. DEC-004 resuelta: conservar las correspondencias públicas observadas y todos
   los registros originales; no se selecciona automáticamente el menor ID.
3. DEC-003 ratificada: mostrar inactivos como no disponibles, fuera de listados
   de oferta activa. Decidir respuesta de URLs excluidas.
4. Verificar política de categorías padre/descendientes con fuente legacy.
5. Acordar rutas concretas y criterios de la demostración visual.

## Backlog y trazabilidad

`backlog.json` describe únicamente implementación y validación. Historias
dependientes de decisiones pendientes figuran BLOQUEADA. `traceability.json`
relaciona AC con historias; todas las verificaciones siguen PENDING.

El gate de SPECIFICATION no se marcará PASS con estos puntos sin resolver.

## Decisión de publicación de inactivos

El usuario eligió «Mostrar como no disponible»: conservar ficha pública marcada
como no disponible, excluida de listados de oferta activa. Esto cambia la política
actual del backend y se aplicará después de resolver la identidad de duplicados.
Su ratificación en terminal está registrada (DEC-003).

## Correcciones tras lectura HTTP

Después de revisar los duplicados, el usuario decidió mantenerlos como en
legacy. Se conservan las filas y las correspondencias públicas observadas,
sin fusión ni corrección de datos. DEC-004 ratificada en terminal.

Las categorías tienen rutas jerárquicas; se conservan las cadenas completas,
las redirecciones observadas y la paginación `?p=`. Contacto tiene 301 hacia
`/contactenos`. Blog responde 200, pero el centro inspeccionado no contiene
artículos. No crear artículos ni funcionalidad editorial por inferencia.

La correspondencia pública de los cinco slugs repetidos ya tiene evidencia de
IDs fuente y locales y su aplicación está confirmada mediante DEC-004. Ver
`live-url-findings.md`. El inventario sigue siendo parcial.
