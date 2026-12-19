# Auditoría

## Eventos del motor determinista

### Intent inicializado
- Fase: `DISCOVERY`
- Modelo: `No disponible`
- Evento: `2026-12-19T23:17:09.521Z`

### Mensaje — user — 2026-12-19T23:17:09.784Z
> /intent
> 
> Sustituir el logotipo provisional de la nueva aplicación por el logotipo real utilizado en la web legacy de Ideal Casa.
> 
> ## Situación actual
> 
> La aplicación nueva utiliza actualmente un símbolo y texto construidos directamente en la interfaz, que no corresponden necesariamente al logotipo real de Ideal Casa.
> 
> ## Objetivo
> 
> Identificar el logotipo real utilizado por la web legacy y utilizarlo en la nueva aplicación, respetando su diseño, proporciones, colores y legibilidad.
> 
> ## Análisis previo
> 
> - Localizar el recurso real del logotipo en la web legacy.
> - Comprobar si existen versiones para escritorio, móvil u otros usos.
> - Verificar sus dimensiones, formato, colores y fondo.
> - Comparar el logotipo legacy con el que aparece actualmente en la nueva aplicación.
> - Confirmar en qué zonas debe utilizarse: cabecera, portada, listados, fichas de inmuebles, pie de página y admin, si corresponde.
> 
> ## Requisitos funcionales
> 
> - Utilizar el logotipo real del legacy.
> - Sustituir el símbolo provisional actual.
> - Mantener la identidad visual del logotipo en las páginas públicas.
> - Garantizar una correcta visualización en escritorio y móvil.
> - Mantener el logotipo accesible, con texto alternativo adecuado.
> - No deformar, recortar ni cambiar los colores del recurso original.
> - Optimizar el recurso para la web sin alterar su apariencia.
> 
> ## Criterios de aceptación
> 
> - El logotipo mostrado corresponde al utilizado en la web legacy.
> - Se visualiza correctamente en cabecera y en las zonas acordadas.
> - Conserva sus proporciones, colores y apariencia.
> - Funciona en escritorio y móvil.
> - El recurso carga correctamente mediante SSR.
> - Tiene un texto alternativo accesible.
> - No quedan restos del símbolo provisional donde deba aparecer el logotipo real.
> 
> ## Fuera de alcance
> 
> - Rediseñar el logotipo.
> - Crear una nueva identidad corporativa.
> - Cambiar colores corporativos sin aprobación.
> - Modificar el contenido de las páginas.
> - Cambiar DNS, correo o infraestructura.
