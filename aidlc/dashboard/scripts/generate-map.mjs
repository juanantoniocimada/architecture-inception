// Genera mapa-interactivo.html (raíz del repo): grafo interactivo de todo el
// engranaje — configuración del motor, métodos/comandos, fases e intents con
// sus ficheros — construido desde los datos y el código reales. Sin servidor:
// Cytoscape.js se incrusta en el propio HTML y funciona offline.
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dashboardDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const aidlcDir = path.resolve(dashboardDir, '..');
const rootDir = path.resolve(aidlcDir, '..');
const engineDir = path.join(aidlcDir, 'engine');
const memoryDir = path.join(aidlcDir, 'spaces/default/memory');
const phasesDir = path.join(memoryDir, 'phases');
const intentsDir = path.join(aidlcDir, 'spaces/default/intents');
const outputFile = path.join(rootDir, 'mapa-interactivo.html');
// Copia servida por el dashboard (ng serve publica dashboard/public en "/").
const publicOutputFile = path.join(dashboardDir, 'public/mapa-interactivo.html');
const cytoscapeFile = path.join(dashboardDir, 'node_modules/cytoscape/dist/cytoscape.min.js');
const markedFile = path.join(dashboardDir, 'node_modules/marked/lib/marked.umd.js');

const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };
const readJson = async (p, fallback = null) => {
  try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; }
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const RENAMED_EVIDENCE = {
  'construction-evidence.md': 'construccion-evidencia.md',
  'construction-report.md': 'construccion-evidencia.md',
  'technical-review-evidence.md': 'revision-tecnica-evidencia.md',
  'business-validation-evidence.md': 'validacion-negocio-evidencia.md',
  'business-validation.md': 'validacion-negocio-evidencia.md',
};

const FILE_TYPE_DESC = {
  'runtime-events.jsonl': 'El diario firmado (cadena SHA-256): la fuente de verdad. De aquí se reconstruye todo lo demás con sync.',
  'intent-state.json': 'Proyección: en qué fase y estado está el intent. Se reconstruye desde los eventos; no se edita a mano.',
  'checklist-fase-actual.json': 'Proyección: resultado (PASS/PENDING/BLOCKED) de las comprobaciones de la fase actual, con su evidencia.',
  'decisions.json': 'Proyección: preguntas registradas y sus respuestas. Una OPEN que requiere usuario bloquea el avance.',
  'intent.md': 'La especificación legible: intención, contexto, alcance, criterios de aceptación y preguntas pendientes.',
  'audit.md': 'El cuaderno narrativo: conversación relevante, acuerdos, evidencia y transiciones. sync añade las tablas automáticas.',
  'backlog.json': 'Épicas e historias de implementación (desde SPECIFICATION).',
  'traceability.json': 'El mapa criterio → tareas del backlog → código → evidencia.',
  'quality-review.json': 'Revisión técnica: funciones con complejidad ciclomática (AST) y SHA-256 de los ficheros revisados.',
  'risk-register.json': 'Riesgos del intent: causa, evidencia, impacto, mitigación y estado.',
  'visual-evidence.json': 'Manifiesto de comprobaciones visuales: qué pantallas/estados mirar y con qué capturas.',
  'technical-design.md': 'El diseño técnico acordado (artefacto requerido en DESIGN).',
  'outcome-review.md': 'Cierre: resultado, métricas disponibles y pendientes (artefacto requerido en OUTCOME_REVIEW).',
  'construccion-evidencia.md': 'Evidencia de la fase CONSTRUCTION: qué se construyó y cómo se comprobó.',
  'revision-tecnica-evidencia.md': 'Evidencia de la fase TECHNICAL_REVIEW: resultado de la revisión técnica.',
  'validacion-negocio-evidencia.md': 'Evidencia de la fase BUSINESS_VALIDATION: contraste con el negocio.',
};

const MAIN_LAYER = new Set(['config', 'phase', 'intent']);

const nodes = new Map();
const edges = [];
const edgeKeys = new Set();

function addNode(id, data) {
  if (!nodes.has(id)) nodes.set(id, { id, ...data });
  return nodes.get(id);
}
function addEdge(source, target, label) {
  if (source === target) return;
  const key = source + '|' + target + '|' + label;
  if (edgeKeys.has(key)) return;
  edgeKeys.add(key);
  edges.push({ source, target, label });
}
function ensureFileType(basename) {
  const id = 'type:' + basename;
  if (!nodes.has(id)) {
    addNode(id, {
      label: basename, type: 'filetype', layer: 'detail', path: '(plantilla en todos los intents)',
      desc: FILE_TYPE_DESC[basename] ?? 'Fichero habitual dentro de un intent.',
    });
  }
  return id;
}

