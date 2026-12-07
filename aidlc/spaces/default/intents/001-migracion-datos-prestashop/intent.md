# Intent 001 — Migración de datos PrestaShop a Ideal Casa

## 1. Intención

Migrar datos relevantes de la base de datos legacy de PrestaShop (chicoind_ideal) hacia una nueva base de datos limpia y optimizada para operaciones inmobiliarias.

El objetivo es **extraer quirúrgicamente** solo los datos que necesita una inmobiliaria (propiedades, características, fotos, ubicaciones), descartando conceptos de comercio online que no aplican, y crear una estructura de datos normalizada que permita construir un sistema nuevo, más ligero y especializado en gestión inmobiliaria.

## 2. Contexto

**Situación actual:**
- Base de datos PrestaShop (chicoind_ideal) contiene ~100 propiedades activas
- Aproximadamente 500+ imágenes asociadas
- Datos dispersos en tablas: ps_product, ps_image, ps_category, ps_product_attribute
- Sistema de categorización jerárquico (1ª cat = tipo/ubicación, 2ª cat = alquiler/venta)
- Características inmobiliarias en atributos de producto
- Referencias de fotos complejas y potencialmente inconsistentes

**Restricciones:**
- No se puede modificar la base de datos de origen
- Debe ser reproducible en otros entornos
- Debe detectar y reportar datos inconsistentes

## 3. Resultado esperado de esta fase

- Estructura de datos objetivo completamente diseñada
- Mapeo documentado de PrestaShop → Ideal Casa
- 10 decisiones confirmadas registradas
- Criterios de validación definidos

## 4. Alcance

**Dentro del alcance**

- Extraer datos de propiedades activas de ps_product
- Mapear ubicaciones desde jerarquía de categorías
- Extraer características desde ps_product_attribute
- Vinculación de imágenes desde ps_image con validación
- Preservar IDs antiguos para trazabilidad

**Fuera del alcance de esta fase**

- Implementación de scripts
- Pruebas con datos en producción

## 5. Criterios de aceptación

- ✅ Schema SQL de 8 tablas completamente diseñado
- ✅ Mapping de cada campo documentado
- ✅ 10 decisiones confirmadas registradas
- ✅ Reglas de validación definidas
