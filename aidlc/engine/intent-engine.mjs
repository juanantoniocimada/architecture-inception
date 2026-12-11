#!/usr/bin/env node
import { appendFile, access, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import readline from 'node:readline/promises';
import process from 'node:process';

const engineDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(engineDirectory, '../..');
const spaceName = process.env.AIDLC_SPACE ?? 'default';
if (!/^[a-zA-Z0-9_-]+$/.test(spaceName)) throw new Error('AIDLC_SPACE debe ser un nombre de espacio simple.');
const spaceRoot = path.join(repositoryRoot, 'aidlc/spaces', spaceName);
const phasesDirectory = path.join(spaceRoot, 'memory/phases');
const packageRequire = createRequire(path.join(repositoryRoot, 'aidlc/dashboard/package.json'));
const Ajv2020 = packageRequire('ajv/dist/2020').default;
const addFormats = packageRequire('ajv-formats').default;
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const lifecycle = JSON.parse(await readFile(path.join(phasesDirectory, 'intent-lifecycle.json'), 'utf8'));
const lifecycleSchema = JSON.parse(await readFile(path.join(engineDirectory, 'intent-lifecycle.schema.json'), 'utf8'));
const validateLifecycle = ajv.compile(lifecycleSchema);
if (!validateLifecycle(lifecycle)) throw new Error(`intent-lifecycle.json inválido: ${ajv.errorsText(validateLifecycle.errors)}`);
const phaseList = lifecycle.phases;
const phaseIds = phaseList.map((phase) => phase.id);
const gatePolicy = JSON.parse(await readFile(path.join(phasesDirectory, 'phase-gate-policy.json'), 'utf8'));
const gatePolicySchema = JSON.parse(await readFile(path.join(engineDirectory, 'phase-gate-policy.schema.json'), 'utf8'));
const validateGatePolicy = ajv.compile(gatePolicySchema);
if (!validateGatePolicy(gatePolicy)) throw new Error(`phase-gate-policy.json inválido: ${ajv.errorsText(validateGatePolicy.errors)}`);
const phaseTemplates = Object.fromEntries(gatePolicy.phases.map(({ phase, checks }) => [phase, checks]));
if (new Set(phaseIds).size !== phaseIds.length) throw new Error('El catálogo de fases debe contener IDs únicos.');
for (const phase of phaseIds) if (!phaseTemplates[phase]) throw new Error(`No hay gate-policy configurada para la fase ${phase}.`);
for (const phase of Object.keys(phaseTemplates)) if (!phaseIds.includes(phase)) throw new Error(`La gate-policy contiene una fase ausente del catálogo: ${phase}.`);

const files = {
  events: 'runtime-events.jsonl',
  state: 'intent-state.json',
  gates: 'phase-gates.json',
  approvals: 'approvals.jsonl',
  decisions: 'decisions.json',
  intent: 'intent.md',
  audit: 'audit.md',
  backlog: 'backlog.json',
  traceability: 'traceability.json',
};

const usage = `Usage:
  npm run intent-engine -- init <intent-directory> [--model <model-id>]
  npm run intent-engine -- adopt <intent-directory> --phase <PHASE>
  npm run intent-engine -- status <intent-directory>
  npm run intent-engine -- validate <intent-directory>
  npm run intent-engine -- check <intent-directory> <check-id> --status PASS|PENDING|BLOCKED --actor <name> [--evidence file:<relative-file>]
  npm run intent-engine -- record-message <intent-directory> --actor user|assistant --text <exact-message>
  npm run intent-engine -- approve <intent-directory> --action <action> --target <scope> --actor <name>
  npm run intent-engine -- transition <intent-directory> --to <PHASE> --approval <approval-id> [--model <model-id>]
  npm run intent-engine -- block <intent-directory> --reason <text> --actor <name>
  npm run intent-engine -- resume <intent-directory> --approval <approval-id>
  npm run intent-engine -- complete <intent-directory> --approval <approval-id>
  npm run intent-engine -- decision <intent-directory> add --id <id> --question <text> --requires-user true|false --source <reference> --actor <name>
  npm run intent-engine -- decision <intent-directory> resolve --id <id> --resolution <text> --actor <name>
  npm run intent-engine -- authorize-action <intent-directory> --action <action> --target <scope> --approval <approval-id>
  npm run intent-engine -- sync <intent-directory>`;

function parseArgs(argv) {
  const [command, directory, ...rest] = argv;
  const options = {};
  let positional = [];
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      options[key] = rest[index + 1] && !rest[index + 1].startsWith('--') ? rest[++index] : true;
    } else positional.push(token);
  }
  return { command, directory, positional, options };
}

function fail(message) {
  throw new Error(message);
}

function assertPhase(phase) {
  if (!phaseIds.includes(phase)) fail(`Fase desconocida: ${phase}. Catálogo: ${phaseIds.join(', ')}`);
}

function resolveIntentDirectory(input) {
  if (!input) fail(usage);
  const candidates = [path.resolve(process.cwd(), input), path.resolve(repositoryRoot, input)];
  for (const directory of candidates) {
    const relative = path.relative(spaceRoot, directory);
    if (relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)) return directory;
  }
  fail(`El intent debe estar dentro del espacio activo: ${spaceRoot}`);
}

async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

async function readJson(file, fallback = null) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT' && fallback !== null) return fallback;
    throw new Error(`No se puede leer JSON ${file}: ${error.message}`);
  }
}

async function atomicJson(file, value) {
  const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
  await rename(temporary, file);
}

async function appendEvent(directory, event) {
  const events = await readEvents(directory);
  const previous = events.at(-1);
  const previousDigest = previous?.eventHash ?? (previous ? legacyDigest(previous) : null);
  const chained = { ...event, id: event.id ?? randomUUID(), prevHash: previousDigest, eventHash: '' };
  chained.eventHash = chainedDigest(chained, previousDigest);
  await appendFile(path.join(directory, files.events), `${JSON.stringify(chained)}\n`, { flag: 'a' });
  return chained;
}

