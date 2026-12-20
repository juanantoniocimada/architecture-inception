# Intent 009 — Migración final a producción: dominio, correo y SEO

> **Áreas:** Infraestructura, Dokploy, Hostinger, DNS, correo, frontend y SEO
> **Vídeo final obligatorio:** false

## 1. Intención

Ejecutar la migración final de Ideal Casa desde Cyberneticos al VPS de
Hostinger con Dokploy, publicando `ideal-casa.es` en producción, manteniendo el
correo actual, conservando el posicionamiento SEO y evitando una interrupción
significativa.

## 2. Contexto

### Confirmado por el usuario

- El dominio y sus DNS se gestionan actualmente en Cyberneticos.
- Durante la transición, Cyberneticos debe seguir activo.
- El buzón crítico es `info@ideal-casa.es`.
- No se deben cambiar, borrar ni sustituir MX, SPF, DKIM, DMARC, autodiscover
  ni nameservers durante el cambio web.
- No se deben corregir los dos SPF actuales sin verificar primero el proveedor
  real del buzón.
- Antes del cambio DNS debe confirmarse el acceso, envío y recepción del
  buzón crítico.
- La migración DNS solo puede ejecutarse con aprobación explícita del usuario.
- No se deben borrar servicios, volúmenes, bases de datos, backups ni ejecutar
  `docker compose down -v`.
- No se deben mostrar ni modificar secretos.
- A fecha 2026-12-20 los entornos están en DEV. No se van a duplicar los
  entornos de momento: para la migración solo hay que cambiar el nombre del
  proyecto en Dokploy.
- El nombre nuevo del proyecto en Dokploy no se ha indicado; queda pendiente de
  concretar antes de ejecutar el cambio.

### Observado

- Nameservers actuales:
  - `dns34.cyberneticos.com`
  - `dns35.cyberneticos.com`
- Registros web actuales:
  - `A @` → `164.138.210.41`
  - `A www` → `164.138.210.41`
- MX actual:
  - `10 7e5e674020fc4ea74cb63e087117fd.pamx1.hotmail.com.`
- SPF actual:
  - `v=spf1 a mx ip4:164.138.209.121 -all`
  - `v=spf1 include:hotmail.com ~all`
- DMARC actual:
  - `v=DMARC1; p=none; sp=none`
- Autodiscover actual:
  - `_autodiscover._tcp` → `10 10 443 autodiscover.s2.cyberneticos.net.`
- DKIM selectors existentes:
  - `hostedbycyberneticos._domainkey`
  - `x._domainkey`
- Destino:
  - VPS Hostinger `srv1155185.hstgr.cloud`
  - IPv4 `72.62.45.181`
  - Ubuntu 24.04 con Dokploy
- El entorno CERT/DEV está desplegado y verificado.
- El frontend es Angular SSR servido por Node/Express, detrás de Traefik.
  No utiliza `.htaccess`.
- HTTPS debe configurarse en Traefik/Dokploy.
- Las redirecciones SEO de rutas se implementan en
  `ideal-casa-frontend/src/server.ts`.
- Existe una 301 heredada:
  `/index.php?controller=contact` → `/contactenos`.
- El frontal CERT responde por el dominio temporal de Dokploy y el backend
  responde en `/api/v1/agency`.
- El admin responde `401` sin credenciales.

### Pendiente

- Confirmar el proveedor efectivo y las credenciales de `info@ideal-casa.es`.
- Obtener y conservar el inventario completo de URLs, sitemap, robots, enlaces,
  títulos y metadatos de la web antigua.
- Configurar `ideal-casa.es` y, si procede, `www.ideal-casa.es` en Dokploy.
- Emitir y verificar el certificado Let's Encrypt.
- Verificar la canonicalización elegida para el dominio y `www`.
- Confirmar si existen rutas antiguas que necesiten 301 aparte del cambio
  HTTP → HTTPS.
- Preparar y probar el rollback DNS a `164.138.210.41`.
- Obtener aprobación explícita antes de cambiar los registros `A`.
- Confirmar el nombre actual y el nuevo nombre del proyecto en Dokploy antes de
  cambiarlo; el usuario no ha indicado aún el nombre destino.

## 3. Resultado esperado

`ideal-casa.es` sirve la aplicación desde el VPS de Hostinger mediante
Dokploy/Traefik con HTTPS válido, las rutas públicas verificadas conservan su
destino o responden con 301 reales cuando corresponda, y
`info@ideal-casa.es` continúa funcionando sin cambios en sus registros de
correo.

## 4. Alcance

### Dentro del alcance

- Inventario y copia de la configuración DNS actual.
- Preparación del dominio real en Dokploy y de Traefik/Let's Encrypt.
- Verificación previa sin cambiar el DNS público.
- Inventario y validación de URLs, sitemap, robots, canonicales y metadatos.
- Implementación de 301 verificadas en el servidor Node/Express del frontend.
- Cambio controlado de los registros `A` de `@` y `www`, solo con aprobación.
- Verificación posterior de web, SEO, correo, DNS, certificados y rollback.

### Fuera del alcance

- Migrar o cambiar el proveedor del correo.
- Cambiar MX, SPF, DKIM, DMARC, autodiscover o nameservers.
- Corregir la configuración SPF sin una decisión específica y evidencia del
  proveedor real.
- Apagar o cancelar Cyberneticos antes de completar la verificación.
- Exponer el admin sin basic auth.

## 5. Criterios de aceptación

- **AC-01:** La zona DNS actual queda inventariada y respaldada sin secretos.
- **AC-02:** `ideal-casa.es` está configurado en Dokploy con HTTPS válido.
- **AC-03:** HTTP redirige a HTTPS en Traefik sin bucles.
- **AC-04:** El frontend Angular SSR funciona desde el dominio real.
- **AC-05:** Las URLs verificadas mantienen su ruta o devuelven 301 correctas.
- **AC-06:** Sitemap, robots, canonicales, metadatos y enlaces internos son
  coherentes con el dominio HTTPS final.
- **AC-07:** El correo `info@ideal-casa.es` conserva recepción y envío.
- **AC-08:** MX, SPF, DKIM, DMARC y autodiscover no se alteran durante el cambio.
- **AC-09:** El cambio DNS solo se ejecuta tras aprobación explícita.
- **AC-10:** Existe evidencia de verificación y rollback documentado.

## 6. Secuencia obligatoria

1. Inventario y copias.
2. Preparación de producción en Dokploy.
3. Preparación de redirecciones y SEO.
4. Pruebas previas al DNS.
5. Aprobación explícita del usuario.
6. Cambio únicamente de `A @` y `A www`.
7. Verificación durante la propagación y mantenimiento del rollback.

## 7. Responsables

- **Usuario:** decisiones de alcance, acceso al buzón y aprobaciones de cambios
  externos o irreversibles.
- **Asistente:** inspección, documentación, pruebas y ejecución de pasos
  autorizados.

## 8. Riesgos iniciales

- Pérdida temporal de tráfico durante la propagación DNS.
- Interrupción del correo si se modifica accidentalmente un registro de correo.
- Certificado o router HTTPS no preparado en Dokploy.
- Inventario incompleto de URLs antiguas y pérdida de señales SEO.
- Dos registros SPF existentes y configuración mixta de correo.
- Diferencias entre el entorno CERT/DEV y la configuración final de producción.

## 9. Restricciones operativas

- No cambiar DNS sin aprobación explícita.
- No tocar el correo durante la migración web.
- No inventar URLs, registros, métricas ni comprobaciones.
- Documentar cada hallazgo, acción, hora, resultado y rollback.
- Separar siempre confirmado, observado, pendiente y bloqueado.
