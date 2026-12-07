# Intent: Migración de Datos PrestaShop → Ideal Casa Inmobiliaria

**ID**: `migracion-datos-prestashop`  
**Estado Actual**: SPECIFICATION  
**Fecha Inicio**: 2024-12-07  
**Propietario**: @juanantoniocimada

---

## 🎯 Problema

Ideal Casa dispone de una base de datos heredada en PrestaShop (chicoind_ideal) con:
- 100+ productos activos (inmuebles)
- 500+ imágenes asociadas
- Categorías y atributos mezclados

Estos datos están mezclados con conceptos de comercio electrónico no relevantes para una inmobiliaria, lo que hace la BD ineficiente y confusa para operaciones inmobiliarias puras.

---

## 💼 Personas Afectadas

- **Propietario del negocio**: Gestión de catálogo inmobiliario
- **Administradores**: Mantener datos de propiedades
- **Frontend**: Mostrar inmuebles con fotos correctas
- **Sistema futuro**: Escalar inmobiliaria sin limitaciones de PrestaShop

---

## 🎯 Intención

Migrar **quirúrgicamente** solo los datos relevantes de PrestaShop a una nueva base de datos limpia, diseñada específicamente para una inmobiliaria, eliminando todo lo relacionado con comercio online que no sea necesario.

### Objetivos Específicos

1. ✅ Identificar qué información conservar (propiedades, fotos, categorías)
2. ✅ Diseñar estructura optimizada para inmobiliaria
3. ✅ Proponer campos inmobiliarios clave (dormitorios, baños, m², ubicación)
4. ✅ Crear scripts reproducibles sin duplicados
5. ✅ Validar integridad de datos y fotos
6. ✅ No modificar BD origen

---

## 📋 Alcance

### Incluido
- Propiedades activas de PrestaShop
- Categorías (tipos de inmuebles, ubicaciones)
- Imágenes y sus vinculaciones
- Atributos de propiedades
- Auditoría de migración
- Scripts reproducibles

### Excluido
- Sistema de pedidos (órdenes, carritos)
- Usuarios/clientes
- Módulos y configuración de PrestaShop
- Histórico de compras

---

## ✅ Fase Anterior: INTENT (Completada)

### Decisiones Confirmadas

1. **Ubicación**: Decodificada desde categorías de PrestaShop
   - 1ª categoría = tipo + ubicación
   - 2ª categoría = tipo de transacción (alquiler/venta)

2. **Características**: En atributos de producto
   - Dormitorios, baños, m², año, plantas

3. **Fotos**: Deducir estructura analizando BD

4. **Descripción**: Usar tal cual en PrestaShop

5. **IDs**: Preservar IDs antiguos (product_id 4 → properties.id 4)

6. **Status**: Todos publicados están disponibles

7. **Fotos sin propiedad**: Descartar

8. **Propiedades sin fotos**: Migrar de todas formas

9. **BD destino**: `idealcasa` (MariaDB local)

10. **Campos adicionales**: Sistema flexible para agregar desde admin

---

## 📊 Evidencia Disponible

✅ Dump SQL completo: `ideal-casa-database-source/chicoind_ideal.sql`  
✅ Análisis de estructura: 2000+ líneas de SQL revisadas  
✅ Propuesta de tablas: 8 tablas optimizadas en `schema_proposed.sql`  
✅ Decisiones documentadas: 10 decisiones confirmadas en `DECISIONES_CONFIRMADAS.md`

---

## ⏭️ Próxima Fase: SPECIFICATION

Convertir esta intención en especificación comprobable:
- Criterios de aceptación claros
- Comportamiento esperado
- Validaciones
- Formato de reporte

---

## 📌 Notas

- Proceso no destructivo: BD origen no será modificada
- Reproducibilidad: Scripts pueden ejecutarse en otros entornos
- Auditoría: Cada migración registrada con evidencia
