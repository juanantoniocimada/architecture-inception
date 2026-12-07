# Prompt Motor `/intent` — Generador de Intents AI-DLC

## Sistema de fases y transiciones

El motor debe gestionar estas fases:

1. **DISCOVERY** (20 min) — Validar problema, personas, evidencia
2. **INTENT** (1-2 min) — Especificar qué, porqué, alcance, preguntas
3. **SPECIFICATION** (60 min) — Generar backlog de implementación
4. **DESIGN** → **CONSTRUCTION** → **TECHNICAL_REVIEW** → **BUSINESS_VALIDATION** → **OUTCOME_REVIEW**

---

## Instrucciones para `/intent`

Cuando el usuario escribe `/intent`, el motor debe:

### 1. Crear estructura de carpeta y archivos

```bash
spaces/default/intents/<ID>-<slug>/
  ├── intent.md
  ├── audit.md
  ├── backlog.json (fase SPECIFICATION)
  ├── runtime-events.jsonl
  ├── quality-review.json (fase TECHNICAL_REVIEW)
  └── visual-verification.json (si aplica)
```

### 2. Generar `intent.md` (SPECIFICATION)

**Estructura obligatoria:**

```markdown
# Intent <ID> — <Título>

## 1. Intención
Párrafo de 2-3 líneas explicando el objetivo final.

## 2. Contexto
- **Situación actual**: Dónde estamos hoy
- **Restricciones**: Qué no podemos hacer
- **Datos/evidencia**: Qué información tenemos

## 3. Resultado esperado
Qué debe quedar completado tras esta fase.

## 4. Alcance
### Dentro del alcance
- Punto 1
- Punto 2

### Fuera del alcance
- Punto 1

## 5. Criterios de aceptación
- ✅ Criterio 1
- ✅ Criterio 2

## 6. Aspectos a concretar
- Pregunta 1?
- Pregunta 2?

## 7. Responsables
- Rol: Nombre
```

### 3. Generar `backlog.json` en SPECIFICATION

**Solo incluir épicas + HUs de IMPLEMENTACIÓN**, NO análisis:

```json
{
  "version": 1,
  "phase": "SPECIFICATION",
  "items": [
    {
      "type": "EPICA",
      "id": "EP-MIG-01",
      "title": "Crear script de migración SQL",
      "description": "Implementar script SQL que migre datos de PrestaShop a Ideal Casa",
      "areas": ["Backend", "Base de datos"],
      "status": "PENDIENTE",
      "stories": [
        {
          "type": "HU",
          "id": "HU-MIG-01-01",
          "title": "Crear tablas de destino con schema normalizado",
          "description": "Crear 8 tablas de base de datos optimizadas para inmobiliaria",
          "areas": ["Backend"],
          "status": "PENDIENTE",
          "acceptanceCriteria": [
            "Script DDL crea todas las tablas",
            "Índices optimizados para búsquedas",
            "Constraints de integridad referencial"
          ],
          "dependsOn": []
        },
        {
          "type": "HU",
          "id": "HU-MIG-01-02",
          "title": "Migrar datos de propiedades desde ps_product",
          "description": "Transformar productos de PrestaShop a propiedades inmobiliarias",
          "areas": ["Backend"],
          "status": "PENDIENTE",
          "acceptanceCriteria": [
            "100 propiedades migradas correctamente",
            "Metadatos preservados (fecha creación, etc)",
            "Estados mapeados correctamente"
          ],
          "dependsOn": ["HU-MIG-01-01"]
        }
      ]
    },
    {
      "type": "EPICA",
      "id": "EP-MIG-02",
      "title": "Validar integridad de datos migrados",
      "description": "Crear reportes de validación y detección de errores",
      "areas": ["Backend", "QA"],
      "status": "PENDIENTE",
      "stories": [
        {
          "type": "HU",
          "id": "HU-MIG-02-01",
          "title": "Crear script de validación de fotos",
          "description": "Verificar que cada propiedad tiene sus fotos vinculadas",
          "areas": ["Backend"],
          "status": "PENDIENTE",
          "acceptanceCriteria": [
            "Detecta fotos faltantes",
            "Reporta inconsistencias",
            "Genera log de errores"
          ],
          "dependsOn": ["HU-MIG-01-02"]
        }
      ]
    }
  ]
}
```

### 4. Generar `audit.md`

