import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readExecution, executionView } from './execution-view.mjs';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const intentsDirectory = path.resolve(projectDirectory, '../spaces/default/intents');
const lifecycleFile = path.resolve(projectDirectory, '../spaces/default/memory/phases/intent-lifecycle.json');
const outputFile = path.resolve(projectDirectory, 'public/intents.json');
const publicIntentsDirectory = path.resolve(projectDirectory, 'public/intents');
const publicEvidenceDirectory = path.resolve(projectDirectory, 'public/evidence');
const repositoryDirectory = path.resolve(projectDirectory, '../..');
const sqlScriptsDirectory = path.resolve(repositoryDirectory, '../ideal-casa-database/scripts');
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const videoExtensions = new Set(['.webm', '.mp4']);
const evidenceCategory = (file) => {
  const name = file.toLocaleLowerCase();
  if (name.includes('admin')) return 'Admin';
  if (name.includes('front')) return 'Frontal Ionic';
  if (name.includes('web')) return 'Web';
  if (name.includes('database') || name.includes('telefonos')) return 'Base de datos';
  if (name.includes('endpoint')) return 'Endpoint';
  return 'Verificación general';
};
const areaNames = [
  ['Frontal2', /frontal2|angular native/i],
  ['Front', /`front`|front \//i],
  ['Web', /`web`|web pública|web p/i],
  ['Admin', /`admin`|administración/i],
  ['Back', /`back`|backend/i],
  ['AI-DLC', /ai-dlc|aidlc/i],
  ['Angular', /angular/i],
];
const lifecycle = JSON.parse(await readFile(lifecycleFile, 'utf8'));
const sourceDirectories = ['admin', 'back', 'front', 'frontal2', 'web']
  .map((directory) => path.join(repositoryDirectory, directory));
const detailSections = [
  ['intention', [/^intenci[oó]n$/, /^objetivo$/]],
  ['context', [/^contexto/]],
  ['result', [/^resultado esperado/]],
  ['scope', [/^alcance/]],
  ['acceptance', [/^criterios de aceptaci[oó]n$/]],
  ['openQuestions', [/^preguntas pendientes$/, /^aspectos a concretar$/]],
  ['stakeholders', [/^responsables y participantes$/]],
];

const normalizedHeading = (heading) => heading
  .replace(/^\d+[.)]\s*/, '')
  .replace(/\*\*/g, '')
  .trim()
  .toLocaleLowerCase();

const extractSections = (content) => {
  const headings = [...content.matchAll(/^##\s+(.+)\s*$/gm)];
  return headings.map((match, index) => ({
    heading: normalizedHeading(match[1]),
    content: content.slice(match.index + match[0].length, headings[index + 1]?.index ?? content.length).trim(),
  }));
};

const extractDetailSections = (content) => {
  const sections = extractSections(content);
  const details = Object.fromEntries(detailSections.map(([key, aliases]) => {
    const section = sections.find(({ heading }) => aliases.some((pattern) => pattern.test(heading)));
    return [key, section?.content ?? ''];
  }));
  return details;
};

const isRecordedModel = (model) => typeof model === 'string' && model.trim() !== '' &&
  !/^(?:no disponible|no registrado|unknown|none|null|n\/a)$/i.test(model.trim());

const humanizeFilename = (file) => path.basename(file, path.extname(file))
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase());

const extractPhaseTransactions = (content) => {
  const transactions = [...content.matchAll(
    /####\s+Transición de fase[\s\S]*?- De:\s*`?([A-Z_]+)`?[\s\S]*?- A:\s*`?([A-Z_]+)`?/g,
  )].map((match) => ({
    from: match[1],
    to: match[2],
    timestamp: 'Registrada en audit.md',
    questions: [],
  }));

  for (const line of content.split(/\r?\n/)) {
    if (!line.trimStart().startsWith('|')) continue;
    const cells = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim().replace(/`/g, ''));
    if (cells.length < 4 || /fase anterior/i.test(cells[0]) || /^[-:\s]+$/.test(cells[0])) {
      continue;
    }
    if (!/^(?:—|-|[A-Z_]+)$/.test(cells[0]) || !/^[A-Z_]+$/.test(cells[1])) continue;
    transactions.push({
      from: cells[0],
      to: cells[1],
      timestamp: cells[3] || 'Fecha no registrada',
      questions: [],
    });
  }

  const uniqueTransactionsByPhase = new Map();
  for (const transaction of transactions) {
    const key = `${transaction.from}|${transaction.to}`;
    const current = uniqueTransactionsByPhase.get(key);
    const hasTimestamp = Number.isFinite(Date.parse(transaction.timestamp));
    const currentHasTimestamp = current && Number.isFinite(Date.parse(current.timestamp));
    if (!current || (hasTimestamp && !currentHasTimestamp)) {
      uniqueTransactionsByPhase.set(key, transaction);
    }
  }
  const uniqueTransactions = [...uniqueTransactionsByPhase.values()];

  return uniqueTransactions.sort((left, right) => {
    const leftTime = Date.parse(left.timestamp.replace(' ', 'T'));
    const rightTime = Date.parse(right.timestamp.replace(' ', 'T'));
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) return leftTime - rightTime;
    return 0;
  });
};

const mergeRuntimeTransitions = (transactions, events) => {
  const merged = [...transactions];
  for (const event of events) {
    if (event.event === 'intent.opened') {
      if (event.phase) merged.push({ from: '—', to: event.phase, timestamp: event.timestamp ?? 'Fecha no registrada', questions: [] });
    } else if (event.event === 'phase.transitioned' && event.fromPhase && event.toPhase) {
      merged.push({ from: event.fromPhase, to: event.toPhase, timestamp: event.timestamp ?? 'Fecha no registrada', questions: [] });
    }
  }
  const unique = new Map();
  for (const transaction of merged) {
    const key = transaction.from + '|' + transaction.to;
    const current = unique.get(key);
    if (!current || (Number.isFinite(Date.parse(transaction.timestamp)) && !Number.isFinite(Date.parse(current.timestamp)))) {
      unique.set(key, transaction);
    }
  }
  return [...unique.values()].sort((left, right) => {
    const leftTime = Date.parse(left.timestamp.replace(' ', 'T'));
    const rightTime = Date.parse(right.timestamp.replace(' ', 'T'));
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) return leftTime - rightTime;
    return 0;
  });
};

const extractCurrentPhase = (auditContent, transactions) => {
  // The transition log is the event history; a phase heading can lag behind it.
  const latestTransition = transactions.at(-1)?.to;
  if (latestTransition && lifecycle.phases.some((phase) => phase.id === latestTransition)) {
    return latestTransition;
  }
  const phaseHeadings = [...auditContent.matchAll(/\*\*([A-Z_]+)\*\*\s+[—-]\s+Iniciad[oa]/gi)];
  const latestHeading = phaseHeadings.at(-1)?.[1]?.toLocaleUpperCase();
  if (latestHeading && lifecycle.phases.some((phase) => phase.id === latestHeading)) {
    return latestHeading;
  }
  return transactions.at(-1)?.to ?? 'Documentado';
};

const readRuntimeEvents = async (file) => {
  try {
  const content = await readFile(file, 'utf8');
  return content
    .split(/\r?\n/)
    .map((line, index) => {
      if (!line.trim()) return null;
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Evento runtime inválido en ${file}:${index + 1}`, { cause: error });
      }
    })
    .filter(Boolean);
  } catch (error) {
  if (error.code === 'ENOENT') return [];
  throw error;
  }
};

