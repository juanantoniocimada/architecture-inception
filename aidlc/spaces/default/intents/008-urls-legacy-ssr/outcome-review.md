# Outcome Review — 008 URLs legacy con SSR

## Resultado
- Desplegado en DEV (Dokploy) con SSR Angular/Node.
- URLs legacy funcionales en DEV: fichas `*.html`, categorías jerárquicas, `.htm`, `/contactenos`, 404 HTTP real, sitemap básico.
- Duplicados de slug conservados; resolución pública fija para los 5 casos observados (DEC-004).
- Inactivos: ficha no disponible, excluidos de listados (DEC-003).
- Cuenta/carrito fuera de alcance: 404 (DEC-005).

## Evidencia
- `dev-http-verification.json` (200/404 y title/h1 en rutas clave).
- `audit.md`, `traceability.json`, `quality-review.json`.
- Commits desplegados: backend 8e99d56/bf51b66/2d1a036; frontend af33b2e/e018adc/5d537dd/3270aba/e4e64b4/4b66237.

## Métricas/impacto
- No medidas de SEO/posicionamiento. Solo verificación técnica HTTP/SSR en DEV.

## Limitaciones pendientes
- Contenido original de `quienes-somos`/`servicios` no extraído por timeout del sitio legacy.
- Canonical por página y sitemap jerárquico completo pendientes.
- Sin vídeo/capturas visuales formales.
- 404 HTTP para propiedad `.html` inexistente depende del render actual; rutas no reconocidas devuelven 404.
