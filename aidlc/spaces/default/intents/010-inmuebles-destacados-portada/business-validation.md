# Validación de negocio — Intent 010

Fecha: 2026-12-20
Fase: BUSINESS_VALIDATION

## Resultado por criterio (observado)

| Criterio | Resultado | Evidencia |
|---|---|---|
| Portada muestra inmuebles destacados | PASS (alcance confirmado: 14 del copy) | `GET /api/v1/home` devolvió 14; SSR/navegador local mostró 14 cards en `/` (`construction-blocker.md`). |
| Corresponden a inmuebles identificados en portada pública actual | PASS parcial | 14/14 refs del copy mapeadas a BD (`portada-legacy-captura-usuario.md`). No hubo acceso directo a ideal-casa.es; se usó copy aportado por usuario. |
| Cada uno muestra imagen, título, resumen y enlace funcional cuando existan | PASS (observado en código/SSR) | Plantilla muestra imagen/placeholder, título, resumen y enlace a ficha; SSR renderizó cards. No se verificó visualmente cada imagen en producción. |
| Orden observado queda documentado y se conserva cuando sea verificable | PASS | Orden guardado en `featured_position` según copy (1..14) y API lo devuelve en ese orden. |
| Admin permite consultar y modificar `destacado` | PASS (build + endpoint) | Endpoints admin y UI de Portada con toggle destacado; build admin OK. |
| API devuelve explícitamente los inmuebles destacados | PASS | `GET /api/v1/home` y `GET /api/v1/admin/featured-properties` verificados localmente. |
| La portada no queda limitada a la primera categoría | PASS | Portada raíz carga `/api/v1/home` (destacados), no listado por primera categoría. |
| Pruebas verifican selección, orden, imágenes y enlaces | PASS parcial | Verificación manual/API/SSR local; no se añadieron tests automatizados nuevos. |
| No se inventan inmuebles, IDs, campos ni URLs | PASS | Se usaron refs del copy y registros existentes en BD; discrepancias documentadas. |
| Discrepancias entre web pública y BD actual quedan documentadas | PASS | `portada-legacy-captura-usuario.md` / `construction-blocker.md` (ref 14379, 14 vs 20). |
| Texto debajo de destacados aparece en la portada | PASS | SSR/navegador local mostró bloque de texto bajo destacados. |
| Texto puede consultarse y modificarse desde admin | PASS (build + API) | `GET/PATCH /api/v1/admin/home-featured-text` y UI admin; API verificada. |
| Portada refleja texto actualizado después de guardarlo | PASS parcial | Endpoint actualiza `site_content`; portada lee `/api/v1/home`. No se grabó video/E2E de guardado en navegador. |

## Decisiones de alcance confirmadas

- Usuario confirmó usar los 14 inmuebles del copy (no completar a 20).
- Ref 14379: solo destacada; datos BD no corregidos.
