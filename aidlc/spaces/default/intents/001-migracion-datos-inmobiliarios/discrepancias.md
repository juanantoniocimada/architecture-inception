# Discrepancias de datos — instrucciones de resolución

**Intent:** 001 — Migración de datos inmobiliarios de PrestaShop  
**Fuente contrastada:** `chicoind_ideal.sql`, tablas `ps_category_product`, `ps_category_lang`, `ps_product_lang`, `ps_feature_product`, `ps_feature_lang` y `ps_feature_value_lang`.  
**Regla de copia:** no modificar el origen. Conservar literalmente cada categoría, título, slug, descripción corta y característica estructurada. No sobrescribir una fuente con otra.

## Procedimiento para resolverlas

1. Mantener intactos los valores originales y sus relaciones de origen en la migración.
2. Para asignar un valor normalizado de operación, dormitorios o baños, decidir primero qué fuente gobierna ese campo. La fuente elegida debe quedar trazada; conservar también la otra fuente original.
3. No resolver automáticamente los casos marcados **AMBIGUO** o **TEXTO AUSENTE**. No asumir que “aseo” equivale a baño ni que una característica ausente vale cero.
4. La ref. 533 es una excepción ya decidida por el usuario: es un error humano de origen y debe mantenerse como tal, conservando 1 dormitorio en el texto y 2 en la característica.
5. Registrar la decisión de cada grupo en Audit antes de cargar la base nueva. Ningún paso de este informe corrige el dump ni el directorio de origen.

## Casos, ordenados por campo e ID de producto

| Orden | ID producto | Ref. | Campo | Valor en categoría/texto/slug | Valor estructurado | Clase | Instrucción |
|---:|---:|---:|---|---|---|---|---|
| 1 | 155 | 1466 | Operación | Título: Alquiler de apartamento en Ronda; slug: comprar-apartamento-ronda-1466 | Categoría: Alquilar apartamento en Ronda | Conflicto | Conservar título, slug y categoría literalmente. Como las fuentes discrepan sobre la operación, dejar operation en NULL; no corregir ninguna fuente. |
| 2 | 221 | 13439 | Operación | Título/slug: venta de piso en Ronda | Categoría: Alquilar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 3 | 456 | 13302 | Operación | Título/slug: venta de piso en Ronda | Categoría: Alquilar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 4 | 561 | 14205 | Operación | Título/slug: alquiler de piso en Ronda | Categoría: Comprar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 5 | 588 | 14235 | Operación | Título/slug: venta de piso en Ronda | Categoría: Alquilar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 6 | 649 | 14319 | Operación | Título/slug: venta de piso en Ronda | Categoría: Alquilar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 7 | 665 | 1915 | Operación | Título/slug: venta de piso en Ronda | Categoría: Alquilar piso en Ronda | Conflicto | Copiar ambos valores. No cambiar la categoría ni el título/slug. Para una operación normalizada, aplicar solo la regla que apruebe el usuario. |
| 8 | 69 | 533 | Dormitorios | Texto corto: 1 | 2 | Error de origen confirmado | Mantener ambos valores sin corregir. El usuario confirmó que es un error humano que debe preservarse. |
| 9 | 448 | 14056 | Dormitorios | Texto corto: 6 | 5 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 10 | 453 | 14056 | Dormitorios | Texto corto: 6 | 5 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. Es otro ID de producto aunque comparta referencia 14056; no deduplicar por referencia. |
| 11 | 557 | 14196 | Dormitorios | Texto corto: 4 | 3 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 12 | 316 | 13893 | Baños | Texto corto: 2 | 3 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 13 | 392 | 13940 | Baños | Texto corto: 2 | 3 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 14 | 442 | 14051 | Baños | Texto corto: 1 | 2 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 15 | 495 | 13604 | Baños | Texto corto: 1 baño y 1 aseo | 2 | Ambiguo | Conservar ambas representaciones. No contar el aseo como baño ni marcarlo como discrepancia resuelta sin una regla aprobada. |
| 16 | 524 | 14148 | Baños | Texto corto: 1 baño y 1 aseo | 2 | Ambiguo | Conservar ambas representaciones. No contar el aseo como baño ni marcarlo como discrepancia resuelta sin una regla aprobada. |
| 17 | 654 | 14349 | Baños | Texto corto: 2 | 3 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 18 | 659 | 14370 | Baños | Texto corto: 2 | 1 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 19 | 662 | 1375 | Baños | Texto corto: 1 | 2 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 20 | 667 | 13969 | Baños | Texto corto: 2 | 1 | Conflicto | Conservar el texto y la característica en campos separados; no escoger ni sobrescribir un valor sin regla aprobada. |
| 21 | 649 | 14319 | Dormitorios | El texto corto no indica dormitorios | 3 | Texto ausente | Mantener el valor estructurado 3 y el texto literal. No convertir la ausencia de mención en cero ni completar el texto. |

## Resumen

- 6 conflictos entre categoría y título/slug sobre la operación; además, 1 conflicto entre título y slug (producto 155/ref. 1466).
- 4 diferencias numéricas de dormitorios, incluida la ref. 533 ya confirmada como error de origen.
- 7 diferencias numéricas claras de baños.
- 2 casos potencialmente compatibles de “1 baño y 1 aseo” frente a valor estructurado 2.
- 1 valor estructurado de dormitorios sin mención equivalente en el texto corto.

El número de filas no equivale al número de anuncios únicos: la ref. 14319 aparece en dos campos distintos, y la ref. 14056 corresponde a dos IDs de producto distintos.
