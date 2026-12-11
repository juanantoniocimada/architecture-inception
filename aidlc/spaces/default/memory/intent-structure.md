# Análisis: Estructura de Intent AI-DLC

> Esta es una plantilla ilustrativa. El intent de ejemplo citado abajo no está
> presente en el espacio actual; sus nombres, IDs, estados, fechas, métricas y
> criterios no son datos ni decisiones de Ideal Casa. Sustitúyelos solo por
> información confirmada u observada y deja lo desconocido como pendiente.

## Referencia: 001-migracion-datos-prestashop

### Archivos generados automáticamente por `/intent`

```
001-migracion-datos-prestashop/
├── intent.md                    # Especificación del problema + contexto
├── audit.md                     # Historial de decisiones + transiciones fase
├── backlog.json                 # Épicas + HUs de IMPLEMENTACIÓN (SPECIFICATION)
├── runtime-events.jsonl         # Timeline de eventos + duraciones
├── intent-state.json            # Proyección de fase, estado y secuencia
├── phase-gates.json              # Controles de salida de la fase activa
├── decisions.json                # Proyección de decisiones abiertas/resueltas
├── traceability.json             # Criterio → backlog → código/evidencia
├── visual-verification.json     # (Opcional) Criterios visuales si aplica
├── risk-register.json           # (Opcional) Riesgos observados y su tratamiento
└── quality-review.json          # (Opcional) Análisis técnico (TECHNICAL_REVIEW)
```

### intent.md - Estructura obligatoria

```markdown
# Intent <ID> — <Título>

## 1. Intención
Párrafo de 2-3 líneas con el objetivo final.

## 2. Contexto
- Situación actual
- Restricciones
- Datos/evidencia disponible

## 3. Resultado esperado de esta fase
Lo que debe quedar completado.

## 4. Alcance
- **Dentro del alcance**
- **Fuera del alcance**

## 5. Criterios de aceptación
- Funcional 1
- Funcional 2

## 6. Aspectos a concretar
- Pregunta 1?
- Pregunta 2?

## 7. Responsables y participantes
- Rol 1: Nombre

## 8. Riesgos
Los riesgos se guardan estructurados en `risk-register.json`; distinguir observación, consecuencia, estado y mitigación. Agrupa hallazgos del mismo tema en una sola tarjeta en vez de crear una por discrepancia individual. Para listas detalladas y ordenadas, añade `reportFile` y un Markdown descargable en la carpeta del intent.

### audit.md - Estructura

```markdown
# Auditoría: 001-migracion-datos-prestashop

## Decisiones confirmadas

| ID | Decisión | Fecha | Estado |
|----|----------|-------|--------|
| DEC-001 | ... | 2026-12-07 | ✓ CONFIRMADA |

## Transiciones de fase

| Fase Anterior | Fase Nueva | Actor | Fecha | Duración |
|---------------|-----------|-------|-------|----------|
| DISCOVERY | INTENT | Usuario | 2026-12-07T13:20:00Z | 20 min |
| INTENT | SPECIFICATION | Usuario | 2026-12-07T13:21:00Z | 1 min |
```

### backlog.json - Estructura

```json
{
  "version": 1,
  "phase": "SPECIFICATION",
  "items": [
    {
      "type": "EPICA",
      "id": "EP-MIG-01",
      "title": "...",
      "description": "...",
      "areas": ["Backend", "Base de datos"],
      "status": "PENDIENTE",
      "stories": [
        {
          "type": "HU",
          "id": "HU-MIG-01-01",
          "title": "...",
          "description": "...",
          "areas": ["Backend"],
          "status": "PENDIENTE",
          "acceptanceCriteria": ["...", "..."],
          "dependsOn": ["..."]
        }
      ]
    }
  ]
}
```

**IMPORTANTE**: Solo incluye épicas y HUs de **IMPLEMENTACIÓN**:
- ✓ Crear script SQL
- ✓ Migrar datos
- ✓ Validar integridad
- ✗ Analizar requisitos
- ✗ Especificar campos
- ✗ Diseñar arquitectura

### runtime-events.jsonl - Estructura

Newline-delimited JSON (un evento por línea):

```jsonl
{"event":"intent.opened","intentId":"001","timestamp":"2026-12-07T13:00:00Z","estimated":false}
{"event":"phase.entered","intentId":"001","phase":"DISCOVERY","timestamp":"2026-12-07T13:00:00Z","estimated":false}
{"event":"phase.exited","intentId":"001","phase":"DISCOVERY","timestamp":"2026-12-07T13:20:00Z","durationMs":1200000,"estimated":false}
{"event":"phase.entered","intentId":"001","phase":"INTENT","timestamp":"2026-12-07T13:20:00Z","estimated":false}
```

### Visual Verification (si aplica)

Para migraciones o cambios de interfaz:

```json
{
  "videoRequired": true,
  "criteria": [
    {
      "id": "crit-01",
      "application": "Frontend / Backend / Base de datos",
      "route": "/path/to/feature",
      "expected": "Descripción de qué debe verse",
      "evidence": ["file.png", "file.webm"]
    }
  ]
}
```

### Quality Review (fase TECHNICAL_REVIEW)

```json
{
  "reviewScope": "Alta",
  "functions": [
    {
      "name": "functionName",
      "file": "src/file.ts",
      "metrics": {
        "complexity": 5,
        "lines": 42,
        "parameters": 3
      },
      "status": "OK"
    }
  ]
}
```

## Ciclo de fases

```
DISCOVERY (20 min)
  → Confirmar problema, personas, evidencia
  
INTENT (1 min)
  → Validar qué, porqué, alcance, preguntas
  
SPECIFICATION (60 min)
  → Crear intent.md completo
  → Generar backlog.json con épicas/HUs
  → Definir criterios visuales
  
DESIGN (?)
  → Decisiones técnicas
  
CONSTRUCTION (?)
  → Implementar backlog
  → Crear quality-review.json
  
TECHNICAL_REVIEW (?)
  → Validar código
  
BUSINESS_VALIDATION (?)
  → Verificar con usuario
  
OUTCOME_REVIEW (?)
  → Registrar aprendizajes
```

## Motor `/intent` debe hacer

1. Crear carpeta `<id>-<slug>` en `spaces/default/intents/`
2. Crear `intent.md` con estructura completa
3. Crear `audit.md` con conversación, decisiones + transiciones
4. Crear `runtime-events.jsonl` con eventos de fase
5. Crear `backlog.json` en SPECIFICATION con épicas/HUs de implementación
6. Pasar fase por fase esperando confirmación del usuario
7. Registrar transiciones en `audit.md` y `runtime-events.jsonl`
8. Motor regenera `intents.json` automáticamente para dashboard
