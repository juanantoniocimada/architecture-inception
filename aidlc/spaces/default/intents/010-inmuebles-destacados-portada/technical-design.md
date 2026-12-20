# Diseño técnico — Intent 010

## Estado

Borrador técnico derivado del alcance confirmado en `intent.md`. No hay implementación ni evidencia de mapeo de datos en este documento.

## Confirmado (intent.md / audit.md)

- Fuente de verdad: portada pública actual de `ideal-casa.es` (20 inmuebles destacados + texto bajo destacados).
- No analizar BD legacy en profundidad salvo discrepancia imprescindible.
- Cualquier cambio de BD debe reflejarse también en `ideal-casa-database/scripts/migrate.py`.
- Mantener URLs actuales, SSR, y evitar selección fija en frontend.

## Diseño propuesto (pendiente de validación con evidencia)

### 1. Inventario y mapeo (previo a tocar datos)
- Capturar desde la portada pública: orden, título, enlace/slug, referencia visible y texto bajo destacados.
- Mapear cada entrada con un inmueble existente en la BD actual por referencia/slug/URL; las discrepancias se documentan, no se resuelven inventando IDs.

### 2. Base de datos
- Revisar esquema actual (`ideal-casa-database/schema.sql` y modelo backend) antes de añadir campos.
- Si falta, añadir campo booleano `destacado` (o el nombre real existente) en la entidad de inmueble.
- Si el orden visible es requisito verificable, añadir campo numérico de prioridad/posición (`destacado_orden` o equivalente) con valor nulo permitido salvo destacados.
- Guardar el texto de portada como contenido configurable (tabla/config existente de contenido o ajuste mínimo documentado), no hardcodeado.
- Todo cambio de esquema/datos se replica en `ideal-casa-database/scripts/migrate.py`.

### 3. Backend / API
- Exponer consulta de destacados: filtro explícito `destacado=true`, ordenado por prioridad/orden y luego criterio estable documentado.
- Exponer lectura/actualización del texto de portada (endpoint de contenido/configuración) con validación básica.
- Exponer en admin/API la edición del campo destacado (y orden si aplica).

### 4. Admin
- Añadir control visible para marcar/desmarcar destacado y, si aplica, editar prioridad.
- Añadir edición del texto de portada en la sección de contenido/configuración que ya use el admin; si no existe, crearla de forma mínima.

### 5. Frontend (portada SSR)
- La portada consulta API de destacados y renderiza exactamente los devueltos (máx. 20 según dato confirmado).
- Mostrar imagen, título, resumen y enlace cuando existan; no inventar campos faltantes.
- Renderizar texto de portada desde contenido configurable.
- Mantener SSR y rutas actuales.

## Riesgos / pendientes técnicos

- Confirmar campo/tabla reales en BD y admin actuales (puede existir ya total o parcialmente).
- Confirmar si el orden de la portada pública es estable y debe persistirse.
- Confirmar dónde vive el contenido editable de portada en el modelo actual.
- El mapeo de 20 inmuebles puede dejar casos sin correspondencia: bloqueo a documentar, no a forzar.

## Evidencia esperada para salir de diseño

- Inventario de los 20 destacados con mapeo a IDs internos o discrepancias.
- Decisión confirmada sobre campo de orden.
- Ubicación real en código/BD para destacado y texto de portada.