const stableStringify = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
function legacyDigest(event) { return sha256(stableStringify(event)); }
function chainedDigest(event, previousDigest) {
  const payload = Object.fromEntries(Object.entries(event).filter(([key]) => key !== 'prevHash' && key !== 'eventHash'));
  return sha256(`${previousDigest ?? ''}\n${stableStringify(payload)}`);
}

async function readEvents(directory) {
  let content;
  try { content = await readFile(path.join(directory, files.events), 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const events = content.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line); }
    catch { fail(`runtime-events.jsonl línea ${index + 1}: JSON inválido`); }
  });
  let previousDigest = null;
  let chainStarted = false;
  events.forEach((event, index) => {
    if (event.eventHash) {
      chainStarted = true;
      if (event.prevHash !== previousDigest || chainedDigest(event, previousDigest) !== event.eventHash) {
        fail(`runtime-events.jsonl línea ${index + 1}: firma encadenada incorrecta; el registro pudo cambiar.`);
      }
      previousDigest = event.eventHash;
    } else {
      if (chainStarted) fail(`runtime-events.jsonl línea ${index + 1}: evento no encadenado después del inicio de la cadena.`);
      previousDigest = legacyDigest(event);
    }
  });
  return events;
}

function reduceState(intentId, events) {
  let state = null;
  const approvals = new Map();
  const consumed = new Set();
  const decisions = new Map();
  for (const event of events) {
    if (event.event === 'decision.opened') {
      if (!event.decisionId || decisions.has(event.decisionId)) fail('ID de decisión ausente o duplicado.');
      decisions.set(event.decisionId, { id: event.decisionId, question: event.question, requiresUser: event.requiresUser, status: 'OPEN', source: event.source });
    } else if (event.event === 'decision.resolved') {
      const decision = decisions.get(event.decisionId);
      if (!decision || decision.status !== 'OPEN' || !event.resolution) fail('No se puede resolver una decisión inexistente, cerrada o sin resolución.');
      if (decision.requiresUser && event.actor !== 'user') fail('Una decisión marcada para el usuario solo puede resolverse con actor user.');
      decisions.set(event.decisionId, { ...decision, status: 'RESOLVED', resolution: event.resolution });
    }
    if (event.intentId !== intentId) fail(`Evento ${event.event} con intentId distinto de ${intentId}`);
    if (event.event === 'intent.opened' || event.event === 'intent.adopted') {
      assertPhase(event.phase);
      if (state && event.event === 'intent.opened') fail('El registro contiene más de un intent.opened.');
      state = { phase: event.phase, status: 'ACTIVE', sequence: (state?.sequence ?? -1) + 1, sourceEvent: event.event };
    } else if (event.event === 'phase.entered' && !state) {
      assertPhase(event.phase);
      state = { phase: event.phase, status: 'ACTIVE', sequence: 0, sourceEvent: event.event };
    } else if (event.event === 'phase.transitioned') {
      if (!state) fail('No se puede transicionar antes de abrir o adoptar el intent.');
      if (state.status !== 'ACTIVE') fail('El intent no está ACTIVE; reanúdalo con aprobación antes de transicionar.');
      assertPhase(event.fromPhase);
      assertPhase(event.toPhase);
      const fromIndex = phaseIds.indexOf(event.fromPhase);
      if (state.phase !== event.fromPhase) fail(`Evento ${event.id ?? ''} parte de ${event.fromPhase}, pero el estado es ${state.phase}.`);
      if (phaseIds[fromIndex + 1] !== event.toPhase) fail(`Salto de fase no permitido: ${event.fromPhase} → ${event.toPhase}.`);
      if (!event.approvalId || !approvals.has(event.approvalId) || consumed.has(event.approvalId)) fail('Transición sin aprobación válida, coincidente y no consumida.');
      const approval = approvals.get(event.approvalId);
      if (approval.action !== 'phase-transition' || approval.target !== event.toPhase) fail('La aprobación no corresponde a esta transición.');
      consumed.add(event.approvalId);
      state = { phase: event.toPhase, status: 'ACTIVE', sequence: state.sequence + 1, sourceEvent: event.id };
    } else if (event.event === 'intent.blocked') {
      if (!state || state.status !== 'ACTIVE') fail('Solo un intent activo puede quedar bloqueado.');
      state = { ...state, status: 'BLOCKED', sourceEvent: event.id };
    } else if (event.event === 'intent.resumed') {
      if (!state || state.status !== 'BLOCKED') fail('Solo un intent bloqueado puede reanudarse.');
      const approval = approvals.get(event.approvalId);
      if (!approval || consumed.has(event.approvalId) || approval.action !== 'resume' || approval.target !== state.phase) fail('Reanudación sin aprobación válida para la fase activa.');
      consumed.add(event.approvalId);
      state = { ...state, status: 'ACTIVE', sourceEvent: event.id };
    } else if (event.event === 'intent.completed') {
      if (!state || state.status !== 'ACTIVE' || state.phase !== phaseIds.at(-1)) fail('Solo se puede completar un intent activo en la última fase.');
      const approval = approvals.get(event.approvalId);
      if (!approval || consumed.has(event.approvalId) || approval.action !== 'intent-complete' || approval.target !== state.phase) fail('Cierre sin aprobación válida para la última fase.');
      consumed.add(event.approvalId);
      state = { ...state, status: 'COMPLETED', sourceEvent: event.id };
    } else if (event.event === 'approval.granted') {
      if (!event.approvalId || approvals.has(event.approvalId)) fail('ID de aprobación ausente o duplicado.');
      approvals.set(event.approvalId, event);
    } else if (event.event === 'approval.consumed') {
      if (!approvals.has(event.approvalId) || consumed.has(event.approvalId)) fail('Consumo de aprobación inválido o duplicado.');
      const approval = approvals.get(event.approvalId);
      if (approval.action !== event.action || approval.target !== event.target) fail('La aprobación consumida no coincide con la acción/alcance.');
      consumed.add(event.approvalId);
    }
  }
  return { state, approvals, consumed, decisions };
}

