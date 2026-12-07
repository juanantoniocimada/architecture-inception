# Audit de Migración de datos PrestaShop a Ideal Casa

## Inicio

- **Fecha**: 2026-12-07T13:00:00Z
- **Fase actual**: DISCOVERY
- **Estado**: Decisiones confirmadas en DISCOVERY

## Decisiones Confirmadas en DISCOVERY

| # | Decisión | Respuesta | Impacto |
|---|---|---|---|
| 1 | Datos de ubicación | Asociados a categorías (1ª cat = tipo/ubicación, 2ª cat = alquiler/venta) | Mapear desde `ps_category` |
| 2 | Características inmobiliarias | En atributos de producto | Extraer de `ps_product_attribute` |
| 3 | Ubicación física de fotos | Deducir analizando estructura | Analizar `ps_image.image_shop_path` |
| 4 | Descripción de inmuebles | Usar tal cual en PrestaShop | Migrar `ps_product.description` como-está |
| 5 | Campos adicionales | A criterio del sistema + capacidad admin | Crear tabla `property_attributes` extensible |
| 6 | Estatus de propiedades | Todos publicados están disponibles | Usar `ps_product.active = 1` → `properties.status = 'available'` |
| 7 | Migración de IDs | **Preservar IDs antiguos** ⚠️ CRÍTICO | `ps_product.id_product` → `properties.id` (NO auto-increment) |
| 8 | Fotos sin inmueble (huérfanas) | Descartar | No migrar si `id_product` no existe |
| 9 | Inmuebles sin fotos | Migrar de todas formas | Crear propiedades con `property_images.id = NULL` |
| 10 | Entorno de migración | BD local MySQL/MariaDB, DB: `idealcasa` | Crear en host local, BD nueva |

**Fecha de confirmación**: 2026-12-07  
**Usuario**: @juanantoniocimada

---

## Transiciones de fase

(Se actualizarán automáticamente al avanzar de fase)

### Transición de fase DISCOVERY → INTENT

- De: `DISCOVERY`
- A: `INTENT`
- Timestamp: 2026-12-07T13:20:00Z
- Duración: 20 minutos
- Control de calidad: ✅ Decisiones confirmadas
- Evidencias:
  - 10 decisiones registradas en audit.md ✅
  - Análisis de BD PrestaShop completado ✅
  - Decisiones confirmadas por usuario ✅

**Listo para fase INTENT**: Validar QUÉ, PORQUÉ, alcance


### Validación de Fase INTENT

✅ **Problema confirmado**: Migrar datos PrestaShop a BD nueva limpia para inmobiliaria
✅ **Intención confirmada**: Extraer quirúrgicamente datos relevantes, descartar conceptos commerce
✅ **Restricciones confirmadas**: No modificar origen, reproducible
✅ **Decisiones pendientes**: Ninguna
✅ **Validadores**: El intent con evidencias + usuario

**Listo para fase SPECIFICATION**: Diseño de schema + criterios de validación