// --- Fuentes reales: el propio código del motor ---
const engineSource = await readFile(path.join(engineDir, 'intent-engine.mjs'), 'utf8');
const filesConstMatch = engineSource.match(/const files = \{([^}]*)\}/s);
const standardFiles = [...(filesConstMatch?.[1]?.matchAll(/'([^']+)'/g) ?? [])].map((m) => m[1]);
const methodNames = [...new Set([...engineSource.matchAll(/^(?:async\s+)?function\s+(\w+)|^const\s+(\w+)\s*=\s*(?:async\s*)?\(/gm)].map((m) => m[1] ?? m[2]))];
const commandsMatch = engineSource.match(/'init',\s*'adopt'[^\]]+/);
const commandNames = commandsMatch ? [...commandsMatch[0].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];

const lifecycle = await readJson(path.join(phasesDir, 'intent-lifecycle.json'), { phases: [] });
const policy = await readJson(path.join(phasesDir, 'phase-gate-policy.json'), { phases: [] });
const policyByPhase = new Map((policy.phases ?? []).map((p) => [p.phase, p]));

// --- Capa base: configuración del motor ---
addNode('motor:engine', {
  label: 'intent-engine.mjs', type: 'motor', layer: 'config', path: 'aidlc/engine/intent-engine.mjs',
  desc: 'El programa del motor. 16 comandos: crea/adopta intents, registra eventos firmados, aplica gates, gestiona aprobaciones y reconstrucciones (sync). Lee la configuración y los moldes de abajo.',
});
const configFiles = [
  ['intent-lifecycle.json', path.join(phasesDir, 'intent-lifecycle.json'), 'aidlc/spaces/default/memory/phases/intent-lifecycle.json', 'Configura el ciclo de vida: las 8 fases, su orden, nombres y colores.'],
  ['phase-gate-policy.json', path.join(phasesDir, 'phase-gate-policy.json'), 'aidlc/spaces/default/memory/phases/phase-gate-policy.json', 'Configura las reglas de salida de cada fase: comprobaciones (checks) y artefactos requeridos.'],
  ['intent-motor-prompt.md', path.join(memoryDir, 'intent-motor-prompt.md'), 'aidlc/spaces/default/memory/intent-motor-prompt.md', 'El prompt canónico que enseña a la IA a trabajar: aprender el proyecto, redactar el intent y pedir decisiones.'],
  ['construction.md', path.join(phasesDir, 'construction.md'), 'aidlc/spaces/default/memory/phases/construction.md', 'Instrucciones de la fase CONSTRUCTION.'],
  ['package.json (motor)', path.join(engineDir, 'package.json'), 'aidlc/engine/package.json', 'Dependencias propias del motor (ajv, ajv-formats, typescript) y scripts test/typecheck.'],
  ['jsconfig.json', path.join(engineDir, 'jsconfig.json'), 'aidlc/engine/jsconfig.json', 'Tipado JSDoc con checkJs del motor, sin compilar a TypeScript.'],
  ['generate-intents.mjs', path.join(dashboardDir, 'scripts/generate-intents.mjs'), 'aidlc/dashboard/scripts/generate-intents.mjs', 'Genera public/intents.json (los datos del dashboard) leyendo intents, eventos y evidencias.'],
  ['watch-intents.mjs', path.join(dashboardDir, 'scripts/watch-intents.mjs'), 'aidlc/dashboard/scripts/watch-intents.mjs', 'Vigila los intents y regenera el dashboard cuando cambian.'],
  ['generate-map.mjs', path.join(dashboardDir, 'scripts/generate-map.mjs'), 'aidlc/dashboard/scripts/generate-map.mjs', 'Este mismo generador: produce mapa-interactivo.html desde los datos reales.'],
];
for (const [name, absPath, relPath, desc] of configFiles) {
  if (await exists(absPath)) addNode('config:' + name, { label: name, type: 'config', layer: 'config', path: relPath, desc });
}
for (const extra of ['quality-review.json', 'risk-register.json', 'visual-evidence.json', 'technical-design.md', 'outcome-review.md', 'construccion-evidencia.md', 'revision-tecnica-evidencia.md', 'validacion-negocio-evidencia.md']) {
  if (!standardFiles.includes(extra)) standardFiles.push(extra);
}
for (const filename of standardFiles) ensureFileType(filename);

// Fases (desde el ciclo de vida configurado) y sus comprobaciones (desde la política)
const phaseIds = (lifecycle.phases ?? []).map((p) => p.id);
phaseIds.forEach((phaseId, index) => {
  const def = lifecycle.phases[index];
  addNode('phase:' + phaseId, {
    label: phaseId, type: 'phase', layer: 'phase', path: 'intent-lifecycle.json',
    desc: def.description ?? 'Fase ' + phaseId + '.',
    detail: JSON.stringify({ lifecycle: def, policy: policyByPhase.get(phaseId) ?? null }, null, 2),
  });
  if (index > 0) addEdge('phase:' + phaseIds[index - 1], 'phase:' + phaseId, 'siguiente fase');
  const checks = policyByPhase.get(phaseId)?.checks ?? [];
  for (const check of checks) {
    const checkId = 'check:' + phaseId + ':' + check.id;
    addNode(checkId, {
      label: check.id, type: 'check', layer: 'detail', path: 'phase-gate-policy.json',
      desc: check.description ?? '',
      detail: JSON.stringify({ phase: phaseId, check, requiredArtifacts: policyByPhase.get(phaseId)?.requiredArtifacts ?? [] }, null, 2),
    });
    addEdge('config:phase-gate-policy.json', checkId, 'define comprobación');
    addEdge(checkId, 'phase:' + phaseId, 'check de la fase');
  }
});
addEdge('config:intent-lifecycle.json', 'phase:' + phaseIds[0], 'ordena las fases');
for (const entry of policy.phases ?? []) {
  for (const artifact of entry.requiredArtifacts ?? []) {
    for (const check of entry.checks ?? []) {
      addEdge('check:' + entry.phase + ':' + check.id, ensureFileType(artifact), 'exige el artefacto');
    }
  }
}

// Moldes (schemas): cada uno valida la forma de un fichero.
const schemaTargetOf = (schemaName) => {
  const base = schemaName.replace(/\.schema\.json$/, '.json');
  return base === 'runtime-events.json' ? 'runtime-events.jsonl' : base;
};
for (const dir of [path.join(engineDir, 'schemas'), path.join(memoryDir, 'schemas')]) {
  const entries = (await readdir(dir)).filter((f) => f.endsWith('.schema.json')).sort();
  for (const entry of entries) {
    const id = 'schema:' + entry;
    addNode(id, {
      label: entry, type: 'schema', layer: 'config', path: path.relative(rootDir, path.join(dir, entry)).split(path.sep).join('/'),
      desc: 'Molde (JSON Schema) que valida la forma de ' + schemaTargetOf(entry) + '.',
    });
    addEdge('motor:engine', id, 'valida con el molde');
    addEdge(id, ensureFileType(schemaTargetOf(entry)), 'define la forma de');
  }
}

// Métodos del motor (extraídos del código real) y comandos expuestos.
const METHOD_DESC = {
  validateIntent: 'El corazón de validate: esquemas, backlog (duplicados/ciclos), riesgos con informe real, capturas citadas, quality-review caducado y preguntas sin decisión.',
  reduceState: 'Reconstruye el estado del intent reduciendo los eventos en orden (fase, aprobaciones consumidas, decisiones).',
  appendEvent: 'Firma y encadena un evento (SHA-256) al final de runtime-events.jsonl.',
  readEvents: 'Lee y verifica la cadena de eventos del intent.',
  gateDocument: 'Genera la checklist PENDING de una fase desde phase-gate-policy.json.',
  ensureTraceabilitySkeleton: 'Crea el esqueleto de traceability.json desde los criterios de intent.md (sin sobrescribir uno existente).',
  renderAuditTables: 'Regenera en audit.md las tablas de decisiones y transiciones desde los eventos.',
  reconcileAudit: 'Asegura que cada evento firmado tenga su entrada narrativa en audit.md.',
  persistProjection: 'Escribe intent-state.json (y proyecciones) desde el estado reducido.',
  analyzeCode: 'Escanea código con el AST de TypeScript y escribe quality-review.json con métricas y SHA-256.',
  extractCriteria: 'Extrae los criterios de aceptación de intent.md (para el esqueleto de trazabilidad).',
  extractOpenQuestions: 'Extrae las preguntas de la sección de pendientes de intent.md.',
};
for (const name of methodNames) {
  const id = 'method:' + name;
  let start = engineSource.search(new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\('));
  if (start < 0) start = engineSource.search(new RegExp('const\\s+' + name + '\\s*='));
  let snippet = '';
  if (start >= 0) {
    snippet = engineSource.slice(start, start + 2200);
    const nextFn = snippet.slice(80).search(/\n(?:async\s+)?function\s+\w+\(/);
    if (nextFn >= 0) snippet = snippet.slice(0, 80 + nextFn);
    snippet = snippet.trim();
  }
  addNode(id, {
    label: name + '()', type: 'method', layer: 'detail', path: 'aidlc/engine/intent-engine.mjs',
    desc: METHOD_DESC[name] ?? ('Función interna del motor en intent-engine.mjs.'),
    ...(snippet ? { snippet } : {}),
  });
  addEdge('motor:engine', id, 'define el método');
}
const COMMAND_DESC = {
  init: 'Crea un intent nuevo: evento intent.opened, estado, checklist inicial, decisiones vacías y esqueleto de trazabilidad.',
  adopt: 'Adopta un intent ya documentado en una fase declarada: genera sus proyecciones sin reescribir su historia.',
  status: 'Solo lee: muestra el estado; con --next, dice qué toca ahora y el comando exacto siguiente.',
  validate: 'Solo lee: comprueba moldes, proyecciones contra eventos, backlog, riesgos, capturas, revisión caducada y preguntas sin decisión.',
  check: 'Registra el resultado de una comprobación de fase (PASS/PENDING/BLOCKED) con evidencia file:.',
  'record-message': 'Registra un mensaje exacto del usuario o del asistente como evento.',
  decision: 'Abre o resuelve una decisión (DEC-xxx). Las que requieren usuario solo las resuelve el usuario.',
  approve: 'Concede una aprobación de un solo uso, ligada a acción y alcance.',
  transition: 'Cambia de fase consumiendo una aprobación (sin saltar fases).',
  model: 'Registra qué modelo de IA trabaja en el intent.',
  block: 'Bloquea el intent (requiere aprobación).',
  resume: 'Reanuda un intent bloqueado consumiendo una aprobación resume.',
  complete: 'Cierra el intent en la última fase consumiendo una aprobación intent-complete.',
  'authorize-action': 'Comprueba si una acción está autorizada por una aprobación vigente.',
  sync: 'Reconstruye todas las proyecciones desde runtime-events.jsonl y regenera las tablas de audit.md.',
  'analyze-code': 'Analiza código (AST) y escribe quality-review.json con hashes de los ficheros revisados.',
};
const COMMAND_WRITES = {
  init: ['runtime-events.jsonl', 'intent-state.json', 'checklist-fase-actual.json', 'decisions.json', 'traceability.json', 'audit.md'],
  adopt: ['runtime-events.jsonl', 'intent-state.json', 'checklist-fase-actual.json', 'decisions.json', 'traceability.json', 'audit.md'],
  status: [],
  validate: [],
  check: ['runtime-events.jsonl', 'checklist-fase-actual.json'],
  'record-message': ['runtime-events.jsonl'],
  decision: ['runtime-events.jsonl', 'decisions.json', 'audit.md'],
  approve: ['runtime-events.jsonl'],
  transition: ['runtime-events.jsonl', 'intent-state.json', 'checklist-fase-actual.json'],
  model: ['runtime-events.jsonl'],
  block: ['runtime-events.jsonl', 'intent-state.json'],
  resume: ['runtime-events.jsonl', 'intent-state.json'],
  complete: ['runtime-events.jsonl', 'intent-state.json'],
  'authorize-action': [],
  sync: ['intent-state.json', 'checklist-fase-actual.json', 'decisions.json', 'traceability.json', 'audit.md'],
  'analyze-code': ['quality-review.json'],
};
for (const name of commandNames) {
  const id = 'command:' + name;
  const usageLines = engineSource.split('\n').filter((line) => line.includes('-- ' + name + ' ') || line.trimEnd().endsWith('-- ' + name));
  addNode(id, {
    label: name, type: 'command', layer: 'detail', path: 'aidlc/engine/intent-engine.mjs',
    desc: COMMAND_DESC[name] ?? ('Comando del motor: ' + name + '.'),
    ...(usageLines.length ? { snippet: usageLines.join('\n').trim() } : {}),
  });
  addEdge('motor:engine', id, 'expone el comando');
  for (const filename of COMMAND_WRITES[name] ?? []) addEdge(id, ensureFileType(filename), filename === 'runtime-events.jsonl' ? 'registra evento en' : 'actualiza');
  if (name === 'status' || name === 'validate' || name === 'authorize-action') addEdge(id, ensureFileType('runtime-events.jsonl'), 'solo lee');
}

// El motor lee la configuración y controla los ficheros que conoce.
addEdge('motor:engine', 'config:intent-lifecycle.json', 'lee el ciclo de vida');
addEdge('motor:engine', 'config:phase-gate-policy.json', 'lee las reglas de fase');
addEdge('config:phase-gate-policy.json', 'motor:engine', 'gobierna los checks');
addEdge('config:intent-motor-prompt.md', ensureFileType('intent.md'), 'guía cómo se redacta');
for (const filename of standardFiles) {
  const typeId = ensureFileType(filename);
  addEdge('motor:engine', typeId, filename === 'runtime-events.jsonl' ? 'escribe y firma' : 'crea/valida');
}
// Métodos clave y a qué se aplican.
addEdge('method:validateIntent', 'schema:backlog.schema.json', 'aplica los moldes');
addEdge('method:validateIntent', 'method:extractOpenQuestions', 'usa para detectar preguntas sin decisión');
addEdge('method:ensureTraceabilitySkeleton', 'method:extractCriteria', 'usa los criterios extraídos');
addEdge('method:renderAuditTables', 'method:reduceState', 'lee las decisiones reducidas');
addEdge('method:analyzeCode', ensureFileType('quality-review.json'), 'escribe');
addEdge('method:persistProjection', ensureFileType('intent-state.json'), 'escribe');
addEdge('method:gateDocument', 'config:phase-gate-policy.json', 'parte de las reglas de fase');
addEdge('method:appendEvent', ensureFileType('runtime-events.jsonl'), 'firma y añade a');
addEdge('method:reduceState', ensureFileType('runtime-events.jsonl'), 'reduce los eventos de');
addEdge('command:sync', 'method:renderAuditTables', 'ejecuta');
addEdge('command:sync', 'method:persistProjection', 'ejecuta');
addEdge('command:sync', 'method:ensureTraceabilitySkeleton', 'ejecuta');

// --- Intents: cada fichero real de cada carpeta ---
async function collectFiles(dir, prefix = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...await collectFiles(path.join(dir, entry.name), rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out.sort();
}
function ensureCodeNode(codePath) {
  const id = 'code:' + codePath;
  if (!nodes.has(id)) {
    addNode(id, {
      label: path.posix.basename(codePath), type: 'code', layer: 'detail', path: codePath,
      desc: 'Fichero de código al que apunta la evidencia (revisión técnica o trazabilidad).',
    });
  }
  return id;
}
const MEDIA_EXT = new Set(['.png', '.jpg', '.jpeg', '.webm', '.mp4', '.gif']);

const intentFolders = (await readdir(intentsDir, { withFileTypes: true }))
  .filter((e) => e.isDirectory()).map((e) => e.name).sort();

for (const folder of intentFolders) {
  const folderPath = path.join(intentsDir, folder);
  const intentId = folder.split('-')[0];
  const intentText = await readFile(path.join(folderPath, 'intent.md'), 'utf8').catch(() => '');
  const title = intentText.match(/^#\s+(?:Intent\s+\d+\s+[—-]\s+)?(.+)$/m)?.[1]?.trim() ?? folder;
  const intentNodeId = 'intent:' + intentId;
  addNode(intentNodeId, {
    label: intentId + ' · ' + title, type: 'intent', layer: 'intent', path: 'aidlc/spaces/default/intents/' + folder,
    desc: 'Intent ' + intentId + '. Haz clic para ver todos sus ficheros y vínculos.',
  });
  if (intentText) nodes.get(intentNodeId).md = intentText;
  addEdge('motor:engine', intentNodeId, 'gobierna el intent');
  const currentPhase = intentText.match(/\*\*Fase actual:\s*([A-Z_]+)/)?.[1];
  if (currentPhase && phaseIds.includes(currentPhase)) addEdge(intentNodeId, 'phase:' + currentPhase, 'está en la fase');

  const byRel = new Map();
  const byBasename = new Map();
  for (const rel of await collectFiles(folderPath)) {
    const id = 'file:' + intentId + ':' + rel;
    const base = path.posix.basename(rel);
    const isMedia = MEDIA_EXT.has(path.extname(rel).toLowerCase());
    addNode(id, {
      label: base, type: isMedia ? 'media' : 'file', layer: 'detail',
      path: 'aidlc/spaces/default/intents/' + folder + '/' + rel, intent: intentId,
      desc: FILE_TYPE_DESC[base] ?? (isMedia ? 'Pieza de evidencia visual (captura o vídeo) guardada en visual-evidence/ dentro del intent.' : 'Fichero del intent ' + intentId + ' (' + rel + ').'),
    });
    byRel.set(rel, id);
    if (!byBasename.has(base)) byBasename.set(base, id);
    addEdge(intentNodeId, id, 'contiene');
    addEdge(id, ensureFileType(base), 'es un');
  }
  const resolveRef = (ref) => {
    const clean = String(ref).replace(/^file:/, '');
    if (byRel.has(clean)) return byRel.get(clean);
    const aliased = RENAMED_EVIDENCE[path.posix.basename(clean)];
    if (aliased && byBasename.has(aliased)) return byBasename.get(aliased);
    if (byBasename.has(path.posix.basename(clean))) return byBasename.get(path.posix.basename(clean));
    const ghostId = 'ghost:' + intentId + ':' + clean;
    addNode(ghostId, {
      label: path.posix.basename(clean) + ' (no encontrado)', type: 'file', layer: 'detail', intent: intentId,
      path: clean, desc: 'Referencia citada cuyo fichero ya no existe con ese nombre en el intent.',
    });
    return ghostId;
  };
  const instance = (name) => byRel.get(name) ?? null;

  const eventsId = instance('runtime-events.jsonl');
  const intentMdId = instance('intent.md');
  if (eventsId) {
    for (const proj of ['intent-state.json', 'checklist-fase-actual.json', 'decisions.json']) {
      if (instance(proj)) addEdge(eventsId, instance(proj), 'sync lo deriva de los eventos');
    }
    if (instance('audit.md')) addEdge(eventsId, instance('audit.md'), 'se narra en la auditoría');
  }

  const decisionsDoc = await readJson(path.join(folderPath, 'decisions.json'), { items: [] });
  for (const decision of decisionsDoc.items ?? []) {
    const decId = 'decision:' + intentId + ':' + decision.id;
    addNode(decId, {
      label: decision.id, type: 'decision', layer: 'detail', intent: intentId, path: 'decisions.json',
      desc: (decision.question ?? '') + ' | Estado: ' + (decision.status ?? '?') + (decision.resolution ? ' | Resolución: ' + decision.resolution : ''),
      detail: JSON.stringify(decision, null, 2),
    });
    if (instance('decisions.json')) addEdge(instance('decisions.json'), decId, 'registra la decisión');
    if (eventsId) addEdge(decId, eventsId, 'vive como evento en');
    if (intentMdId && String(decision.source ?? '').startsWith('intent.md')) addEdge(decId, intentMdId, 'pregunta que nace en');
  }

  const backlogDoc = await readJson(path.join(folderPath, 'backlog.json'), { items: [] });
  for (const item of backlogDoc.items ?? []) {
    const label = item.id ?? item.code ?? 'item';
    const itemNodeId = 'backlog:' + intentId + ':' + label;
    addNode(itemNodeId, {
      label, type: 'backlog', layer: 'detail', intent: intentId, path: 'backlog.json',
      desc: ((item.type ?? '') + ' ' + (item.title ?? '') + '. ' + (item.description ?? '')).trim(),
      detail: JSON.stringify(item, null, 2),
    });
    if (instance('backlog.json')) addEdge(instance('backlog.json'), itemNodeId, 'contiene la tarea');
  }

  const traceDoc = await readJson(path.join(folderPath, 'traceability.json'), { links: [] });
  if (instance('traceability.json')) {
    if (instance('backlog.json')) addEdge(instance('traceability.json'), instance('backlog.json'), 'enlaza tareas con criterios');
    if (intentMdId) addEdge(instance('traceability.json'), intentMdId, 'verifica los criterios de');
    for (const link of traceDoc.links ?? []) {
      for (const ev of link.evidenceFiles ?? []) addEdge(instance('traceability.json'), resolveRef(ev), 'apunta a la evidencia: ' + String(link.criterion ?? '').slice(0, 60));
      for (const code of link.codeFiles ?? []) addEdge(instance('traceability.json'), ensureCodeNode(code), 'implementa el criterio con');
    }
  }

  const checklistDoc = await readJson(path.join(folderPath, 'checklist-fase-actual.json'), { checks: [] });
  if (instance('checklist-fase-actual.json')) {
    for (const check of checklistDoc.checks ?? []) {
      if (check.evidence?.startsWith('file:')) {
        addEdge(instance('checklist-fase-actual.json'), resolveRef(check.evidence), 'gate ' + check.id + ' evidenciado en');
      }
    }
  }

  const riskDoc = await readJson(path.join(folderPath, 'risk-register.json'), { risks: [] });
  if (instance('risk-register.json')) {
    for (const risk of riskDoc.risks ?? []) {
      if (risk.reportFile) addEdge(instance('risk-register.json'), resolveRef(risk.reportFile), 'riesgo ' + (risk.id ?? '') + ' detallado en');
    }
  }

  const qualityDoc = await readJson(path.join(folderPath, 'quality-review.json'), null);
  if (qualityDoc && instance('quality-review.json')) {
    for (const reviewed of qualityDoc.reviewedFiles ?? []) {
      if (reviewed.file) addEdge(instance('quality-review.json'), ensureCodeNode(reviewed.file), 'revisó (SHA-256 en el informe)');
    }
    const worst = [...(qualityDoc.functions ?? [])].sort((a, b) => (b.complexity ?? 0) - (a.complexity ?? 0)).slice(0, 3);
    const node = nodes.get(instance('quality-review.json'));
    if (node && worst.length) {
      node.desc += ' Funciones más complejas: ' + worst.map((f) => f.name + ' (complejidad ' + f.complexity + ')').join(', ') + '.';
    }
  }

  const visualDoc = await readJson(path.join(folderPath, 'visual-evidence.json'), null);
  if (visualDoc && instance('visual-evidence.json')) {
    for (const criterion of visualDoc.criteria ?? []) {
      for (const ev of criterion.evidence ?? []) addEdge(instance('visual-evidence.json'), resolveRef(ev), 'manifiesta el criterio ' + (criterion.id ?? ''));
    }
  }
}

// Conexiones de la capa base que faltan y publicación en el dashboard.
addEdge('motor:engine', 'config:package.json (motor)', 'depende de'); void 0;
if (nodes.has('config:package.json (motor)')) addEdge('motor:engine', 'config:package.json (motor)', 'usa las dependencias');
if (nodes.has('config:jsconfig.json')) addEdge('motor:engine', 'config:jsconfig.json', 'se comprueba con');
if (nodes.has('config:construction.md') && nodes.has('phase:CONSTRUCTION')) addEdge('config:construction.md', 'phase:CONSTRUCTION', 'guía la construcción');
if (nodes.has('config:watch-intents.mjs') && nodes.has('config:generate-intents.mjs')) addEdge('config:watch-intents.mjs', 'config:generate-intents.mjs', 'dispara la regeneración');
for (const node of nodes.values()) {
  if (node.type === 'intent' && nodes.has('config:generate-intents.mjs')) addEdge('config:generate-intents.mjs', node.id, 'publica en el dashboard');
}

const positions = new Map();
const place = (id, x, y) => { if (nodes.has(id)) positions.set(id, { x, y }); };
place('motor:engine', 880, 55);
const configOrder = ['config:intent-lifecycle.json', 'config:phase-gate-policy.json', 'config:intent-motor-prompt.md', 'config:construction.md', 'config:package.json (motor)', 'config:jsconfig.json', 'config:generate-intents.mjs', 'config:watch-intents.mjs', 'config:generate-map.mjs'];
configOrder.filter((id) => nodes.has(id)).forEach((id, i) => place(id, 140 + i * 195, 185));
[...nodes.values()].filter((n) => n.type === 'schema').sort((a, b) => a.label.localeCompare(b.label))
  .forEach((n, i) => place(n.id, 120 + i * 150, 300));
phaseIds.forEach((phaseId, i) => place('phase:' + phaseId, 160 + i * 210, 470));
[...nodes.values()].filter((n) => n.type === 'intent').sort((a, b) => a.id.localeCompare(b.id))
  .forEach((n, i) => place(n.id, 320 + i * 330, 720));

// Contenido de los ficheros incrustado para el visor «Ver más» (funciona exportado).
const workspaceDir = path.resolve(rootDir, '..');
const VIEWABLE_TYPES = new Set(['file', 'config', 'schema', 'code', 'motor']);
const TEXT_EXT = new Set(['.md', '.json', '.jsonl', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.txt', '.yml', '.yaml']);
for (const node of nodes.values()) {
  node.ext = node.path ? path.extname(node.path).toLowerCase() : '';
  if (!VIEWABLE_TYPES.has(node.type) || !TEXT_EXT.has(node.ext)) continue;
  for (const base of [rootDir, workspaceDir]) {
    const candidate = path.join(base, node.path);
    if (await exists(candidate) && (await stat(candidate)).size <= 250000) {
      node.content = await readFile(candidate, 'utf8');
      if (node.ext === '.md') node.md = node.content;
      break;
    }
  }
}

const graph = {
  generatedAt: new Date().toISOString(),
  nodes: [...nodes.values()].map((n) => ({
    id: n.id, label: n.label, type: n.type, layer: n.layer, path: n.path ?? '', desc: n.desc ?? '', intent: n.intent ?? '',
    ...(n.md ? { md: n.md } : {}), ...(n.content ? { content: n.content, ext: n.ext } : {}), ...(n.ext ? { ext: n.ext } : {}),
    ...(n.snippet ? { snippet: n.snippet } : {}), ...(n.detail ? { detail: n.detail } : {}),
    ...(positions.has(n.id) ? { position: positions.get(n.id) } : {}),
  })),
  edges: edges.filter((e) => nodes.has(e.source) && nodes.has(e.target))
    .map((e, i) => ({ id: 'e' + i, source: e.source, target: e.target, label: e.label })),
};

const cytoscapeSrc = await readFile(cytoscapeFile, 'utf8');
const markedSrc = await readFile(markedFile, 'utf8');
if (cytoscapeSrc.includes('</script') || markedSrc.includes('</script')) failHard('Una librería contiene </script>; no se puede incrustar tal cual.');
function failHard(message) { throw new Error(message); }

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mapa interactivo — Motor AI-DLC</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b1220;color:#e5edf7}
  header{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;background:#111c30;border-bottom:1px solid #263650}
  header h1{font-size:17px;margin:0 10px 0 0} .stamp{font-size:12px;color:#93c5fd} .crumbs{display:flex;gap:6px;flex-wrap:wrap;width:100%}
  .crumb{background:#1d2f4b;border:1px solid #35507a;color:#dbeafe;border-radius:999px;padding:3px 10px;cursor:pointer;font-size:12px}
  .crumb.on{background:#2563eb} button,input{background:#1d2f4b;color:#e5edf7;border:1px solid #35507a;border-radius:8px;padding:6px 10px;font-size:13px}
  button{cursor:pointer} button:hover{background:#2a4062} input{min-width:220px}
  main{display:flex;min-height:calc(100vh - 118px)} #cy{flex:1;min-height:60vh} #cy:fullscreen{background:#0b1220;width:100%;height:100%}
  aside{width:350px;max-width:92vw;background:#0f1a2e;border-left:1px solid #263650;padding:14px;overflow:auto;max-height:calc(100vh - 118px)}
  aside h2{font-size:16px;margin:2px 0 6px} .badge{display:inline-block;border-radius:999px;padding:2px 9px;font-size:11px;background:#334155;color:#fff;margin-bottom:8px}
  .path{font-family:ui-monospace,Menlo,monospace;font-size:11px;color:#93c5fd;word-break:break-all}
  .desc{font-size:13px;line-height:1.5;color:#cbd5e1} aside h3{font-size:13px;margin:16px 0 6px;color:#93c5fd}
  .linkbtn{display:block;width:100%;text-align:left;margin:0 0 5px;background:#16263f} .linkbtn small{display:block;color:#94a3b8;font-size:11px}
  #viewer{position:fixed;inset:0;background:rgba(2,6,17,0.8);display:none;align-items:flex-start;justify-content:center;z-index:50;padding:22px}
  .viewer-box{background:#0f1a2e;border:1px solid #35507a;border-radius:12px;max-width:920px;width:100%;max-height:92vh;overflow:auto;padding:16px 22px}
  .viewer-head{display:flex;justify-content:space-between;align-items:center;gap:10px;position:sticky;top:-16px;background:#0f1a2e;padding:6px 0 10px;z-index:2}
  .viewer-head h2{font-size:16px;margin:0;word-break:break-all}
  .md{font-size:14px;line-height:1.65;color:#dbe7f5} .md h1,.md h2,.md h3,.md h4{color:#fff;line-height:1.3}
  .md a{color:#7dd3fc} .md code{background:#1e293b;padding:1px 5px;border-radius:4px;font-size:12.5px}
  .md pre{background:#0b1220;padding:12px;border-radius:8px;overflow:auto} .md pre code{background:none;padding:0}
  .md table{border-collapse:collapse;margin:10px 0} .md th,.md td{border:1px solid #334155;padding:5px 9px;text-align:left}
  .md img{max-width:100%} .md blockquote{border-left:3px solid #35507a;margin-left:0;padding-left:12px;color:#a9c2de}
  #hoverOpen{transform:translateX(-50%);box-shadow:0 4px 14px rgba(0,0,0,0.5);font-weight:600;white-space:nowrap}
  #hoverTip{width:320px;max-width:92vw;background:#0f1a2e;border:1px solid #35507a;border-radius:10px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,0.55);pointer-events:none;z-index:41}
  #hoverTip h4{margin:0 0 4px;font-size:13px;color:#fff;word-break:break-word} #hoverTip p{margin:0;font-size:12.5px;line-height:1.5;color:#cbd5e1}
  #hoverTip .what{font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:#93c5fd;margin-bottom:5px}
  .legend{display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px;background:#111c30;border-top:1px solid #263650;font-size:12px}
  .chip{display:inline-flex;align-items:center;gap:5px} .dot{width:11px;height:11px;border-radius:50%}
  @media (max-width:900px){main{flex-direction:column} aside{width:auto;border-left:none;border-top:1px solid #263650;max-height:none}}
</style></head><body>
<header>
  <h1>Mapa interactivo · Motor AI-DLC</h1><span class="stamp">Generado el __GENERATED_AT__ · si ves esto viejo, ejecuta: npm run mapa (en aidlc/dashboard)</span>
  <button id="btnMap" type="button">Mapa general</button>
  <button id="btnBack" type="button">← Atrás</button>
  <input id="search" list="options" placeholder="Buscar fichero, método, decisión…">
  <datalist id="options"></datalist>
  <button id="btnFit" type="button">Ajustar vista</button>
  <button id="btnZoomOut" type="button">− Zoom</button>
  <button id="btnZoomIn" type="button">+ Zoom</button>
  <button id="btnJson" type="button">Exportar datos (JSON)</button>
  <button id="btnPanel" type="button">Ocultar panel</button>
  <button id="btnLegend" type="button">Ocultar leyenda</button>
  <button id="btnFull" type="button">Mapa a pantalla completa</button>
  <div class="crumbs" id="crumbs"></div>
</header>
<main>
  <div id="cy"></div>
  <aside id="panel"><h2>Mapa general</h2><p class="desc">La base son los ficheros que configuran el motor. Haz clic en un globo para abrir su vista de vínculos: verás solo lo que enlaza con él, y desde ahí puedes seguir saltando de fichero en fichero. Doble clic en un globo con fichero abre su visor (Markdown, JSON, código, imagen o vídeo); en el panel, con su botón («Ver fichero», «Ver método»…), o mantén el ratón medio segundo sobre el globo y aparecerá ese botón sin navegar, junto a un tooltip que explica en lenguaje normal qué hace esa pieza ahí.</p></aside>
</main>
<div class="legend" id="legend"></div>
<button id="hoverOpen" type="button" style="position:fixed;display:none;z-index:40">Abrir doc</button>
<div id="hoverTip" style="position:fixed;display:none"><div class="what">Qué hace esta pieza</div><h4 id="hoverTipTitle"></h4><p id="hoverTipBody"></p></div>
<div id="viewer"><div class="viewer-box">
  <div class="viewer-head"><h2 id="viewerTitle"></h2><button id="viewerClose" type="button">Cerrar ✕</button></div>
  <div id="viewerBody" class="md"></div>
</div></div>
<script>__CYTO__</script>
<script>__MARKED__</script>
<script>
var DATA = __GRAPH_JSON__;
var COLORS = {motor:'#2563eb',config:'#7c3aed',schema:'#a855f7',method:'#0ea5e9',command:'#0369a1',phase:'#d97706',intent:'#16a34a',file:'#64748b',filetype:'#94a3b8',decision:'#dc2626',backlog:'#65a30d',check:'#f59e0b',code:'#334155',media:'#059669'};
var TYPE_LABEL = {motor:'Motor',config:'Configuración',schema:'Molde (schema)',method:'Método del motor',command:'Comando',phase:'Fase',intent:'Intent',file:'Fichero',filetype:'Tipo de fichero',decision:'Decisión',backlog:'Tarea (backlog)',check:'Comprobación (gate)',code:'Código',media:'Evidencia visual'};
var byId = {}; DATA.nodes.forEach(function(n){ byId[n.id]=n; });
var incoming = {}, outgoing = {};
DATA.edges.forEach(function(e){
  (outgoing[e.source] = outgoing[e.source] || []).push(e);
  (incoming[e.target] = incoming[e.target] || []).push(e);
});
var cy = null, trail = [], current = null;
function sizeOf(type, center){
  var base = {motor:86,config:66,schema:50,method:52,command:52,phase:62,intent:78,file:54,filetype:56,decision:46,backlog:50,check:50,code:48,media:46}[type] || 52;
  return center ? base + 34 : base;
}
function elemFor(node, center, pos){
  var s = sizeOf(node.type, center);
  return { data:{id:node.id,label:node.label,w:s,h:s,type:node.type}, position:pos,
    style:{'background-color':COLORS[node.type]||'#64748b','border-width':center?7:2,'border-color':center?'#fbbf24':'#ffffff'} };
}
function baseStyle(focus){
  return [
    {selector:'node', style:{'label':'data(label)','font-size':focus?12:11,'color':'#0f172a','text-valign':'center','text-halign':'center','text-wrap':'wrap','text-max-width':'110px','text-background-color':'rgba(255,255,255,0.82)','text-background-opacity':1,'text-background-padding':'2px','width':'data(w)','height':'data(h)','shape':'ellipse'}},
    {selector:'edge', style:{'width':1.7,'line-color':'#7d93b2','target-arrow-color':'#7d93b2','target-arrow-shape':'triangle','curve-style':'bezier','font-size':focus?10:0,'color':'#cbd5e1','label':focus?'data(label)':'','text-rotation':'autorotate','text-background-color':'rgba(11,18,32,0.85)','text-background-opacity':1,'text-background-padding':'1px'}}
  ];
}
function initCy(elements, focus){
  if (cy) cy.destroy();
  cy = cytoscape({container:document.getElementById('cy'), elements:elements, style:baseStyle(focus), layout:{name:'preset'}, wheelSensitivity:0.25, minZoom:0.06, maxZoom:4});
  cy.on('tap','node', function(ev){
    var id = ev.target.id();
    if (!focus || id !== current) navigate(id); else showPanel(byId[id]);
  });
  cy.on('dbltap','node', function(ev){
    var node = byId[ev.target.id()];
    if (node) openViewer(node);
  });
  var hoverTimer = null;
  cy.on('mouseover','node', function(ev){
    clearTimeout(hoverHideTimer);
    hideHoverOpen();
    var ele = ev.target, node = byId[ele.id()];
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function(){
      var btn = document.getElementById('hoverOpen');
      hoverNode = node;
      btn.textContent = viewLabel(node.type);
      var r = ele.renderedBoundingBox({ includeLabels: true, includeEdges: false });
      var c = document.getElementById('cy').getBoundingClientRect();
      btn.style.left = (c.left + (r.x1 + r.x2) / 2) + 'px';
      btn.style.top = (c.top + r.y1 - 40) + 'px';
      btn.style.display = 'block';
      var tip = document.getElementById('hoverTip');
      document.getElementById('hoverTipTitle').textContent = node.label;
      document.getElementById('hoverTipBody').textContent = humanDesc(node);
      var cx = c.left + (r.x1 + r.x2) / 2;
      tip.style.left = Math.max(8, Math.min(window.innerWidth - 328, cx - 160)) + 'px';
      var ty = c.top + r.y2 + 12;
      if (ty > window.innerHeight - 170) ty = Math.max(8, c.top + r.y1 - 170);
      tip.style.top = ty + 'px';
      tip.style.display = 'block';
    }, 500);
  });
  cy.on('mouseout','node', function(){
    clearTimeout(hoverTimer);
    hoverHideTimer = setTimeout(hideHoverOpen, 300);
  });
  cy.on('zoom pan drag', function(){ clearTimeout(hoverTimer); hideHoverOpen(); });
  setTimeout(function(){ if (cy) cy.fit(); }, 60);
}
function edgeElem(e){ return {data:{id:e.id,source:e.source,target:e.target,label:e.label}}; }
function showMain(){
  current = null; trail = [];
  var mainIds = {}; DATA.nodes.filter(function(n){ return n.layer==='config'||n.layer==='phase'||n.layer==='intent'; })
    .forEach(function(n){ mainIds[n.id]=true; });
  var elems = DATA.nodes.filter(function(n){ return mainIds[n.id]; })
    .map(function(n){ return elemFor(n,false,n.position||{x:100,y:100}); });
  DATA.edges.filter(function(e){ return mainIds[e.source]&&mainIds[e.target]; }).forEach(function(e){ elems.push(edgeElem(e)); });
  initCy(elems,false); renderCrumbs();
  document.getElementById('panel').innerHTML = '<h2>Mapa general</h2><p class="desc">La base son los ficheros que configuran el motor. Haz clic en un globo para abrir su vista de vínculos: verás solo lo que enlaza con él, y desde ahí puedes seguir saltando de fichero en fichero. Doble clic en un globo con fichero abre su visor (Markdown, JSON, código, imagen o vídeo); en el panel, con su botón («Ver fichero», «Ver método»…), o mantén el ratón medio segundo sobre el globo y aparecerá ese botón sin navegar, junto a un tooltip que explica en lenguaje normal qué hace esa pieza ahí.</p>';
}
function navigate(id){
  if (!byId[id]) return;
  if (trail[trail.length-1] !== id) trail.push(id);
  showFocus(id);
}
function showFocus(id){
  current = id;
  var near = {}; near[id]=true;
  (incoming[id]||[]).forEach(function(e){ near[e.source]=true; });
  (outgoing[id]||[]).forEach(function(e){ near[e.target]=true; });
  var others = Object.keys(near).filter(function(x){ return x!==id; });
  var pos = {}; pos[id] = {x:0,y:0};
  var r = Math.max(260, others.length * 34);
  others.forEach(function(x,i){ var a = (i/Math.max(1,others.length))*Math.PI*2; pos[x] = {x:Math.cos(a)*r, y:Math.sin(a)*r}; });
  var elems = others.map(function(x){ return elemFor(byId[x],false,pos[x]); });
  elems.push(elemFor(byId[id],true,pos[id]));
  DATA.edges.filter(function(e){ return near[e.source]&&near[e.target]; }).forEach(function(e){ elems.push(edgeElem(e)); });
  initCy(elems,true); renderCrumbs(); showPanel(byId[id]);
}
// Enlaces del seguimiento: abre una región del mismo mapa global y señala
// los nodos reales y los caminos existentes entre ellos, sin inventar aristas.
function showExecutionLink(){
  var params = new URLSearchParams(location.hash.slice(1));
  var focus = params.get('focus');
  if (!focus) { showMain(); return; }
  var requested = Array.from(new Set([focus].concat(params.getAll('node'))));
  var ids = requested.filter(function(id){ return !!byId[id]; });
  if (!ids.length) {
    showMain();
    document.getElementById('panel').textContent = 'Este paso aún no aparece en esta versión del mapa. Regenera el mapa global y vuelve a abrir el enlace.';
    return;
  }
  var chosen = new Set(ids);
  ids.slice(1).forEach(function(target){
    var pending = [ids[0]], parent = new Map([[ids[0], null]]);
    for (var i=0; i<pending.length && !parent.has(target); i++){
      var source = pending[i];
      (incoming[source]||[]).concat(outgoing[source]||[]).forEach(function(edge){
        var next = edge.source === source ? edge.target : edge.source;
        if (!parent.has(next)) { parent.set(next, source); pending.push(next); }
      });
    }
    if (parent.has(target)) {
      for (var node=target; node!==null; node=parent.get(node)) chosen.add(node);
    }
  });
  var nearby = new Set(chosen);
  chosen.forEach(function(id){
    (incoming[id]||[]).concat(outgoing[id]||[]).forEach(function(e){ nearby.add(e.source); nearby.add(e.target); });
  });
  var center = byId[focus] ? focus : ids[0];
  var others = Array.from(nearby).filter(function(id){ return id!==center; });
  var radius = Math.max(260, others.length*24);
  var elements = [elemFor(byId[center],true,{x:0,y:0})];
  others.forEach(function(id,i){
    var angle=i/others.length*Math.PI*2;
    elements.push(elemFor(byId[id],false,{x:Math.cos(angle)*radius,y:Math.sin(angle)*radius}));
  });
  DATA.edges.filter(function(e){ return nearby.has(e.source)&&nearby.has(e.target); })
    .forEach(function(e){ elements.push(edgeElem(e)); });
  current=center; trail=[center];
  initCy(elements,true); renderCrumbs(); showPanel(byId[center]);
  cy.nodes().forEach(function(node){
    node.style('opacity',chosen.has(node.id())?1:0.22);
    if (chosen.has(node.id())) node.style({'border-width':5,'border-color':'#2563eb'});
  });
  cy.edges().forEach(function(edge){
    var selected=chosen.has(edge.source().id())&&chosen.has(edge.target().id());
    edge.style({'opacity':selected?1:0.12,'width':selected?4:1});
  });
  var missing=requested.filter(function(id){return !byId[id];});
  if (missing.length) {
    var notice=document.createElement('p');
    notice.textContent='El mapa aún no contiene: '+missing.join(', ')+'. Regenera el mapa para incluirlos.';
    document.getElementById('panel').appendChild(notice);
  }
}
function renderCrumbs(){
  var el = document.getElementById('crumbs'); el.innerHTML = '';
  var home = document.createElement('button'); home.className='crumb'; home.textContent='Mapa general';
  home.onclick = function(){ showMain(); }; el.appendChild(home);
  trail.forEach(function(id,i){
    var b = document.createElement('button'); b.className = 'crumb' + (i===trail.length-1?' on':'');
    b.textContent = byId[id] ? byId[id].label : id;
    b.onclick = (function(idx){ return function(){ trail = trail.slice(0, idx+1); showFocus(trail[idx]); }; })(i);
    el.appendChild(b);
  });
}
function linkList(title, list, otherKey){
  if (!list.length) return '';
  var h = '<h3>' + title + ' (' + list.length + ')</h3>';
  list.forEach(function(e, i){
    var other = byId[e[otherKey]];
    h += '<button type="button" class="linkbtn" data-go="' + other.id + '"><b>' + esc(other.label) + '</b> <small>' + esc(e.label) + ' · ' + (TYPE_LABEL[other.type]||other.type) + '</small></button>';
  });
  return h;
}
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function showPanel(node){
  if (!node) return;
  var ins = incoming[node.id]||[], outs = outgoing[node.id]||[];
  var h = '<span class="badge" style="background:' + (COLORS[node.type]||'#64748b') + '">' + (TYPE_LABEL[node.type]||node.type) + '</span>';
  h += '<h2>' + esc(node.label) + '</h2>';
  if (node.path) h += '<p class="path">' + esc(node.path) + '</p>';
  h += '<p class="desc">' + esc(node.desc) + '</p>';
  h += '<button type="button" id="btnVerMas">' + viewLabel(node.type) + '</button>';
  h += linkList('Recibe / depende de', ins, 'source');
  h += linkList('Envía / alimenta a', outs, 'target');
  var panel = document.getElementById('panel'); panel.innerHTML = h;
  panel.querySelectorAll('[data-go]').forEach(function(btn){
    btn.addEventListener('click', function(){ navigate(btn.getAttribute('data-go')); });
  });
  var verMas = panel.querySelector('#btnVerMas');
  if (verMas) verMas.addEventListener('click', function(){ openViewer(node); });
}
function rewriteLinks(html, nodePath){
  var dir = String(nodePath || '').split('/').slice(0, -1).join('/') + '/';
  try {
    var base = new URL(dir, location.href);
    return html.replace(/(href|src)="([^"]+)"/g, function(m, attr, url){
      if (url.indexOf('http') === 0 || url.indexOf('data:') === 0 || url.charAt(0) === '#' || url.indexOf('//') === 0) return m;
      try { return attr + '="' + new URL(url, base).href + '"'; } catch (e) { return m; }
    });
  } catch (e) { return html; }
}
function viewLabel(type){
  return {motor:'Ver fichero',config:'Ver fichero',schema:'Ver fichero',file:'Ver fichero',filetype:'Ver fichero',code:'Ver fichero',media:'Ver fichero',
    method:'Ver método',command:'Ver comando',phase:'Ver fase',check:'Ver comprobación',decision:'Ver decisión',backlog:'Ver tarea',intent:'Ver intent'}[type] || 'Ver más';
}
function isMediaNode(node){
  return ['.png','.jpg','.jpeg','.gif','.webm','.mp4'].indexOf(node.ext || '') >= 0;
}
var hoverNode = null, hoverHideTimer = null;
function humanDesc(node){
  var generic = {
    motor:'Es el programa que manda en todo esto: guarda la historia de cada intent, comprueba que todo está en orden y reconstruye el estado actual.',
    config:'Es un fichero de ajustes del motor: no hace el trabajo, pero dice cómo hay que hacerlo.',
    schema:'Es un molde: sirve para comprobar que un fichero tiene la forma correcta y no le falta nada.',
    method:'Es un paso interno del motor, como una receta dentro de la cocina: hace una parte pequeña del trabajo.',
    command:'Es una orden que se escribe en la terminal para pedirle algo al motor (crear, comprobar, avanzar…).',
    phase:'Es una etapa del camino de un intent: el trabajo va pasando por ellas en orden, sin saltarse ninguna.',
    intent:'Es uno de los proyectos en marcha: su objetivo, su historia y todo lo que se ha decidido sobre él.',
    file:'Es un documento de un intent: guarda una parte de su trabajo (qué se pidió, qué se decidió, qué se comprobó…).',
    filetype:'Es el tipo de documento que se repite en todos los intents, siempre con el mismo papel.',
    decision:'Es una pregunta registrada y su respuesta: deja por escrito qué se decidió.',
    backlog:'Es una tarea pendiente de hacer dentro de un intent, con la explicación de qué hay que construir.',
    check:'Es una comprobación obligatoria al terminar una fase: hay que demostrarla con evidencia real para poder avanzar.',
    code:'Es código del proyecto de verdad (fuera del motor) al que apunta la evidencia de un intent.',
    media:'Es una imagen o vídeo de prueba: la foto de cómo se veía algo en un momento dado.'
  };
  var t = String(node.desc || '').trim();
  if (!t || t.indexOf('Función interna del motor') === 0 || t.indexOf('Fichero habitual') === 0) return generic[node.type] || 'Una pieza del mapa.';
  if (t.length > 300) t = t.slice(0, 297).trim() + '…';
  return t;
}
function hideHoverOpen(){
  document.getElementById('hoverOpen').style.display = 'none';
  document.getElementById('hoverTip').style.display = 'none';
}
document.getElementById('hoverOpen').addEventListener('mouseenter', function(){ clearTimeout(hoverHideTimer); });
document.getElementById('hoverOpen').addEventListener('mouseleave', hideHoverOpen);
document.getElementById('hoverOpen').addEventListener('click', function(){
  if (hoverNode) { openViewer(hoverNode); hideHoverOpen(); }
});
function openViewer(node){
  document.getElementById('viewerTitle').textContent = node.label + ' — ' + node.path;
  var body = document.getElementById('viewerBody');
  if (node.md) {
    var rendered = window.marked && marked.parse ? marked.parse(node.md) : '<pre>' + esc(node.md) + '</pre>';
    body.innerHTML = rewriteLinks(rendered, node.path);
  } else if (node.content) {
    var text = node.content;
    if (node.ext === '.json') { try { text = JSON.stringify(JSON.parse(text), null, 2); } catch (e) {} }
    body.innerHTML = '<pre><code>' + esc(text) + '</code></pre>';
  } else if (node.snippet) {
    body.innerHTML = '<pre><code>' + esc(node.snippet) + '</code></pre>';
  } else if (node.detail) {
    body.innerHTML = '<pre><code>' + esc(node.detail) + '</code></pre>';
  } else if (node.type === 'filetype') {
    var instances = (incoming[node.id] || []).map(function(e){ return byId[e.source]; }).filter(Boolean);
    body.innerHTML = '<p>' + esc(node.desc) + '</p><h3>Instancias en los intents (' + instances.length + ')</h3><ul>' +
      instances.map(function(n){ return '<li>' + esc(n.path || n.label) + '</li>'; }).join('') + '</ul>';
  } else if (isMediaNode(node)) {
    var url = new URL(node.path, location.href).href;
    body.innerHTML = (node.ext === '.webm' || node.ext === '.mp4')
      ? '<video controls style="max-width:100%" src="' + esc(url) + '"></video>'
      : '<img alt="" src="' + esc(url) + '">';
  } else return;
  document.getElementById('viewer').style.display = 'flex';
}
function closeViewer(){ document.getElementById('viewer').style.display = 'none'; }
document.getElementById('viewerClose').addEventListener('click', closeViewer);
document.getElementById('viewer').addEventListener('click', function(ev){ if (ev.target.id === 'viewer') closeViewer(); });
document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape') closeViewer(); });
var legend = document.getElementById('legend');
Object.keys(TYPE_LABEL).forEach(function(t){
  var s = document.createElement('span'); s.className='chip';
  s.innerHTML = '<span class="dot" style="background:' + COLORS[t] + '"></span>' + TYPE_LABEL[t];
  legend.appendChild(s);
});
var datalist = document.getElementById('options');
var labelToId = {};
DATA.nodes.forEach(function(n){
  var o = document.createElement('option'); o.value = n.label; o.dataset.id = n.id; o.textContent = (TYPE_LABEL[n.type]||n.type) + ' · ' + n.id;
  datalist.appendChild(o); labelToId[n.label] = n.id;
});
document.getElementById('search').addEventListener('change', function(ev){
  var id = labelToId[ev.target.value]; if (id) navigate(id);
});
document.getElementById('btnMap').addEventListener('click', function(){ showMain(); });
document.getElementById('btnBack').addEventListener('click', function(){
  if (trail.length > 1) { trail.pop(); showFocus(trail[trail.length-1]); }
  else showMain();
});
document.getElementById('btnFit').addEventListener('click', function(){ if (cy) cy.fit(); });
function zoomBy(factor){
  if (!cy) return;
  var box = document.getElementById('cy').getBoundingClientRect();
  cy.zoom({ level: Math.min(4, Math.max(0.06, cy.zoom() * factor)), renderedPosition: { x: box.width / 2, y: box.height / 2 } });
}
document.getElementById('btnZoomIn').addEventListener('click', function(){ zoomBy(1.3); });
document.getElementById('btnZoomOut').addEventListener('click', function(){ zoomBy(1 / 1.3); });
document.addEventListener('keydown', function(ev){
  if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
  if (ev.key === '+' || ev.key === '=') zoomBy(1.3);
  else if (ev.key === '-' || ev.key === '_') zoomBy(1 / 1.3);
});
document.getElementById('btnPanel').addEventListener('click', function(ev){
  var aside = document.querySelector('aside');
  var hidden = aside.style.display === 'none';
  aside.style.display = hidden ? '' : 'none';
  ev.currentTarget.textContent = hidden ? 'Ocultar panel' : 'Mostrar panel';
  setTimeout(function(){ if (cy) { cy.resize(); cy.fit(); } }, 60);
});
document.getElementById('btnLegend').addEventListener('click', function(ev){
  var legendEl = document.getElementById('legend');
  var hidden = legendEl.style.display === 'none';
  legendEl.style.display = hidden ? '' : 'none';
  ev.currentTarget.textContent = hidden ? 'Ocultar leyenda' : 'Mostrar leyenda';
});
document.getElementById('btnFull').addEventListener('click', function(){
  if (document.fullscreenElement) document.exitFullscreen();
  else document.getElementById('cy').requestFullscreen().catch(function(){});
});
document.addEventListener('fullscreenchange', function(){ setTimeout(function(){ if (cy) cy.resize(); }, 80); });
document.getElementById('btnJson').addEventListener('click', function(){
  var blob = new Blob([JSON.stringify(DATA,null,2)], {type:'application/json'});
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mapa-datos.json'; a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 500);
});
window.addEventListener('hashchange', showExecutionLink);
showExecutionLink();
</script></body></html>`;

const generatedLabel = new Date(graph.generatedAt).toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'short' });
const finalHtml = html
  .replace('__CYTO__', () => cytoscapeSrc)
  .replace('__MARKED__', () => markedSrc)
  .replace('__GRAPH_JSON__', () => JSON.stringify(graph).replace(/</g, '\\u003c'))
  .replace('__GENERATED_AT__', () => generatedLabel);
await writeFile(outputFile, finalHtml);
await writeFile(publicOutputFile, finalHtml);
console.log('Mapa generado: ' + outputFile + ' (' + graph.nodes.length + ' globos, ' + graph.edges.length + ' vínculos).');
console.log('Mapa servido en el dashboard: ' + publicOutputFile);