const readJsonFile = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`JSON inválido en ${file}`, { cause: error });
  }
};

const extractTiming = (events, phaseTransactions = []) => {
  const recordedTransitions = phaseTransactions
    .filter((item) => Number.isFinite(Date.parse(item.timestamp)))
    .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  if (events.length === 0 && recordedTransitions.length === 0) return null;

  const intentOpened = events.find((event) => event.event === 'intent.opened');
  const intentCompleted = [...events].reverse().find((event) => event.event === 'intent.completed');
  const phaseTimings = new Map();
  for (const event of events) {
    if (event.event === 'intent.opened' && event.phase) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: event.timestamp ?? null, endedAt: null };
      phaseTimings.set(event.phase, { ...current, model: isRecordedModel(event.model) ? event.model : current.model ?? null });
    }
    if (event.event === 'phase.transitioned' && event.fromPhase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.fromPhase) ?? { phase: event.fromPhase, startedAt: null, endedAt: event.timestamp ?? null };
      phaseTimings.set(event.fromPhase, { ...current, model: event.model });
    }
    if (event.event === 'intent.completed' && event.phase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, endedAt: event.timestamp ?? null };
      phaseTimings.set(event.phase, { ...current, model: event.model });
    }
    if (event.event === 'model.changed' && event.phase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, endedAt: null };
      phaseTimings.set(event.phase, { ...current, model: event.model });
    }
    if (event.event === 'phase.entered' && event.phase) {
      phaseTimings.set(event.phase, {
        phase: event.phase, startedAt: event.timestamp, endedAt: null, durationMs: null,
        modelDurationMs: null, toolsDurationMs: null, humanDurationMs: null,
        estimated: true, model: isRecordedModel(event.model) ? event.model : null,
      });
    }
    if (event.event === 'phase.exited' && event.phase) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, model: null };
      phaseTimings.set(event.phase, {
        ...current, endedAt: event.timestamp,
        durationMs: event.durationMs ?? current.durationMs,
        modelDurationMs: event.modelDurationMs ?? current.modelDurationMs,
        toolsDurationMs: event.toolsDurationMs ?? current.toolsDurationMs,
        humanDurationMs: event.humanDurationMs ?? current.humanDurationMs,
        estimated: event.estimated ?? true, model: isRecordedModel(event.model) ? event.model : current.model ?? null,
      });
    }
  }

  // Audit transition timestamps support elapsed wall-clock intervals, not active work time.
  if (recordedTransitions.length > 0) {
    const starts = new Map(recordedTransitions.map((transition) => [transition.to, transition.timestamp]));
    if (!starts.has('DISCOVERY') && intentOpened?.timestamp) starts.set('DISCOVERY', intentOpened.timestamp);
    const ordered = lifecycle.phases
      .filter((phase) => starts.has(phase.id))
      .map((phase) => ({ phase: phase.id, startedAt: starts.get(phase.id) }))
      .sort((left, right) => Date.parse(left.startedAt) - Date.parse(right.startedAt));
    for (let index = 0; index < ordered.length; index += 1) {
      const current = ordered[index];
      const next = ordered[index + 1];
      const endedAt = next?.startedAt ?? null;
      const durationMs = Math.max(0, Date.parse(endedAt ?? new Date().toISOString()) - Date.parse(current.startedAt));
      const existing = phaseTimings.get(current.phase) ?? {};
      phaseTimings.set(current.phase, {
        ...existing, phase: current.phase, startedAt: current.startedAt, endedAt, durationMs,
        modelDurationMs: existing.modelDurationMs ?? null,
        toolsDurationMs: existing.toolsDurationMs ?? null,
        humanDurationMs: existing.humanDurationMs ?? null,
        estimated: true, model: existing.model ?? null,
      });
    }
  }

  return {
    startedAt: intentOpened?.timestamp ?? recordedTransitions[0]?.timestamp ?? null,
    endedAt: intentCompleted?.timestamp ?? null,
    totalDurationMs: intentCompleted?.durationMs ?? (intentOpened?.timestamp
      ? Math.max(0, Date.now() - Date.parse(intentOpened.timestamp))
      : null),
    estimated: intentCompleted?.estimated ?? true,
    models: [...new Set(events.map((event) => event.model).filter(isRecordedModel))],
    modelChanges: events.filter((event) => event.event === 'model.changed').map((event) => ({
      timestamp: event.timestamp, from: event.previousModel ?? null, to: event.model ?? null,
    })),
    phases: lifecycle.phases.map((phase) => phaseTimings.get(phase.id)).filter(Boolean),
    basis: recordedTransitions.length > 0
      ? 'Duraciones transcurridas entre marcas de tiempo de Audit; incluyen esperas y no representan tiempo activo de persona, modelo o herramientas.'
      : 'Tiempos de eventos runtime; los campos sin evento se muestran como no disponibles.',
  };
};

