# Auditoría

## Eventos del motor determinista

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-19T23:03:24.851Z`

### Mensaje — user — 2026-12-19T23:03:25.105Z
> Los filtros de inmuebles deben aparecer únicamente en las páginas de listados y categorías. La portada y las fichas individuales no deben mostrar ese bloque de filtrado, manteniendo la funcionalidad en las páginas donde sí corresponde.

### Mensaje — user — 2026-12-19T23:06:29.184Z
> El indicador del filtro de precio no se actualiza dinámicamente: siempre muestra Rango: 0 € - 900 €. Debe reflejar los valores que el usuario seleccione.

### Mensaje — user — 2026-12-19T23:10:04.812Z
> /intent
> 
> En el filtro de precio aparece un texto informativo como:
> 
> `Rango: 0 € - 330.000 €`
> 
> Actualmente, ese rango permanece fijo aunque el usuario modifique el filtro.
> 
> El texto debe actualizarse dinámicamente para mostrar en todo momento los valores reales seleccionados por el usuario. El rango informativo y el filtro aplicado deben permanecer sincronizados.
