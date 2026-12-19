# Intent 011 — Metadatos SEO de la aplicación

> **Áreas:** Base de datos, Backend, Admin, Frontend y SEO
> **Vídeo final obligatorio:** false

## 1. Intención

Recuperar y garantizar los metadatos SEO de Ideal Casa siguiendo una prioridad
estricta: revisar primero la base de datos nueva y consultar la base legacy de
PrestaShop únicamente cuando falten datos o relaciones.

## 2. Contexto

### Orden de análisis confirmado

1. Revisar la base de datos nueva.
2. Comprobar si contiene `meta_title`, `meta_description`,
   `meta_keywords`, títulos y descripciones.
3. Verificar la conexión de esos campos con la API, el admin y el SSR.
4. Consultar la base legacy solo para los faltantes.
5. Mapear únicamente los datos legacy que no existan correctamente en la base
   nueva.

### Alcance SEO

Los metadatos deben aplicarse, usando las URLs ya existentes, a:

- Categorías.
- Inmuebles.
- Portada.
- Páginas informativas.

La salida SSR debe poder generar:

- `<title>`.
- `meta description`.
- `meta keywords`, si se decide conservarlas.
- canonical.

## 3. Resultado esperado

Cada tipo de página utiliza los metadatos disponibles en la base nueva. Los
valores ausentes se recuperan de legacy solo cuando sea necesario y quedan
documentados junto con su origen.

## 4. Alcance

### Dentro del alcance

- Auditoría de campos SEO en la base nueva.
- Auditoría de API, admin y SSR.
- Consulta selectiva de la base legacy para datos faltantes.
- Mapeo legacy → modelo actual solo para faltantes.
- Persistencia y exposición de los metadatos necesarios.
- Renderizado SSR de title, description, keywords y canonical.
- Documentación de datos ya migrados, datos faltantes y datos recuperados.

### Fuera del alcance

- Analizar o modificar URLs.
- Cambiar DNS o correo.
- Duplicar datos ya correctos en la base nueva.
- Inventar metadatos.
- Ejecutar la migración final de producción.

## 5. Criterios de aceptación

- Se documenta qué campos SEO existen ya en la base nueva.
- Se verifica si están conectados a API, admin y SSR.
- La base legacy solo se consulta para faltantes demostrados.
- Cada valor recuperado desde legacy tiene evidencia de origen.
- No se duplican valores existentes correctamente.
- Categorías, inmuebles, portada y páginas informativas generan metadatos SSR.
- Se generan correctamente `<title>`, description y canonical.
- `meta_keywords` solo se conserva si la decisión y evidencia lo justifican.
- Las discrepancias quedan documentadas.
- Las URLs existentes no se analizan ni modifican.

## 6. Evidencias necesarias

- Inventario de campos SEO de la base nueva.
- Evidencia de su uso en API, admin y SSR.
- Relación de faltantes detectados.
- Consultas y correspondencias legacy usadas para cubrir faltantes.
- HTML SSR de páginas representativas.
- Informe de datos ya migrados frente a datos recuperados.

## 7. Restricciones

- No inventar metadatos ni relaciones.
- No consultar legacy innecesariamente.
- No modificar URLs.
- Separar hechos confirmados, observaciones, pendientes y bloqueos.