const analyzeSqlScripts = async () => {
  let entries;
  try {
    entries = await readdir(sqlScriptsDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'NO_DISPONIBLE', files: [], findings: [] };
    throw error;
  }

  const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.sql'));
  if (files.length === 0) return { status: 'NO_DISPONIBLE', files: [], findings: [] };
  const findings = [];

  for (const entry of files) {
    const file = path.join(sqlScriptsDirectory, entry.name);
    const source = await readFile(file, 'utf8');
    const withoutComments = source.replace(/--[^\r\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const addFinding = (rule, line, message, absurd = false) =>
      findings.push({ rule, file: entry.name, line, message, absurd });

    for (const match of withoutComments.matchAll(/\bSELECT\s+\*/gi)) {
      addFinding('SQL-001', source.slice(0, match.index).split(/\r?\n/).length,
        'Considera enumerar las columnas para hacer explícito el contrato de la consulta.');
    }
    for (const match of withoutComments.matchAll(/\b(?:UPDATE\s+[\w"`]+[\s\S]*?SET|DELETE\s+FROM\s+[\w"`]+)([\s\S]*?)(?=;|$)/gi)) {
      if (!/\bWHERE\b/i.test(match[0])) {
        addFinding('SQL-002', source.slice(0, match.index).split(/\r?\n/).length,
          'Revisa esta modificación sin WHERE; si afecta toda la tabla es intencional, documenta el motivo.');
      }
    }
    for (const match of withoutComments.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\w"`]+\s*\(([\s\S]*?)\)\s*;/gi)) {
      if (!/\bPRIMARY\s+KEY\b/i.test(match[1])) {
        addFinding('SQL-003', source.slice(0, match.index).split(/\r?\n/).length,
          'Comprueba si la tabla necesita una clave primaria para identificar cada fila.');
      }
    }


  }

  return {
    status: 'ANALIZADO',
    files: files.map((entry) => entry.name).sort(),
    findings,
  };
};

const extractConversation = (events) => events
  .filter((event) => event.event === 'conversation.message' || event.question || event.answer)
  .flatMap((event) => {
    const timestamp = event.timestamp ?? 'Fecha no registrada';
    const messages = [];
    if (event.event === 'conversation.message' && event.content) {
      messages.push({
        type: event.actor === 'user' ? 'Mensaje' : 'Respuesta',
        label: event.actor === 'user' ? 'Usuario' : 'Asistente',
        timestamp,
        content: event.content,
      });
      return messages;
    }
    if (event.question) {
      messages.push({ type: 'Respuesta', label: 'Pregunta del asistente', timestamp, content: event.question });
    }
    if (event.answer) {
      messages.push({ type: 'Mensaje', label: 'Respuesta del usuario', timestamp, content: event.answer });
    }
    return messages;
  });

const technicalConsistency = (qualityReview, auditContent, complexity) => {
  if (!qualityReview) {
    return { status: 'NO_DISPONIBLE', issues: ['Falta quality-review.json'] };
  }

  const issues = [];
  const reviewSummary = qualityReview.summary;
  if (reviewSummary) {
    for (const key of ['total', 'high', 'attention']) {
      if (typeof reviewSummary[key] === 'number' && reviewSummary[key] !== complexity.summary[key]) {
        issues.push(`summary.${key}: esperado ${complexity.summary[key]}, recibido ${reviewSummary[key]}`);
      }
    }
  }

  const auditFunctionCount = auditContent.match(/(\d+)\s+funciones\s+analizadas/i)?.[1];
  if (auditFunctionCount && Number(auditFunctionCount) !== complexity.summary.total) {
    issues.push(`audit.functions: esperado ${complexity.summary.total}, recibido ${auditFunctionCount}`);
  }

  return {
    status: issues.length === 0 ? 'OK' : 'ATENCION',
    issues,
  };
};

const FLOW_EVENT_META = {
  'intent.opened': { type: 'start', label: 'Intent abierto' },
  'intent.adopted': { type: 'start', label: 'Intent adoptado' },
  'intent.completed': { type: 'end', label: 'Intent completado' },
  'intent.blocked': { type: 'block', label: 'Intent bloqueado' },
  'intent.resumed': { type: 'start', label: 'Intent reanudado' },
  'phase.entered': { type: 'phase', label: 'Fase entrada' },
  'phase.exited': { type: 'phase', label: 'Fase salida' },
  'phase.transitioned': { type: 'phase', label: 'Transición' },
  'gate.checked': { type: 'gate', label: 'Check' },
  'approval.granted': { type: 'approval', label: 'Aprobación' },
  'approval.consumed': { type: 'approval', label: 'Aprobación consumida' },
  'decision.opened': { type: 'decision', label: 'Decisión' },
  'decision.resolved': { type: 'decision', label: 'Decisión resuelta' },
  'model.changed': { type: 'model', label: 'Modelo' },
  'conversation.message': { type: 'message', label: 'Mensaje' },
};

// Proyecciones que el motor escribe realmente en la carpeta del intent. Solo se
// dibujan si el fichero existe: no se inventa ningún artefacto.
const FLOW_ENGINE_FILES = [
  ['intent.md', 'intención documentada'],
  ['runtime-events.jsonl', 'registro firmado de eventos'],
  ['intent-state.json', 'proyección de fase y secuencia'],
  ['checklist-fase-actual.json', 'estado de los checks de fase'],
  ['decisions.json', 'proyección de decisiones'],
  ['audit.md', 'auditoría narrada desde los eventos'],
  ['traceability.json', 'criterios y evidencias'],
  ['backlog.json', 'unidades de trabajo'],
  ['quality-review.json', 'revisión técnica'],
  ['risk-report.md', 'riesgos del intent'],
];

const redactFlowText = (text) =>
  String(text ?? '')
    .replace(/token(?:=|\\u0026|&)[^\s&'"\\]+/gi, 'token=[REDACTED]')
    .slice(0, 240);

const shortenFlowLabel = (text) => (text.length > 72 ? text.slice(0, 71) + '…' : text);

// Espejo de COMMAND_WRITES en generate-map.mjs (líneas 219-236): qué escribe
// realmente cada comando del motor. No se añade ningún fichero inventado.
const FLOW_COMMAND_WRITES = {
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

const FLOW_EVENT_COMMAND = {
  'intent.opened': 'init',
  'intent.adopted': 'adopt',
  'conversation.message': 'record-message',
  'decision.opened': 'decision',
  'decision.resolved': 'decision',
  'phase.entered': 'init',
  'phase.exited': 'sync',
  'phase.transitioned': 'transition',
  'gate.checked': 'check',
  'approval.granted': 'approve',
  'approval.consumed': 'authorize-action',
  'intent.blocked': 'block',
  'intent.resumed': 'resume',
  'intent.completed': 'complete',
  'model.changed': 'model',
};

const FLOW_STATE_EVENTS = new Set([
  'intent.opened', 'intent.adopted', 'phase.entered', 'phase.transitioned',
  'intent.blocked', 'intent.resumed', 'intent.completed',
]);

const flowActor = (actor) => /user|usuario/i.test(String(actor ?? '')) ? 'El usuario' : 'El motor';

// Cada frase se deriva del evento firmado y de los ficheros que el comando
// correspondiente escribe según el motor. Nunca se inventa una acción.
const narrateFlowEvent = (event, documents) => {
  const command = FLOW_EVENT_COMMAND[event.event] ?? 'status';
  const written = (FLOW_COMMAND_WRITES[command] ?? []).filter((name) => documents.includes(name));
  const short = redactFlowText(event.content ?? event.question ?? event.resolution ?? '') || 'sin texto registrado';
  const actor = flowActor(event.actor);

  switch (event.event) {
    case 'intent.opened':
      return '`intent.md` está abriendo el intent en ' + (event.phase ?? 'la fase inicial') + '; `intent-engine.mjs` (init) firma `intent.opened` en `runtime-events.jsonl` y proyecta `intent-state.json`.';
    case 'intent.adopted':
      return '`intent.md` está siendo adoptado; `intent-engine.mjs` (adopt) está firmando el evento y sincroniza `intent-state.json`, `checklist-fase-actual.json` y `audit.md`.';
    case 'conversation.message':
      return actor + ' está escribiendo: "' + short + '"; `intent-engine.mjs` (record-message) lo está firmando en `runtime-events.jsonl` y se narra en `audit.md`.';
    case 'decision.opened':
      return '`intent.md` está planteando ' + event.decisionId + ' desde ' + String(event.source ?? 'el intent') + '; `intent-engine.mjs` (decision) lo está abriendo en `decisions.json`' + (event.requiresUser ? ' y espera la respuesta del usuario.' : '.');
    case 'decision.resolved':
      return actor + ' está resolviendo ' + event.decisionId + ': "' + short + '"; `intent-engine.mjs` (decision) está actualizando `decisions.json` y `audit.md`.';
    case 'phase.transitioned':
      return '`intent-engine.mjs` (transition) está consumiendo la aprobación ' + String(event.approvalId ?? 'vigente') + ' y está moviendo el intent de ' + event.fromPhase + ' a ' + event.toPhase + '; está actualizando `intent-state.json` y `checklist-fase-actual.json`.';
    case 'gate.checked':
      return '`intent-engine.mjs` (check) está diciendo: ' + event.checkId + ' = ' + event.status + ' con evidencia `' + String(event.evidence ?? 'sin evidencia') + '`; está actualizando `checklist-fase-actual.json`.';
    case 'approval.granted':
      return actor + ' está concediendo la aprobación ' + event.approvalId + ' para ' + event.action + ' → ' + event.target + '; `intent-engine.mjs` (approve) la está registrando en `runtime-events.jsonl`.';
    case 'approval.consumed':
      return '`intent-engine.mjs` (authorize-action) está consumiendo la aprobación ' + event.approvalId + '; ya no puede reutilizarse.';
    case 'intent.blocked':
      return actor + ' está bloqueando el intent en ' + String(event.phase ?? 'la fase actual') + ': "' + short + '"; `intent-engine.mjs` (block) está actualizando `intent-state.json`.';
    case 'intent.resumed':
      return '`intent-engine.mjs` (resume) está reanudando el intent en ' + String(event.phase ?? 'la fase actual') + ' consumiendo la aprobación ' + String(event.approvalId ?? 'de reanudación') + '.';
    case 'intent.completed':
      return '`intent-engine.mjs` (complete) está cerrando el intent en ' + String(event.phase ?? 'la última fase') + ' y consume la aprobación ' + String(event.approvalId ?? 'de cierre') + '.';
    case 'model.changed':
      return '`intent-engine.mjs` (model) está registrando el modelo `' + String(event.model ?? 'desconocido') + '` para la fase ' + String(event.phase ?? 'actual') + '.';
    case 'phase.entered':
    case 'phase.exited':
      return '`intent-engine.mjs` está registrando ' + (event.event === 'phase.entered' ? 'entrada' : 'salida') + ' en ' + event.phase + '.';
    default:
      return '`intent-engine.mjs` (' + command + ') está registrando ' + event.event + ' en `runtime-events.jsonl`' + (written.length ? ' y actualiza `' + written.join('`, `') + '`.' : '.');
  }
};

const narrateFlowEdge = (source, target, label) => {
  const from = source?.file ?? source?.label ?? '?';
  const to = target?.file ?? target?.label ?? '?';
  if (source?.type === 'engine' && target?.type === 'file') {
    return label === 'consulta'
      ? '`intent-engine.mjs` está consultando `' + to + '`.'
      : '`intent-engine.mjs` está escribiendo `' + to + '` (' + label + ').';
  }
  if (source?.type === 'file' && target?.type === 'engine') {
    return '`' + from + '` alimenta `intent-engine.mjs`: ' + label + '.';
  }
  if (source?.type === 'file' && target?.type === 'file') {
    return '`' + from + '` pasa a `' + to + '`: ' + label + '.';
  }
  if (target?.type === 'phase') {
    return 'En fase ' + (target.phase ?? to) + ' ocurre "' + (source?.label ?? from) + '".';
  }
  if (source?.type === 'phase') {
    return 'Desde ' + (source.phase ?? from) + ' se avanza a ' + (target?.phase ?? to) + '.';
  }
  return (source?.label ?? from) + ' → ' + (target?.label ?? to) + (label ? ' (' + label + ')' : '') + '.';
};

const narrateFlowWaiting = (engineState, phaseGates, decisions, pendingApprovals, eventCount) => {
  const phase = engineState?.phase ?? 'la fase documentada';
  const status = engineState?.status ?? 'ACTIVE';
  if (status === 'COMPLETED') {
    return 'El motor está cerrando el intent en ' + phase + '; está consumiendo la aprobación de cierre y actualizando `intent-state.json`.';
  }
  if (pendingApprovals?.length) {
    const approval = pendingApprovals[0];
    return 'En este momento el motor está esperando a que el usuario apruebe ' + approval.action + ' → ' + approval.target + '; la aprobación ' + approval.id + ' sigue vigente.';
  }
  const openDecision = (decisions?.items ?? []).find((item) => item.status === 'OPEN' && item.requiresUser);
  if (openDecision) {
    return 'En este momento, en fase ' + phase + ', el motor está esperando a que el usuario resuelva ' + openDecision.id + ': "' + redactFlowText(openDecision.question ?? '') + '".';
  }
  const pendingCheck = (phaseGates?.checks ?? []).find((check) => check.status !== 'PASS');
  if (pendingCheck) {
    const evidence = pendingCheck.evidence ? ' con evidencia `' + pendingCheck.evidence + '`' : ' sin evidencia registrada';
    return 'En este momento, en fase ' + phase + ', el motor está pendiente de la comprobación ' + pendingCheck.id + evidence + '.';
  }
  return 'En este momento el motor está trabajando en ' + phase + ', secuencia ' + (engineState?.sequence ?? eventCount) + ', esperando el siguiente evento real.';
};

const FLOW_ACTIVITY_LABELS = {
  'intent.opened': 'abriendo el intent',
  'intent.adopted': 'adoptando el intent',
  'conversation.message': 'registrando el mensaje',
  'decision.opened': 'abriendo la decisión',
  'decision.resolved': 'resolviendo la decisión',
  'phase.entered': 'entrando en fase',
  'phase.exited': 'saliendo de fase',
  'phase.transitioned': 'avanzando de fase',
  'gate.checked': 'comprobando un gate',
  'approval.granted': 'registrando la aprobación',
  'approval.consumed': 'consumiendo la aprobación',
  'intent.blocked': 'bloqueando el intent',
  'intent.resumed': 'reanudando el intent',
  'model.changed': 'registrando el modelo',
  'intent.completed': 'cerrando el intent',
};

// Estado de actividad en presente continuo: qué está haciendo el motor ahora.
const narrateFlowActivity = (event, engineState, pendingApprovals, decisions, phaseGates, documents) => {
  const phase = engineState?.phase ?? 'la fase documentada';
  const detailOf = (item) => item ? narrateFlowEvent(item, documents) : 'Todavía no hay eventos registrados por el motor.';
  if (engineState?.status === 'COMPLETED') {
    return {
      label: 'Intent cerrado en ' + phase + '.',
      detail: detailOf(event),
      phase,
      status: 'COMPLETED',
    };
  }
  if (pendingApprovals?.length) {
    const approval = pendingApprovals[0];
    return {
      label: 'Aprobación ' + approval.id + ' disponible para ' + approval.action + ' → ' + approval.target + '.',
      detail: approval.action + ' → ' + approval.target + ' · concedida por ' + approval.actor + ' · ' + approval.timestamp + '. ' + detailOf(event),
      phase,
      status: engineState?.status ?? 'ACTIVE',
    };
  }
  const openDecision = (decisions?.items ?? []).find((item) => item.status === 'OPEN');
  if (openDecision) {
    return {
      label: (openDecision.requiresUser ? 'Espera tu respuesta a ' : 'Está pendiente la decisión ') + openDecision.id + '.',
      detail: redactFlowText(openDecision.question ?? '') + '. ' + detailOf(event),
      phase,
      status: engineState?.status ?? 'ACTIVE',
    };
  }
  const pendingCheck = (phaseGates?.checks ?? []).find((check) => check.status !== 'PASS');
  if (pendingCheck) {
    return {
      label: '`checklist-fase-actual.json`: ' + pendingCheck.id + ' pendiente; `intent-engine.mjs` debe registrar su comprobación mediante `check`.',
      detail: pendingCheck.status + (pendingCheck.evidence ? ' · ' + pendingCheck.evidence : ' · sin evidencia registrada') + '. ' + detailOf(event),
      phase,
      status: engineState?.status ?? 'ACTIVE',
    };
  }
  return {
    label: 'Sin ejecución en curso confirmada; esperando el siguiente registro del motor.',
    detail: detailOf(event),
    phase,
    status: engineState?.status ?? 'ACTIVE',
  };
};

// Grafo acotado a un intent: cada nodo sale de un evento firmado real o de una
// proyección derivada por el motor. No se inventan eventos ni estados.
const buildIntentFlow = (events, engineState, phaseGates, decisions, traceability, documents, pendingApprovals) => {
  const nodes = [];
  const edges = [];
  const known = new Set();

  const addNode = (id, data) => {
    if (!known.has(id)) {
      known.add(id);
      nodes.push({ id, ...data });
    }
    return id;
  };
  const addEdge = (source, target, label = '') => {
    if (source && target && source !== target) edges.push({ source, target, label });
  };
  const addFile = (file, from, label) => {
    const clean = String(file ?? '').replace(/^file:/, '');
    if (!clean) return;
    const name = path.posix.basename(clean);
    const id = 'f:' + name;
    addNode(id, {
      label: name, type: 'file', file: name, detail: clean,
      narration: '`' + name + '` aparece como evidencia/vínculo del intent: ' + clean + '.',
    });
    if (from) addEdge(from, id, label);
  };

  for (const phase of lifecycle.phases) {
    addNode('phase:' + phase.id, {
      label: phase.id, type: 'phase', phase: phase.id, detail: phase.description ?? '',
      narration: '`intent-engine.mjs` gobierna la fase ' + phase.id + ' y valida sus comprobaciones antes de avanzar.',
    });
  }
  for (let index = 1; index < lifecycle.phases.length; index++) {
    addEdge('phase:' + lifecycle.phases[index - 1].id, 'phase:' + lifecycle.phases[index].id, 'siguiente');
  }

  const engineId = 'engine:intent-engine.mjs';
  addNode(engineId, {
    label: 'intent-engine.mjs',
    type: 'engine',
    file: 'aidlc/engine/intent-engine.mjs',
    detail: 'Motor AI-DLC: lee intent.md, reduce runtime-events.jsonl y escribe las proyecciones.',
    narration: '`intent-engine.mjs` está gobernando este intent: consulta `intent.md`, reduce `runtime-events.jsonl` y escribe las proyecciones.',
  });
  if (documents.includes('intent.md')) addEdge(engineId, 'f:intent.md', 'consulta');

  let previous = null;
  let currentId = null;
  events.forEach((event, index) => {
    const meta = FLOW_EVENT_META[event.event] ?? { type: 'event', label: event.event };
    const id = 'e:' + index;
    let raw = meta.label;
    if (event.event === 'gate.checked') raw = `${event.checkId} · ${event.status}`;
    else if (event.event === 'phase.transitioned') raw = `${event.fromPhase} → ${event.toPhase}`;
    else if (event.event === 'decision.opened') raw = `${event.decisionId} · abierta`;
    else if (event.event === 'decision.resolved') raw = `${event.decisionId} · resuelta`;
    else if (event.event === 'conversation.message') {
      raw = `${event.actor === 'user' ? 'Usuario' : 'Asistente'}: ${redactFlowText(event.content)}`;
    } else if (event.phase) raw = `${meta.label} · ${event.phase}`;

    const detail = [
      event.content && redactFlowText(event.content),
      event.question && redactFlowText(event.question),
      event.resolution && redactFlowText(event.resolution),
      event.reason && redactFlowText(event.reason),
      event.evidence && 'evidencia: ' + event.evidence,
      event.model && 'modelo: ' + event.model,
    ].filter(Boolean).join(' · ');

    addNode(id, {
      label: shortenFlowLabel(raw),
      type: meta.type,
      time: event.timestamp ?? null,
      phase: event.phase ?? event.toPhase ?? null,
      status: event.status ?? null,
      sequence: index + 1,
      detail,
      narration: narrateFlowEvent(event, documents),
    });
    if (previous) addEdge(previous, id, event.event);
    previous = id;

    const phaseId = event.phase ?? event.toPhase ?? event.fromPhase;
    if (phaseId && lifecycle.phases.some((phase) => phase.id === phaseId)) {
      addEdge(id, 'phase:' + phaseId, 'fase');
    }
    addFile(event.evidence, id, 'evidencia');
  });

  const gatesPhase = phaseGates?.phase ?? engineState?.phase ?? lifecycle.phases[0]?.id;
  for (const check of phaseGates?.checks ?? []) {
    const id = 'g:' + check.id;
    addNode(id, {
      label: check.id,
      type: 'gate',
      phase: gatesPhase,
      status: check.status,
      detail: check.description ?? (check.evidence ? 'Evidencia: ' + check.evidence : ''),
      narration: '`intent-engine.mjs` (check) está evaluando ' + check.id + ' en fase ' + gatesPhase + ': ' + check.status + (check.evidence ? ' con evidencia `' + check.evidence + '`' : ' sin evidencia registrada') + '.',
    });
    if (gatesPhase) addEdge(id, 'phase:' + gatesPhase, 'comprueba');
    addFile(check.evidence, id, 'evidencia');
  }

  for (const item of decisions?.items ?? []) {
    const id = 'd:' + item.id;
    addNode(id, {
      label: item.id, type: 'decision', status: item.status,
      detail: redactFlowText(item.question ?? ''),
      narration: item.status === 'OPEN'
        ? '`intent.md` dejó abierta ' + item.id + '; `intent-engine.mjs` espera la respuesta' + (item.requiresUser ? ' del usuario' : '') + ': "' + redactFlowText(item.question ?? '') + '".'
        : '`intent-engine.mjs` resolvió ' + item.id + ': "' + redactFlowText(item.resolution ?? '') + '".',
    });
    const sourceIndex = events.findIndex((event) => event.decisionId === item.id);
    if (sourceIndex >= 0) addEdge('e:' + sourceIndex, id, 'registra');
  }

  const engineFiles = new Map();
  for (const [name, detail] of FLOW_ENGINE_FILES) {
    if (!documents.includes(name)) continue;
    const id = 'f:' + name;
    addNode(id, {
      label: name, type: 'file', file: name, detail,
      narration: '`' + name + '` está en la carpeta del intent: ' + detail + '.',
    });
    engineFiles.set(name, id);
  }

  const writtenFiles = new Set(Object.values(FLOW_COMMAND_WRITES).flat());
  for (const name of writtenFiles) {
    const target = engineFiles.get(name);
    if (target) addEdge(engineId, target, 'escribe');
  }
  const runtimeLog = engineFiles.get('runtime-events.jsonl');
  if (runtimeLog) addEdge(runtimeLog, engineId, 'reduceState lee');

  const eventLog = engineFiles.get('runtime-events.jsonl');
  for (const [name, label] of [
    ['intent-state.json', 'proyecta'],
    ['checklist-fase-actual.json', 'sincroniza'],
    ['decisions.json', 'deriva'],
    ['audit.md', 'narra'],
  ]) {
    const target = engineFiles.get(name);
    if (eventLog && target) addEdge(eventLog, target, label);
  }

  const checklistNode = engineFiles.get('checklist-fase-actual.json');
  if (checklistNode) {
    for (const check of phaseGates?.checks ?? []) addEdge(checklistNode, 'g:' + check.id, 'contiene');
  }
  const decisionsNode = engineFiles.get('decisions.json');
  if (decisionsNode) {
    for (const item of decisions?.items ?? []) addEdge(decisionsNode, 'd:' + item.id, 'contiene');
  }

  const traceabilityNode = engineFiles.get('traceability.json');
  if (traceabilityNode) {
    for (const link of traceability?.links ?? []) {
      for (const file of link.evidenceFiles ?? []) {
        addFile(file, traceabilityNode, 'evidencia citada');
      }
    }
  }

  const stateIndices = events
    .map((event, index) => (FLOW_STATE_EVENTS.has(event.event) ? index : -1))
    .filter((index) => index >= 0);
  const currentSequence = engineState?.sequence ?? events.length;
  const statePosition = Math.max(0, Math.min(currentSequence - 1, stateIndices.length - 1));
  const currentIndex = stateIndices[statePosition] ?? (events.length ? events.length - 1 : null);
  const currentNode = currentIndex === null ? null : nodes.find((node) => node.id === 'e:' + currentIndex);
  if (currentNode) {
    currentNode.current = true;
    currentId = currentNode.id;
  }

  for (const edge of edges) {
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    edge.narration = narrateFlowEdge(source, target, edge.label);
  }

  const latestEvent = events.at(-1) ?? null;
  const lastCommand = latestEvent ? (FLOW_EVENT_COMMAND[latestEvent.event] ?? 'status') : null;
  const lastEventFields = latestEvent
    ? Object.fromEntries(
        Object.entries(latestEvent)
          .filter(([key]) => !['id', 'intentId', 'estimated'].includes(key))
          .map(([key, value]) => [key, redactFlowText(typeof value === 'string' ? value : JSON.stringify(value))]),
      )
    : {};
  const narration = {
    current: currentNode?.narration ?? 'Todavía no hay eventos registrados por el motor.',
    latest: latestEvent ? narrateFlowEvent(latestEvent, documents) : 'Todavía no hay actividad registrada.',
    waiting: narrateFlowWaiting(engineState, phaseGates, decisions, pendingApprovals, events.length),
    phase: engineState?.phase ?? gatesPhase ?? null,
    status: engineState?.status ?? 'ACTIVE',
    sequence: currentSequence,
    activity: narrateFlowActivity(latestEvent, engineState, pendingApprovals, decisions, phaseGates, documents),
    technical: {
      engine: {
        phase: engineState?.phase ?? null,
        status: engineState?.status ?? 'ACTIVE',
        sequence: engineState?.sequence ?? events.length,
        updatedAt: engineState?.updatedAt ?? null,
        sourceEvent: engineState?.sourceEvent ?? null,
      },
      lastCommand,
      lastEvent: lastEventFields,
      writes: lastCommand
        ? (FLOW_COMMAND_WRITES[lastCommand] ?? []).filter((name) => documents.includes(name))
        : [],
      pending: {
        approvals: pendingApprovals ?? [],
        decisions: (decisions?.items ?? [])
          .filter((item) => item.status === 'OPEN')
          .map((item) => ({
            id: item.id,
            question: redactFlowText(item.question ?? ''),
            requiresUser: Boolean(item.requiresUser),
            source: String(item.source ?? ''),
            status: item.status,
          })),
        checks: (phaseGates?.checks ?? [])
          .filter((check) => check.status !== 'PASS')
          .map((check) => ({
            id: check.id,
            status: check.status,
            evidence: String(check.evidence ?? ''),
          })),
      },
      artifacts: FLOW_ENGINE_FILES
        .filter(([name]) => documents.includes(name))
        .map(([name, detail]) => ({ name, detail })),
    },
  };

  return { nodes, edges, currentId, sequence: currentSequence, eventCount: events.length, narration };
};

const intentFolders = (await readdir(intentsDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const visualEvidenceSources = new Map();
const sqlReview = await analyzeSqlScripts();

const intents = await Promise.all(
  intentFolders.map(async (folder) => {
    const folderPath = path.join(intentsDirectory, folder);
    const files = (await readdir(folderPath))
      .filter((file) => /\.(md|json|jsonl|txt)$/i.test(file))
      .sort((a, b) => (a === 'intent.md' ? -1 : b === 'intent.md' ? 1 : a.localeCompare(b)));
    const id = folder.match(/^\d+/)?.[0] ?? folder;
    const evidencePath = path.join(folderPath, 'visual-evidence');
    let visualFiles = [];

    try {
      visualFiles = (await readdir(evidencePath, { withFileTypes: true }))
        .filter(
          (entry) =>
            entry.isFile() &&
            (imageExtensions.has(path.extname(entry.name).toLocaleLowerCase()) ||
              videoExtensions.has(path.extname(entry.name).toLocaleLowerCase())),
        )
        .map((entry) => entry.name)
        .sort();
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
    visualEvidenceSources.set(id, evidencePath);

    const intentPath = path.join(folderPath, 'intent.md');
    const content = await readFile(intentPath, 'utf8');
    const auditContent = files.includes('audit.md')
      ? await readFile(path.join(folderPath, 'audit.md'), 'utf8')
      : '';
    const runtimeEvents = await readRuntimeEvents(path.join(folderPath, 'runtime-events.jsonl'));
    const engineState = await readJsonFile(path.join(folderPath, 'intent-state.json'));
    const phaseGates = await readJsonFile(path.join(folderPath, 'checklist-fase-actual.json'));
    const traceability = await readJsonFile(path.join(folderPath, 'traceability.json'));
    const decisions = await readJsonFile(path.join(folderPath, 'decisions.json'));
    const execution = await readExecution(path.resolve(intentsDirectory, '../telemetry', folder));
    const qualityReview = await readJsonFile(path.join(folderPath, 'quality-review.json'));
    const visualManifest = await readJsonFile(path.join(folderPath, 'visual-evidence.json'));
    const backlog = await readJsonFile(path.join(folderPath, 'backlog.json'));
    const riskRegister = await readJsonFile(path.join(folderPath, 'risk-register.json'));
    const risks = (riskRegister?.risks ?? []).map((risk) => {
      const reportExists = Boolean(risk.reportFile) && files.includes(path.basename(risk.reportFile));
      return {
        ...risk,
        reportFile: reportExists ? risk.reportFile : null,
        reportUrl: reportExists ? `/intents/${encodeURIComponent(folder)}/${encodeURIComponent(risk.reportFile)}` : null,
        reportGenerated: false,
      };
    });
    const titleMatch = content.match(/^#\s+Intent\s+\d+\s+[—-]\s+(.+)$/m);
    const details = extractDetailSections(content);
    const scope = details.scope.split(/\*\*Fuera del alcance/i)[0];
    const description = details.intention
      .replace(/\s+/g, ' ')
      .replace(/[*`]/g, '')
      .trim();
    const headerBlock = content.split(/\r?\n##\s/)[0] ?? content;
    const headerAreas = headerBlock.match(/^>\s*\*\*Áreas:\*\*\s*(.+)$/m)?.[1]
      ?.split(',').map((entry) => entry.trim()).filter(Boolean);
    const areas = headerAreas?.length
      ? headerAreas
      : areaNames.filter(([, pattern]) => pattern.test(scope)).map(([name]) => name);
    const headerVideo = headerBlock.match(/V[ií]deo final obligatorio:\s*(true|false)/i)?.[1];
    const videoEvidenceRequired = headerVideo
      ? headerVideo.toLowerCase() === 'true'
      : /V[ií]deo final obligatorio:\s*true/i.test(content);
    const videoEvidencePresent = visualFiles.some((file) =>
      videoExtensions.has(path.extname(file).toLocaleLowerCase()),
    );
    const intentComplexity = Array.isArray(qualityReview?.functions) && qualityReview.functions.length > 0
      ? {
          functions: qualityReview.functions.map((item) => ({
            ...item,
            sourceUrl: item.sourceUrl ?? `vscode://file${encodeURI(path.resolve(repositoryDirectory, '..', item.file))}:${item.line}`,
          })),
          summary: qualityReview.summary,
          status: qualityReview.summary.high > 0
            ? 'ALTA'
            : qualityReview.summary.attention > 0
              ? 'ATENCION'
              : 'OK',
        }
      : { functions: [], summary: { total: 0, high: 0, attention: 0 }, status: 'NO_DISPONIBLE' };
    const technicalReview = technicalConsistency(qualityReview, auditContent, intentComplexity);
    const manifestEvidence = new Map(
      (visualManifest?.criteria ?? []).flatMap((criterion) =>
        (criterion.evidence ?? []).map((file) => [file, criterion]),
      ),
    );

    const phaseTransactions = mergeRuntimeTransitions(extractPhaseTransactions(auditContent), runtimeEvents);
    const sourceEvidenceFiles = new Set((traceability?.links ?? []).flatMap((link) => link.evidenceFiles ?? []));
    const documentEvidence = [...sourceEvidenceFiles]
      .filter((file) => files.includes(path.basename(file)))
      .map((file) => ({ name: path.basename(file), label: humanizeFilename(file), url: `/intents/${encodeURIComponent(folder)}/${encodeURIComponent(path.basename(file))}` }));
    const consumedApprovals = new Set(runtimeEvents
      .filter((event) => ['phase.transitioned', 'approval.consumed', 'intent.resumed', 'intent.completed'].includes(event.event))
      .map((event) => event.approvalId)
      .filter(Boolean));
    const pendingApprovals = runtimeEvents
      .filter((event) => event.event === 'approval.granted' && !consumedApprovals.has(event.approvalId))
      .map((event) => ({ id: event.approvalId, action: event.action, target: event.target, actor: event.actor, timestamp: event.timestamp }));
    const auditPhase = extractCurrentPhase(auditContent, phaseTransactions);
    const phaseStateWarning = engineState && auditPhase !== 'Documentado' && engineState.phase !== auditPhase
      ? `El motor registra ${engineState.phase}, mientras Audit indica ${auditPhase}. Ejecuta intent-engine validate/sync.`
      : null;

    return {
      id,
      slug: folder,
      title: titleMatch?.[1]?.trim() ?? folder,
      description: description || 'Intent documentado.',
      status: engineState?.phase ?? auditPhase,
      engineState,
      phaseGates: phaseGates?.checks ?? [],
      phaseStateSource: engineState ? 'ENGINE' : 'AUDIT',
      phaseStateWarning,
      traceability: traceability?.links ?? [],
      traceabilityVerifiedCount: (traceability?.links ?? []).filter((link) => link.verification === 'PASS').length,
      pendingApprovals,
      decisions: decisions?.items ?? [],
      pendingUserDecisionCount: (decisions?.items ?? []).filter((item) => item.requiresUser && item.status === 'OPEN').length,
      areas,
      documents: files,
      chatAvailable: files.includes('audit.md'),
      conversation: extractConversation(runtimeEvents),
      flow: {
        ...buildIntentFlow(runtimeEvents, engineState, phaseGates, decisions, traceability, files, pendingApprovals),
        execution: executionView(id, execution, engineState, phaseGates, decisions),
      },
      phases: lifecycle.phases,
      phaseTransactions,
      timing: extractTiming(runtimeEvents, phaseTransactions),
      complexity: intentComplexity,
      sqlReview,
      technicalReview,
      backlog,
      risks,
      details,
      documentEvidence,
      visualEvidence: visualFiles.map((file) => ({
        name: file,
        label: manifestEvidence.has(file)
          ? `${manifestEvidence.get(file).application} · ${manifestEvidence.get(file).id}`
          : humanizeFilename(file),
        category: manifestEvidence.get(file)?.application ?? evidenceCategory(file),
        mediaType: videoExtensions.has(path.extname(file).toLocaleLowerCase()) ? 'video' : 'image',
        url: `/evidence/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`,
      })),
      visualVerification: {
        videoRequired: videoEvidenceRequired,
        videoPresent: videoEvidencePresent,
        viewport: visualManifest?.viewport ?? null,
        criteria: visualManifest?.criteria ?? [],
        status: videoEvidenceRequired && !videoEvidencePresent ? 'BLOCKED' : 'READY',
      },
      updatedAt: content.match(/Análisis actualizado:\s*(\d{2}\/\d{2}\/\d{4})/)?.[1] ?? null,
    };
  }),
);

await mkdir(path.dirname(outputFile), { recursive: true });
await rm(publicIntentsDirectory, { recursive: true, force: true });
await rm(publicEvidenceDirectory, { recursive: true, force: true });
await mkdir(publicIntentsDirectory, { recursive: true });
await mkdir(publicEvidenceDirectory, { recursive: true });

await Promise.all(
  intents.map(({ slug }) =>
    cp(path.join(intentsDirectory, slug), path.join(publicIntentsDirectory, slug), {
      recursive: true,
      filter: (source) => !source.endsWith('scripts'),
    }),
  ),
);

await Promise.all(
  intents.map(async (intent) => {
    const destination = path.join(publicEvidenceDirectory, intent.slug);
    await mkdir(destination, { recursive: true });
    await Promise.all(
      intent.visualEvidence.map(({ name }) =>
        cp(
          path.join(visualEvidenceSources.get(intent.id), name),
          path.join(destination, name),
        ),
      ),
    );
  }),
);

await writeFile(
  outputFile,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), intents }, null, 2)}\n`,
);

console.log(`Generados ${intents.length} intents en ${path.relative(projectDirectory, outputFile)}`);