async function persistProjection(directory, intentId, events) {
  const reduced = reduceState(intentId, events);
  if (!reduced.state) fail('No hay fase registrada. Ejecuta init o adopt primero.');
  const last = events.at(-1);
  const projection = {
    version: 1,
    intentId,
    phase: reduced.state.phase,
    status: reduced.state.status,
    sequence: reduced.state.sequence,
    updatedAt: last?.timestamp ?? new Date().toISOString(),
    ...(reduced.state.sourceEvent ? { sourceEvent: reduced.state.sourceEvent } : {}),
  };
  await atomicJson(path.join(directory, files.state), projection);
  return { ...reduced, projection };
}

function gateDocument(phase) {
  if (!phaseTemplates[phase]) fail(`No hay plantilla de gates para ${phase}; configura phase-gate-policy.json.`);
  return { version: 1, phase, checks: phaseTemplates[phase].map((check) => ({ ...check, status: 'PENDING', evidence: '' })) };
}

async function writeAuditEntry(directory, title, lines) {
  const auditPath = path.join(directory, files.audit);
  const header = `\n## Eventos del motor determinista\n`;
  if (!await exists(auditPath)) await writeFile(auditPath, `# Auditoría\n${header}`, { flag: 'wx' });
  let audit = await readFile(auditPath, 'utf8');
  if (!audit.includes('## Eventos del motor determinista')) {
    audit += header;
  }
  const heading = title === 'Transición de fase' ? '#### Transición de fase' : '### ' + title;
  audit += '\n' + heading + '\n' + lines.join('\n') + '\n';
  await writeFile(auditPath, audit);
}