```markdown
# Auditoría: <ID>-<slug>

## Decisiones confirmadas

| ID | Decisión | Fecha | Estado |
|----|----------|-------|--------|
| DEC-001 | Se migrarán solo propiedades activas | 2026-12-07 | ✓ CONFIRMADA |
| DEC-002 | IDs antiguos se preservarán para trazabilidad | 2026-12-07 | ✓ CONFIRMADA |

## Transiciones de fase

| Fase Anterior | Fase Nueva | Actor | Fecha | Duración |
|---------------|-----------|-------|-------|----------|
| DISCOVERY | INTENT | Usuario | 2026-12-07T13:00:00Z | 20 min |
| INTENT | SPECIFICATION | IA | 2026-12-07T13:20:00Z | Automático |
```

### 5. Generar `runtime-events.jsonl`

Newline-delimited JSON (un evento por línea):

```jsonl
{"event":"intent.opened","intentId":"001","timestamp":"2026-12-07T13:00:00Z","estimated":false,"phase":"DISCOVERY"}
{"event":"phase.exited","intentId":"001","phase":"DISCOVERY","timestamp":"2026-12-07T13:20:00Z","durationMs":1200000,"estimated":false}
{"event":"phase.entered","intentId":"001","phase":"SPECIFICATION","timestamp":"2026-12-07T13:20:00Z","estimated":false}
```

---

## Criterios para generar backlog en SPECIFICATION

✅ **INCLUIR**:
- Crear tablas/schemas
- Migrar datos
- Validar integridad
- Crear scripts
- Implementar features
- Escribir tests

❌ **NO INCLUIR**:
- Analizar requisitos
- Especificar campos
- Diseñar arquitectura
- Investigar base de datos
- Recopilar información

---

## Regenerar `intents.json` para dashboard

Cuando se crea/actualiza intent, motor debe:

1. Leer todos los intents de `spaces/default/intents/*/intent.md`
2. Parsear YAML/Markdown frontmatter
3. Generar `spaces/default/intents/intents.json`:

```json
{
  "generatedAt": "2026-12-07T13:35:00Z",
  "intents": [
    {
      "id": "001",
      "slug": "migracion-datos-prestashop",
      "title": "Migración de datos PrestaShop a Ideal Casa",
      "description": "Migrar datos relevantes...",
      "status": "SPECIFICATION",
      "areas": ["Backend", "Base de datos"],
      "documents": ["intent.md", "audit.md", "backlog.json"],
      "phases": [
        { "id": "DISCOVERY", "name": "Discovery", "description": "..." },
        { "id": "INTENT", "name": "Intent", "description": "..." },
        { "id": "SPECIFICATION", "name": "Specification", "description": "..." }
      ],
      "backlog": { "version": 1, "phase": "SPECIFICATION", "items": [...] },
      "timing": {
        "startedAt": "2026-12-07T13:00:00Z",
        "endedAt": null,
        "totalDurationMs": null,
        "phases": [
          { "phase": "DISCOVERY", "startedAt": "...", "endedAt": "...", "durationMs": 1200000 }
        ]
      }
    }
  ]
}
```

---

## Pasar fase por fase

Motor debe:

1. **Al crear intent**: Iniciar en DISCOVERY
2. **Usuario confirma problema**: Pasar a INTENT
3. **Usuario confirma alcance**: Pasar a SPECIFICATION
4. **Generar backlog completo**: Esperar confirmación antes de DESIGN
5. **Registrar transiciones** en `audit.md` y `runtime-events.jsonl`

**Formato de confirmación usuario**:
- `✅ Confirmar` — Pasar a siguiente fase
- `❓ Aclarar` — Pedir más detalles
- `❌ Rechazar` — Volver a fase anterior

---

## Integración con dashboard

Dashboard debe:

1. Leer `spaces/default/intents/intents.json`
2. Mostrar lista de intents con estado y progreso
3. Al abrir intent, leer:
   - `intent.md` → "Summary" tab
   - `backlog.json` → "Backlog" tab (si existe)
   - `audit.md` → "Audit" tab
   - `runtime-events.jsonl` → Timeline
4. Permitir navegar entre fases con botones
5. Mostrar criterios de aceptación

---

## Validaciones del motor

Antes de generar backlog, validar:

- [ ] intent.md tiene todas las 7 secciones
- [ ] Backlog tiene al menos 1 épica
- [ ] Cada HU tiene título, descripción, criterios
- [ ] No hay HUs de análisis/diseño
- [ ] Dependencias no tienen ciclos
- [ ] `runtime-events.jsonl` está bien formado
- [ ] Archivos están en UTF-8

Si falla alguna validación → Pedir revisión antes de continuar.
