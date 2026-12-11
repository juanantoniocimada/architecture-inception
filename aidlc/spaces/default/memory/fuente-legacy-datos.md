# Fuente legacy de Ideal Casa: inventario y lectura de datos

## Alcance y cautelas

Este documento registra observaciones de la copia local del workspace
`/Users/juanantonioduranramirez/Documents/ideal-casa/`, revisada el 2026-12-07.
No afirma que sea una copia completa del servidor ni que el volcado sea una
copia vigente de producción. No contiene registros de clientes ni credenciales.

La carpeta `ideal-casa-source/` es un árbol antiguo de PrestaShop/PHP. En la
copia revisada existen `classes/`, `admin/`, `config/`, `img/`, `mails/`,
`translations/` y otras partes de PrestaShop, pero no se encontraron los
directorios `modules/`, `controllers/`, `override/` ni `themes/` en la raíz.
Por ello, esta copia no basta para reconstruir todo el comportamiento
personalizado del sitio. La configuración, los módulos registrados en la base,
las copias de seguridad y el servidor desplegado aún pueden aportar contexto.

`ideal-casa-database-source/chicoind_ideal.sql` es un volcado MariaDB 10.6.28,
generado el 2026-12-06 según su cabecera. Define 259 tablas con prefijo `ps_`;
no se observaron tablas con un prefijo de aplicación inmobiliaria propio. El
esquema pertenece a PrestaShop y cubre catálogo, categorías, características,
imágenes, clientes, direcciones, carritos, pedidos, pagos, configuración,
empleados, módulos y estadísticas, entre otras áreas. El volcado puede contener
datos personales y de negocio: limitar su acceso, no copiar filas a memoria,
prompts, evidencias ni dashboard y evitar mostrar valores durante la
exploración.

## Evidencia del uso inmobiliario del catálogo

Aunque el esquema es de comercio electrónico, los datos de catálogo del volcado
son usados para anuncios inmobiliarios:

- `ps_product` guarda campos genéricos de producto como identificador, estado
  `active`, precio, referencia y marcas temporales. Son candidatos a campos de
  anuncio, pero su significado inmobiliario no queda definido por el esquema.
- `ps_product_lang` enlaza el producto con idioma y tienda y guarda nombre,
  descripciones y metadatos. En las filas revisadas aparecen descripciones de
  viviendas y textos con tipo de inmueble, localidad, superficie y habitaciones.
  Esos detalles proceden de contenido textual y no de columnas tipadas de
  inmueble.
- `ps_category_product`, `ps_category` y sus tablas de idioma relacionan
  anuncios con categorías. No se debe asumir que la taxonomía legacy coincide
  con la taxonomía futura.
- `ps_feature_product`, `ps_feature`, `ps_feature_value` y sus tablas de idioma
  ofrecen una relación estructurada de características por producto. Antes de
  mapearlas, hay que identificar sus nombres, valores, unidades, consistencia y
  uso real sin dar por hecho un catálogo de campos inmobiliarios.
- `ps_image` enlaza imágenes con productos y registra orden y portada; el árbol
  `ideal-casa-source/img/p/` contiene 45.681 archivos `.jpg`, `.png` o `.webp`
  en la copia local. La cifra incluye variantes/derivados y no equivale a
  anuncios ni a fotografías únicas. La existencia de los archivos no acredita
  que todos los enlaces del volcado resuelvan correctamente.
- La tabla genérica `ps_customer` y los datos de pedidos, mensajes y direcciones
  son parte del volcado; su presencia no implica que deban migrarse al sistema
  inmobiliario nuevo.

Estos puntos identifican fuentes candidatas para investigación. No confirman
qué datos, estados, campos ni relaciones se conservarán.

## Nuevo sistema local observado

- `ideal-casa-database/schema.sql` crea únicamente `properties` con `id`,
  `title`, `description` y `created_at`; la copia examinada contiene cero filas.
- `ideal-casa-database/` documenta SQLite local y Datasette en
  `127.0.0.1:8001`. `start-ui.sh` aplica `schema.sql` antes de servir el archivo;
  por tanto, el arranque puede escribir cambios de esquema aunque el README
  describa Datasette como herramienta de consulta.
- No se observó una carga desde el volcado MySQL al SQLite local, ni un modelo
  nuevo suficientemente detallado para representar las propiedades de la
  fuente legacy.

## Hipótesis de correspondencia para investigar

| Fuente legacy | Posible uso en el dominio nuevo | Evidencia necesaria antes de decidir |
| --- | --- | --- |
| `ps_product` + `ps_product_lang` | Anuncio inmobiliario y sus textos | Confirmar semántica de precio, activo/publicado, referencia, idiomas, tienda y contenido HTML |
| `ps_category*` | Tipo, operación u organización del anuncio | Inspeccionar taxonomía completa y reglas de negocio |
| `ps_feature*` y `ps_attribute*` | Características tipadas del inmueble | Obtener nombres/valores y determinar unidades, duplicados y campos obligatorios |
| `ps_image` + `img/p/` | Fotografías del anuncio | Verificar enlaces, portada, orden, variantes, formatos, licencias y estrategia de almacenamiento |
| `ps_address` / catálogos geográficos | Ubicación | Confirmar si las ubicaciones se modelaban aquí o en textos/características; definir privacidad y granularidad |
| `ps_customer`, pedidos, mensajes y direcciones | Posibles datos operativos históricos | Confirmar necesidad, base legal, minimización y alcance; no migrarlos por defecto |

La tabla es un mapa de preguntas, no una especificación de transformación.

## Pendientes antes de especificar una migración

- Confirmar qué copia de la base es autoritativa y si coincide con el servidor
  actual. La fecha de cabecera solo indica cuándo se generó este archivo.
- Identificar reglas de publicación, alquiler/venta, estados, tipos, filtros,
  características, ubicación e idiomas en uso real.
- Definir alcance de datos personales, retención y exclusiones antes de extraer
  o publicar cualquier evidencia.
- Decidir la clave de identidad y trazabilidad entre sistemas, sin preservar o
  descartar IDs antiguos por supuesto.
- Acordar modelo destino, tecnología de producción, migración de fotos y
  criterios de integridad; el SQLite local no acredita la arquitectura final.
- Verificar en el servidor las extensiones y personalizaciones ausentes de esta
  copia local, incluidos módulos y configuración de despliegue.