async function reconcileAudit(directory, events) {
  for (const event of events) {
    if (!event.timestamp) continue;
    const auditPath = path.join(directory, files.audit);
    const currentAudit = await readFile(auditPath, 'utf8').catch(() => '');
    if (currentAudit.includes(event.timestamp)) continue;
    if (event.event === 'conversation.message') {
      const quoted = String(event.content ?? '').split(/\r?\n/).map((line) => '> ' + line).join('\n');
      await writeAuditEntry(directory, 'Mensaje — ' + event.actor + ' — ' + event.timestamp, [quoted]);
    } else if (event.event === 'phase.transitioned') {
      await writeAuditEntry(directory, 'Transición de fase', [
        '- De: ' + event.fromPhase,
        '- A: ' + event.toPhase,
        '- Actor: ' + event.actor,
        '- Aprobación: ' + event.approvalId,
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'approval.granted' || event.event === 'approval.consumed') {
      await writeAuditEntry(directory, event.event === 'approval.granted' ? 'Aprobación concedida' : 'Aprobación consumida', [
        '- ID: ' + event.approvalId,
        '- Acción: ' + event.action,
        '- Alcance: ' + event.target,
        '- Actor: ' + (event.actor ?? 'runtime'),
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'gate.checked') {
      await writeAuditEntry(directory, 'Gate ' + event.checkId, [
        '- Estado: ' + event.status,
        '- Evidencia: ' + (event.evidence || 'No disponible'),
        '- Actor: ' + event.actor,
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'intent.opened' || event.event === 'intent.adopted') {
      await writeAuditEntry(directory, event.event === 'intent.opened' ? 'Intent inicializado' : 'Intent adoptado por el motor', [
        '- Fase: ' + event.phase,
        '- Actor: ' + (event.actor ?? 'runtime'),
        '- Evento: ' + event.timestamp,
      ]);
    } else if (event.event === 'decision.opened' || event.event === 'decision.resolved') {
      await writeAuditEntry(directory, event.event === 'decision.opened' ? 'Decisión abierta' : 'Decisión resuelta', [
        '- ID: ' + event.decisionId,
        '- Pregunta: ' + (event.question ?? ''),
        '- Resolución: ' + (event.resolution ?? 'Pendiente'),
        '- Requiere respuesta del usuario: ' + (event.requiresUser ?? 'No aplica'),
        '- Fuente: ' + (event.source ?? 'No disponible'),
        '- Actor: ' + event.actor,
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'intent.blocked' || event.event === 'intent.resumed' || event.event === 'intent.completed') {
      await writeAuditEntry(directory, event.event, [
        '- Fase: ' + event.phase,
        '- Motivo: ' + (event.reason ?? 'No aplica'),
        '- Aprobación: ' + (event.approvalId ?? 'No aplica'),
        '- Actor: ' + event.actor,
        '- Fecha: ' + event.timestamp,
      ]);
    }
  }
}

async function validateWithSchema(value, schemaRelativePath, label, errors) {
  const schemaPath = path.join(engineDirectory, schemaRelativePath);
  const schema = JSON.parse(await readFile(schemaPath, 'utf8'));
  const validate = ajv.compile(schema);
  if (!validate(value)) {
    for (const error of validate.errors ?? []) errors.push(`${label} ${error.instancePath || '/'} ${error.message}`);
  }
}

async function validateIntent(directory, { requireState = false } = {}) {
  const errors = [];
  const warnings = [];
  const intentId = path.basename(directory).split('-')[0];
  const events = await readEvents(directory);
  let statePhase = null;
  const activeSchema = (name) => path.relative(engineDirectory, path.join(phasesDirectory, name));
  const auditText = await readFile(path.join(directory, files.audit), 'utf8').catch(() => '');
  for (let index = 0; index < events.length; index += 1) {
    await validateWithSchema(events[index], activeSchema('runtime-events.schema.json'), `${files.events}:${index + 1}`, errors);
  }
  for (const event of events) {
    if (event.id && ['intent.opened', 'intent.adopted', 'conversation.message', 'decision.opened', 'decision.resolved', 'phase.transitioned', 'gate.checked', 'approval.granted', 'approval.consumed', 'intent.blocked', 'intent.resumed', 'intent.completed'].includes(event.event) && !auditText.includes(event.timestamp)) {
      errors.push(files.audit + ' no registra el evento ' + event.event + ' de ' + event.timestamp + '; ejecuta sync.');
    }
  }
  const statePath = path.join(directory, files.state);
  if (await exists(statePath)) {
    const state = await readJson(statePath);
    statePhase = state.phase;
    await validateWithSchema(state, 'intent-state.schema.json', files.state, errors);
    try {
      const reduced = reduceState(state.intentId, events).state;
      if (!reduced || reduced.phase !== state.phase || reduced.sequence !== state.sequence || reduced.status !== state.status) {
        errors.push(`${files.state} no coincide con la proyección del registro de eventos.`);
      }
    } catch (error) { errors.push(error.message); }
  } else if (requireState) errors.push(`Falta ${files.state}; ejecuta init/adopt para habilitar transiciones controladas.`);
  else warnings.push(`Falta ${files.state}; no hay control persistente de fase para este intent.`);

  const gatesPath = path.join(directory, files.gates);
  if (await exists(gatesPath)) {
    const gates = await readJson(gatesPath);
    await validateWithSchema(gates, 'phase-gates.schema.json', files.gates, errors);
    if (await exists(statePath) && gates.phase !== (await readJson(statePath)).phase) errors.push(`${files.gates} está en ${gates.phase}, pero el intent está en otra fase; ejecuta sync.`);
    const loggedChecks = new Map(events.filter((event) => event.event === 'gate.checked' && event.phase === gates.phase).map((event) => [event.checkId, event]));
    for (const check of gates.checks ?? []) {
      const logged = loggedChecks.get(check.id);
      if (check.status !== (logged?.status ?? 'PENDING') || (check.status !== 'PENDING' && check.evidence !== logged?.evidence)) {
        errors.push(`Gate ${check.id}: phase-gates.json no coincide con runtime-events.jsonl; ejecuta sync o registra el cambio con check.`);
      }
      if (check.status === 'PASS') {
        if (!check.evidence) errors.push(`Gate ${check.id}: PASS requiere evidencia.`);
        else if (check.evidence.startsWith('file:')) {
          const evidencePath = path.resolve(directory, check.evidence.slice(5));
          if (!evidencePath.startsWith(`${directory}${path.sep}`) || !await exists(evidencePath)) errors.push(`Gate ${check.id}: evidencia no encontrada o fuera del intent (${check.evidence}).`);
        } else errors.push(`Gate ${check.id}: la evidencia PASS debe usar file:<ruta-relativa> verificable.`);
      }
    }
  } else if (await exists(statePath)) errors.push(`Falta ${files.gates}; ejecuta sync.`);

  const schemaFiles = [
    ['backlog.json', 'backlog.schema.json'],
    ['risk-register.json', 'risk-register.schema.json'],
    ['visual-verification.json', 'visual-verification.schema.json'],
    ['quality-review.json', 'quality-review.schema.json'],
  ];
  for (const [filename, schema] of schemaFiles) {
    const file = path.join(directory, filename);
    if (await exists(file)) await validateWithSchema(await readJson(file), activeSchema(schema), filename, errors);
  }

  const decisionsPath = path.join(directory, files.decisions);
  if (await exists(decisionsPath)) {
    const decisionsDocument = await readJson(decisionsPath);
    await validateWithSchema(decisionsDocument, 'decisions.schema.json', files.decisions, errors);
    const reducedDecisions = [...reduceState(intentId, events).decisions.values()];
    if (JSON.stringify(reducedDecisions) !== JSON.stringify(decisionsDocument.items)) errors.push(files.decisions + ' no coincide con los eventos; ejecuta sync.');
  } else if (requireState) errors.push('Falta ' + files.decisions + '; registra explícitamente las decisiones abiertas antes de avanzar.');

  const traceFile = path.join(directory, files.traceability);
  if (await exists(traceFile)) {
    const trace = await readJson(traceFile);
    await validateWithSchema(trace, 'traceability.schema.json', files.traceability, errors);
    const backlog = await readJson(path.join(directory, files.backlog), { items: [] });
    const itemIds = new Set();
    const visit = (item) => { itemIds.add(item.id); for (const story of item.stories ?? []) visit(story); };
    for (const item of backlog.items ?? []) visit(item);
    const intentText = await readFile(path.join(directory, files.intent), 'utf8').catch(() => '');
    const acceptanceSection = intentText.split(/^##\s+(?:\d+\.\s*)?Criterios de aceptación\s*$/im)[1]?.split(/^##\s+/m)[0] ?? '';
    const normalizeCriterion = (value) => value
      .replace(/^\s*(?:[-*+]|\d+\.)\s*/, '')
      .replace(/^[✅☑️\s]+/, '')
      .replace(/\*/g, '')
      .trim();
    const sourceCriteria = acceptanceSection.split(/\r?\n/)
      .filter((line) => /^\s*(?:[-*+]|\d+\.)\s+/.test(line))
      .map(normalizeCriterion)
      .filter(Boolean);
    const linkedCriteria = new Set((trace.links ?? []).map((link) => normalizeCriterion(link.criterion)));
    for (const criterion of sourceCriteria) if (!linkedCriteria.has(criterion)) errors.push(files.traceability + ': criterio de aceptación sin enlace (' + criterion + ').');
    for (const [index, link] of (trace.links ?? []).entries()) {
      if (!acceptanceSection.includes(link.criterion)) errors.push(`${files.traceability} link ${index + 1}: criterio no encontrado en intent.md.`);
      for (const itemId of link.backlogItemIds ?? []) if (!itemIds.has(itemId)) errors.push(`${files.traceability} link ${index + 1}: backlog ID inexistente ${itemId}.`);
      if (link.verification === 'PASS' && !link.evidenceFiles?.length) errors.push(`${files.traceability} link ${index + 1}: PASS requiere evidencia.`);
      if (link.verification === 'PASS') for (const evidence of link.evidenceFiles ?? []) {
        const evidencePath = path.resolve(directory, evidence);
        if (!evidencePath.startsWith(`${directory}${path.sep}`) || !await exists(evidencePath)) errors.push(`${files.traceability} link ${index + 1}: evidencia no encontrada/fuera del intent (${evidence}).`);
      }
      if (link.verification === 'PASS') for (const source of link.codeFiles ?? []) {
        const sourcePath = path.resolve(repositoryRoot, source);
        if (!sourcePath.startsWith(`${repositoryRoot}${path.sep}`) || !await exists(sourcePath)) errors.push(`${files.traceability} link ${index + 1}: fichero de código no encontrado/fuera del repo (${source}).`);
      }
    }
  } else if (statePhase && phaseIds.indexOf(statePhase) >= phaseIds.indexOf('SPECIFICATION')) {
    errors.push(`Falta ${files.traceability}; desde SPECIFICATION la trazabilidad requisito→backlog es obligatoria.`);
  } else warnings.push(`Falta ${files.traceability}; la trazabilidad requisito→backlog→código/evidencia no se comprueba.`);

  return { ok: errors.length === 0, errors, warnings };
}

async function ensurePhaseArtifacts(directory, phase) {
  const checks = phaseTemplates[phase] ?? [];
  const blockers = [];
  const requiredArtifacts = gatePolicy.phases.find((entry) => entry.phase === phase)?.requiredArtifacts ?? [];
  for (const artifact of requiredArtifacts) {
    const artifactPath = path.resolve(directory, artifact);
    if (!artifactPath.startsWith(`${directory}${path.sep}`) || !await exists(artifactPath)) blockers.push(`artefacto requerido ausente/fuera del intent: ${artifact}`);
  }
  for (const check of checks) {
    const gate = (await readJson(path.join(directory, files.gates))).checks.find((entry) => entry.id === check.id);
    if (!gate || gate.status !== 'PASS') blockers.push(`${check.id} no está PASS`);
    else if (!gate.evidence.startsWith('file:')) blockers.push(`${check.id} carece de evidencia verificable`);
  }
  if (phase === 'CONSTRUCTION') {
    const backlog = await readJson(path.join(directory, files.backlog), { items: [] });
    const unfinished = [];
    const inspect = (item) => {
      if (item.type === 'HU' && item.status !== 'HECHA') unfinished.push(item.id + ':' + item.status);
      for (const child of item.stories ?? []) inspect(child);
    };
    for (const item of backlog.items ?? []) inspect(item);
    if (unfinished.length) blockers.push('quedan HUs sin completar: ' + unfinished.join(', '));
  }
  if (phase === 'BUSINESS_VALIDATION') {
    const trace = await readJson(path.join(directory, files.traceability), { links: [] });
    const unverified = (trace.links ?? []).filter((link) => link.verification !== 'PASS').map((link) => link.criterion);
    if (unverified.length) blockers.push('criterios sin verificación PASS: ' + unverified.join('; '));
  }
  if (phase === 'SPECIFICATION' && !await exists(path.join(directory, files.backlog))) blockers.push('backlog.json no existe');
  if (phase === 'TECHNICAL_REVIEW' && !await exists(path.join(directory, 'quality-review.json'))) blockers.push('quality-review.json no existe');
  if (blockers.length) fail(`No se puede avanzar desde ${phase}: ${blockers.join('; ')}.`);
}

function assertNoBlockingDecisions(decisions) {
  const open = [...decisions.values()].filter((decision) => decision.requiresUser && decision.status === 'OPEN');
  if (open.length) fail('Decisiones que requieren respuesta del usuario: ' + open.map((decision) => decision.id + ': ' + decision.question).join('; '));
}

async function findApproval(directory, approvalId) {
  const events = await readEvents(directory);
  const reduced = reduceState(path.basename(directory).split('-')[0], events);
  return { approval: reduced.approvals.get(approvalId), consumed: reduced.consumed.has(approvalId), events };
}

async function requireApproval(directory, approvalId, action, target) {
  const found = await findApproval(directory, approvalId);
  if (!found.approval || found.consumed) fail('Aprobación inexistente o ya consumida.');
  if (found.approval.action !== action || found.approval.target !== target) fail(`Aprobación no coincide: se necesita ${action} sobre ${target}.`);
  return found;
}

async function executeCli() {
  const { command, directory: input, positional, options } = parseArgs(process.argv.slice(2));
  if (!command || !input || !['init', 'adopt', 'status', 'validate', 'check', 'record-message', 'decision', 'approve', 'transition', 'block', 'resume', 'complete', 'authorize-action', 'sync'].includes(command)) fail(usage);
  const directory = resolveIntentDirectory(input);
  const intentId = path.basename(directory).split('-')[0];
  const timestamp = () => new Date().toISOString();

  if (command === 'init') {
    await mkdir(directory, { recursive: true });
    if (await exists(path.join(directory, files.state)) || (await readEvents(directory)).length) fail('El intent ya tiene estado/eventos; usa adopt con la fase actual.');
    if (!await exists(path.join(directory, files.intent))) fail('Crea intent.md con el objetivo confirmado antes de inicializar el intent.');
    await writeFile(path.join(directory, files.events), '', { flag: 'wx' });
    const model = String(options.model ?? process.env.AIDLC_MODEL ?? 'No disponible').trim() || 'No disponible';
    const event = { event: 'intent.opened', intentId, timestamp: timestamp(), estimated: false, phase: phaseIds[0], actor: 'runtime', model };
    await appendEvent(directory, event);
    await atomicJson(path.join(directory, files.gates), gateDocument(phaseIds[0]));
    await atomicJson(path.join(directory, files.decisions), { version: 1, items: [] });
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent inicializado', [`- Fase: \`${phaseIds[0]}\``, `- Modelo: \`${model}\``, `- Evento: \`${event.timestamp}\``]);
    console.log(`Intent ${intentId} inicializado en ${phaseIds[0]}.`);
    return;
  }

  if (command === 'adopt') {
    const phase = String(options.phase ?? '');
    assertPhase(phase);
    await mkdir(directory, { recursive: true });
    if (await exists(path.join(directory, files.state))) fail('El intent ya está adoptado.');
    if (!await exists(path.join(directory, files.intent))) fail('No se encuentra intent.md.');
    if (!await exists(path.join(directory, files.events))) await writeFile(path.join(directory, files.events), '');
    const priorEvents = await readEvents(directory);
    if (priorEvents.some((entry) => entry.event === 'intent.adopted')) fail('El registro de eventos ya contiene una adopción.');
    const event = { event: 'intent.adopted', intentId, timestamp: timestamp(), estimated: false, phase, actor: String(options.actor ?? 'user') };
    await appendEvent(directory, event);
    await atomicJson(path.join(directory, files.gates), gateDocument(phase));
    if (!await exists(path.join(directory, files.decisions))) await atomicJson(path.join(directory, files.decisions), { version: 1, items: [] });
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent adoptado por el motor', [`- Fase base declarada: \`${phase}\``, `- Actor: ${event.actor}`, `- Evento: \`${event.timestamp}\``]);
    console.log(`Intent ${intentId} adoptado en ${phase}; los documentos anteriores se conservaron.`);
    return;
  }

  if (!await exists(directory)) fail(`No existe el directorio ${directory}.`);
  if (command === 'status') {
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state) fail('No hay estado de intent; usa init o adopt.');
    console.log(JSON.stringify({ intentId, ...reduced.state, approvalsOutstanding: [...reduced.approvals.keys()].filter((id) => !reduced.consumed.has(id)) }, null, 2));
    return;
  }
  if (command === 'validate') {
    const result = await validateIntent(directory);
    for (const warning of result.warnings) console.log(`WARN ${warning}`);
    for (const error of result.errors) console.error(`ERROR ${error}`);
    if (!result.ok) process.exitCode = 1;
    else console.log('Validación estructural y de relaciones: PASS');
    return;
  }
  if (command === 'sync') {
    const events = await readEvents(directory);
    const projection = await persistProjection(directory, intentId, events);
    const gates = gateDocument(projection.state.phase);
    for (const event of events) {
      if (event.event !== 'gate.checked' || event.phase !== projection.state.phase) continue;
      const check = gates.checks.find((entry) => entry.id === event.checkId);
      if (check) { check.status = event.status; check.evidence = event.evidence ?? ''; }
    }
    await atomicJson(path.join(directory, files.gates), gates);
    await atomicJson(path.join(directory, files.decisions), {
      version: 1,
      items: [...reduceState(intentId, events).decisions.values()],
    });
    await reconcileAudit(directory, events);
    console.log(`Proyecciones reconstruidas desde runtime-events.jsonl (${projection.state.phase}).`);
    return;
  }
  if (command === 'decision') {
    const operation = positional[0];
    const decisionId = String(options.id ?? '');
    const actor = String(options.actor ?? '');
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state || ['COMPLETED', 'CANCELLED'].includes(reduced.state.status)) fail('No se pueden cambiar decisiones de un intent cerrado.');
    let event;
    if (operation === 'add') {
      const question = String(options.question ?? '');
      const source = String(options.source ?? '');
      const requiresUser = String(options['requires-user'] ?? '');
      if (!decisionId || !question || !source || !actor || !['true', 'false'].includes(requiresUser)) fail('decision add requiere --id, --question, --requires-user true|false, --source y --actor.');
      if (reduced.decisions.has(decisionId)) fail('Ya existe la decisión ' + decisionId + '.');
      event = {
        event: 'decision.opened', intentId, timestamp: timestamp(), estimated: false,
        phase: reduced.state.phase, decisionId, question, requiresUser: requiresUser === 'true', source, actor,
      };
    } else if (operation === 'resolve') {
      const decision = reduced.decisions.get(decisionId);
      const resolution = String(options.resolution ?? '');
      if (!decisionId || !decision || decision.status !== 'OPEN' || !resolution || !actor) fail('decision resolve requiere una decisión OPEN, --resolution y --actor.');
      if (decision.requiresUser) {
        if (actor !== 'user' || !process.stdin.isTTY || !process.stdout.isTTY) fail('La decisión requiere respuesta directa del usuario en un terminal interactivo.');
        const phrase = 'RESOLVE ' + intentId + ' ' + decisionId;
        const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
        const answer = await terminal.question('Para registrar la respuesta del usuario, escribe exactamente:\\n' + phrase + '\\n> ');
        terminal.close();
        if (answer.trim() !== phrase) fail('Resolución cancelada: confirmación no coincide.');
      }
      event = {
        event: 'decision.resolved', intentId, timestamp: timestamp(), estimated: false,
        phase: reduced.state.phase, decisionId, resolution, actor,
      };
    } else fail('Uso: decision <directorio> add|resolve ...');
    await appendEvent(directory, event);
    const nextEvents = await readEvents(directory);
    const nextDecisions = [...reduceState(intentId, nextEvents).decisions.values()];
    await atomicJson(path.join(directory, files.decisions), { version: 1, items: nextDecisions });
    await writeAuditEntry(directory, operation === 'add' ? 'Decisión abierta' : 'Decisión resuelta', [
      '- ID: ' + decisionId,
      '- Pregunta: ' + (event.question ?? reduced.decisions.get(decisionId)?.question ?? ''),
      '- Resolución: ' + (event.resolution ?? 'Pendiente'),
      '- Requiere respuesta del usuario: ' + (event.requiresUser ?? reduced.decisions.get(decisionId)?.requiresUser ?? false),
      '- Fuente: ' + (event.source ?? reduced.decisions.get(decisionId)?.source ?? ''),
      '- Actor: ' + actor,
      '- Fecha: ' + event.timestamp,
    ]);
    console.log(operation === 'add' ? 'Decisión registrada: ' + decisionId : 'Decisión resuelta: ' + decisionId);
    return;
  }
  if (command === 'check') {
    const checkId = positional[0];
    const evidence = String(options.evidence ?? '');
    const status = String(options.status ?? 'PASS');
    const actor = String(options.actor ?? '');
    if (!checkId || !['PASS', 'PENDING', 'BLOCKED'].includes(status) || !actor) fail('check requiere <check-id>, --status PASS|PENDING|BLOCKED y --actor.');
    if (status === 'PASS' && !evidence.startsWith('file:')) fail('Un PASS requiere --evidence file:<ruta-relativa>.');
    if (evidence && !evidence.startsWith('file:')) fail('--evidence debe usar file:<ruta-relativa>.');
    if (status === 'PASS') {
      const evidencePath = path.resolve(directory, evidence.slice(5));
      if (!evidencePath.startsWith(`${directory}${path.sep}`) || !await exists(evidencePath)) fail(`No existe evidencia verificable: ${evidence}`);
    }
    const gatePath = path.join(directory, files.gates);
    const gates = await readJson(gatePath);
    const check = gates.checks.find((entry) => entry.id === checkId);
    if (!check) fail(`Check desconocido ${checkId} para ${gates.phase}.`);
    check.status = status;
    check.evidence = evidence;
    await atomicJson(gatePath, gates);
    const event = { event: 'gate.checked', intentId, timestamp: timestamp(), estimated: false, phase: gates.phase, checkId, status, evidence, actor };
    await appendEvent(directory, event);
    await writeAuditEntry(directory, `Gate ${checkId}`, [`- Estado: ${status}`, `- Evidencia: ${evidence || 'No disponible'}`, `- Actor: ${event.actor}`, `- Fecha: ${event.timestamp}`]);
    console.log(`Gate ${checkId}: ${status}`);
    return;
  }
  if (command === 'record-message') {
    const actor = String(options.actor ?? '');
    const content = options.stdin ? await new Promise(async (resolve, reject) => {
      try {
        const chunks = [];
        for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
        resolve(Buffer.concat(chunks).toString('utf8'));
      } catch (error) { reject(error); }
    }) : String(options.text ?? '');
    if (!['user', 'assistant'].includes(actor) || !content) fail('record-message requiere --actor user|assistant y --text <mensaje> o --stdin.');
    const event = { event: 'conversation.message', intentId, timestamp: timestamp(), estimated: false, actor, content };
    await appendEvent(directory, event);
    const quoted = content.split(/\r?\n/).map((line) => `> ${line}`).join('\n');
    await writeAuditEntry(directory, `Mensaje — ${actor} — ${event.timestamp}`, [quoted]);
    console.log(`Mensaje de ${actor} registrado (${event.id}).`);
    return;
  }
  if (command === 'approve') {
    if (!process.stdin.isTTY || !process.stdout.isTTY) fail('La aprobación debe realizarse en un terminal interactivo.');
    const action = String(options.action ?? '');
    const target = String(options.target ?? '');
    const actor = String(options.actor ?? '');
    if (!action || !target || !actor) fail('approve requiere --action, --target y --actor.');
    const phrase = `APPROVE ${intentId} ${action} ${target}`;
    const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await terminal.question(`Para autorizar ${action} sobre ${target}, escribe exactamente:\n${phrase}\n> `);
    terminal.close();
    if (answer.trim() !== phrase) fail('Aprobación cancelada: confirmación no coincide.');
    const approvalId = randomUUID();
    const event = { event: 'approval.granted', intentId, timestamp: timestamp(), estimated: false, approvalId, action, target, actor };
    await appendEvent(directory, event);
    await writeAuditEntry(directory, 'Aprobación concedida', [`- ID: \`${approvalId}\``, `- Acción: ${action}`, `- Alcance: ${target}`, `- Actor: ${actor}`, `- Fecha: ${event.timestamp}`]);
    console.log(JSON.stringify({ approvalId, action, target }, null, 2));
    return;
  }
  if (command === 'transition') {
    const toPhase = String(options.to ?? '');
    const approvalId = String(options.approval ?? '');
    assertPhase(toPhase);
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state) fail('No hay estado; usa init/adopt.');
    assertNoBlockingDecisions(reduced.decisions);
    const currentPhase = reduced.state.phase;
    if (phaseIds[phaseIds.indexOf(currentPhase) + 1] !== toPhase) fail(`Solo se permite avanzar de ${currentPhase} a ${phaseIds[phaseIds.indexOf(currentPhase) + 1] ?? '(fin)'}.`);
    const validation = await validateIntent(directory, { requireState: true });
    if (!validation.ok) fail(`Validación bloqueante:\n${validation.errors.join('\n')}`);
    await ensurePhaseArtifacts(directory, currentPhase);
    const approval = await requireApproval(directory, approvalId, 'phase-transition', toPhase);
    const recordedModel = String(options.model ?? process.env.AIDLC_MODEL ?? '').trim();
    const event = {
      event: 'phase.transitioned', intentId, timestamp: timestamp(), estimated: false,
      fromPhase: currentPhase, toPhase, approvalId, actor: approval.approval.actor,
      ...(recordedModel && !/^no disponible$/i.test(recordedModel) ? { model: recordedModel } : {}),
    };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await atomicJson(path.join(directory, files.gates), gateDocument(toPhase));
    await writeAuditEntry(directory, 'Transición de fase', [`- De: \`${currentPhase}\``, `- A: \`${toPhase}\``, `- Actor: usuario`, `- Aprobación: \`${approvalId}\``, `- Fecha: ${event.timestamp}`]);
    console.log(`Transición registrada: ${currentPhase} → ${toPhase}.`);
    return;
  }
  if (command === 'block') {
    const reason = String(options.reason ?? '');
    const actor = String(options.actor ?? '');
    if (!reason || !actor) fail('block requiere --reason y --actor.');
    const events = await readEvents(directory);
    const state = reduceState(intentId, events).state;
    if (!state || state.status !== 'ACTIVE') fail('Solo se puede bloquear un intent ACTIVE.');
    const event = { event: 'intent.blocked', intentId, timestamp: timestamp(), estimated: false, phase: state.phase, actor, reason };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent bloqueado', ['- Fase: ' + state.phase, '- Motivo: ' + reason, '- Actor: ' + actor, '- Fecha: ' + event.timestamp]);
    console.log('Intent bloqueado en ' + state.phase + '.');
    return;
  }
  if (command === 'resume') {
    const approvalId = String(options.approval ?? '');
    const events = await readEvents(directory);
    const state = reduceState(intentId, events).state;
    if (!state || state.status !== 'BLOCKED') fail('El intent no está bloqueado.');
    const approval = await requireApproval(directory, approvalId, 'resume', state.phase);
    const event = { event: 'intent.resumed', intentId, timestamp: timestamp(), estimated: false, phase: state.phase, actor: approval.approval.actor, approvalId };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent reanudado', ['- Fase: ' + state.phase, '- Aprobación: ' + approvalId, '- Fecha: ' + event.timestamp]);
    console.log('Intent reanudado en ' + state.phase + '.');
    return;
  }
  if (command === 'complete') {
    const approvalId = String(options.approval ?? '');
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    const state = reduced.state;
    assertNoBlockingDecisions(reduced.decisions);
    if (!state || state.status !== 'ACTIVE' || state.phase !== phaseIds.at(-1)) fail('El intent solo puede cerrarse ACTIVE y desde OUTCOME_REVIEW.');
    const validation = await validateIntent(directory, { requireState: true });
    if (!validation.ok) fail('Validación bloqueante:\n' + validation.errors.join('\n'));
    await ensurePhaseArtifacts(directory, state.phase);
    const approval = await requireApproval(directory, approvalId, 'intent-complete', state.phase);
    const recordedModel = String(options.model ?? process.env.AIDLC_MODEL ?? '').trim();
    const event = {
      event: 'intent.completed', intentId, timestamp: timestamp(), estimated: false,
      phase: state.phase, actor: approval.approval.actor, approvalId,
      ...(recordedModel && !/^no disponible$/i.test(recordedModel) ? { model: recordedModel } : {}),
    };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent completado', ['- Fase: ' + state.phase, '- Aprobación: ' + approvalId, '- Fecha: ' + event.timestamp]);
    console.log('Intent completado.');
    return;
  }
  if (command === 'authorize-action') {
    const action = String(options.action ?? '');
    const target = String(options.target ?? '');
    const approvalId = String(options.approval ?? '');
    if (!action || !target) fail('authorize-action requiere --action y --target.');
    await requireApproval(directory, approvalId, action, target);
    const event = { event: 'approval.consumed', intentId, timestamp: timestamp(), estimated: false, approvalId, action, target, actor: 'runtime' };
    await appendEvent(directory, event);
    await writeAuditEntry(directory, 'Aprobación consumida', [`- ID: \`${approvalId}\``, `- Acción: ${action}`, `- Alcance: ${target}`, `- Fecha: ${event.timestamp}`]);
    console.log(`Autorización validada y consumida: ${action} sobre ${target}.`);
    return;
  }
}

async function withIntentLock(directory, callback) {
  await mkdir(directory, { recursive: true });
  const lockDirectory = path.join(directory, '.intent-engine.lock');
  try {
    await mkdir(lockDirectory);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    let owner = null;
    try { owner = await readJson(path.join(lockDirectory, 'owner.json')); } catch {}
    let stale = false;
    if (owner?.pid) {
      try { process.kill(owner.pid, 0); } catch (probeError) { stale = probeError.code === 'ESRCH'; }
    } else {
      try { stale = Date.now() - (await stat(lockDirectory)).mtimeMs > 300_000; } catch {}
    }
    if (!stale) fail(`Hay otra operación del motor en curso (${lockDirectory}).`);
    await rm(lockDirectory, { recursive: true, force: true });
    await mkdir(lockDirectory);
  }
  await writeFile(path.join(lockDirectory, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  try { return await callback(); }
  finally { await rm(lockDirectory, { recursive: true, force: true }); }
}

async function cli() {
  const { command, directory: input } = parseArgs(process.argv.slice(2));
  const directory = resolveIntentDirectory(input);
  if (['status', 'validate'].includes(command)) return executeCli();
  return withIntentLock(directory, executeCli);
}

export { appendEvent, assertNoBlockingDecisions, phaseIds, readEvents, reduceState, validateIntent };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
