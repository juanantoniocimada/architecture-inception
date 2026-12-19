# Observaciones HTTP — 19 de diciembre de 2026

Lecturas GET del sitio público por HTTP. No se enviaron formularios.
Se extrajeron únicamente rutas, títulos, códigos, nombres de campos y IDs
públicos de catálogo; no se conservan tokens del HTML.

## Categorías jerárquicas

- `/pisos-ronda/` responde 200 y enlaza
  `/pisos-ronda/alquilar-piso-ronda/` y
  `/pisos-ronda/comprar-piso-ronda/`.
- `/pisos-ronda/alquilar-piso-ronda/` responde 200 y contiene fichas y enlaces
  de paginación `?p=2`, `?p=3`, `?p=4`.
- `/alquilar-piso-ronda/` responde 301 con Location
  `http://www.ideal-casa.es/pisos-ronda/alquilar-piso-ronda/`.
- `/cerca-ronda/` responde 200 y enlaza categorías anidadas, por ejemplo
  `/cerca-ronda/pisos-arriate/`.
- Una ficha de apartamento contiene en su breadcrumb
  `/apartamentos-ronda/alquilar-apartamento-ronda/`.

La especificación inicial de una sola capa `/{slug}/` era incompleta:
hay que conservar la cadena de categorías publicada y sus redirecciones.
Los links se observaron en el HTML; no se han probado todos los destinos.

## Páginas informativas y contacto

| Entrada | Resultado observado |
| --- | --- |
| `/quienes-somos.htm` | 200, título ¿Quienes somos? |
| `/servicios.htm` | 200, título Servicios |
| `/blog.htm` | 200, título Blog; en el centro inspeccionado solo breadcrumb, sin enlaces de artículos |
| `/index.php?controller=contact` | 301 a `http://www.ideal-casa.es/contactenos` |
| `/contactenos` | 200 al seguir la redirección; formulario POST a `/contactenos` |

El formulario de contacto declara asunto `id_contact`, email `from`, referencia
`id_order`, adjunto `fileUpload`, mensaje `message` y botón `submitMessage`.
No se verificó envío ni entrega de correo. La página Blog examinada no acredita
artículos existentes: no crear un sistema editorial por inferencia.

El formulario de búsqueda observado usa `/buscar`, con `controller`,
`orderby`, `orderway`, `search_query` y `submit_search`. El tratamiento de estas
URLs debe incluirse en el inventario; no se ha enviado ninguna búsqueda.

## Identidad de las cinco URLs duplicadas

Se leyó `var id_product` del HTML de cada ficha y se cruzó con
`migration_source_map` (`source_table = ps_product`, `target_table = properties`).
Las cuatro fichas de casa/chalet respondieron 200; la ficha de apartamento fue
leída con webfetch y contenía el ID fuente 589.

| Slug | ID fuente servido | ID local correspondiente | Otro ID local con el mismo slug |
| --- | --- | --- | --- |
| alquilar-apartamento-ronda-14240 | 589 | 393 | 443 |
| alquilar-casa-ronda-13761 | 11 | 4 | 426 |
| alquilar-casa-ronda-14268 | 605 | 405 | 407 |
| alquilar-chalet-ronda-14056 | 448 | 304 | 306 |
| alquilar-chalet-ronda-14242 | 590 | 394 | 396 |

El ID local 443 tiene referencia `14358`, distinta de la referencia `14240` del
ID 393 pese a compartir slug. No es seguro fusionarlos por coincidencia de URL.

Propuesta pendiente de confirmación: fijar estas correspondencias públicas
para conservar lo que hoy resuelve el sitio. Mantener todos los registros y
slugs originales; los otros cinco registros no tendrán una URL pública nueva
inventada en este intent. No decidir por orden de consulta ni borrar filas.

## Límite del inventario

Estas comprobaciones amplían el inventario, pero no constituyen un rastreo
exhaustivo de categorías, fichas, paginación y aliases. La ausencia de enlaces
en una página no demuestra que no existan rutas accesibles por otros medios.
