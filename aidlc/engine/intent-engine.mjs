#!/usr/bin/env node
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { access, appendFile, readFile, rename, writeFile, beginTrace, finishTrace, traceStep } from './execution-trace.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import readline from 'node:readline/promises';
import process from 'node:process';

const engineDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(engineDirectory, '../..');
const spaceName = process.env.AIDLC_SPACE ?? 'default';
if (!/^[a-zA-Z0-9_-]+$/.test(spaceName)) throw new Error('AIDLC_SPACE debe ser un nombre de espacio simple.');
const spaceRoot = path.join(repositoryRoot, 'aidlc/spaces', spaceName);
const phasesDirectory = path.join(spaceRoot, 'memory/phases');
const engineSchemasDirectory = path.join(engineDirectory, 'schemas');
const spaceSchemasDirectory = path.join(spaceRoot, 'memory/schemas');
import ts from 'typescript';
import Ajv2020Module from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
/** @type {any} */
const Ajv2020 = Ajv2020Module.default ?? Ajv2020Module;
/** @type {any} */
const addFormats = addFormatsModule.default ?? addFormatsModule;
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

/**
 * Tipos del motor (el molde JSON autoritativo sigue siendo schemas/*.schema.json).
 * @typedef {Record<string, any>} RuntimeEvent
 * @typedef {{ id: string, name?: string, description?: string }} PhaseDefinition
 * @typedef {{ phase: string, requiredArtifacts?: string[], checks: Array<{ id: string, description?: string }> }} GatePolicyPhase
 * @typedef {{ version: number, phases: GatePolicyPhase[] }} GatePolicy
 * @typedef {{ version: number, phase: string, checks: Array<{ id: string, description?: string, status: string, evidence: string }> }} GateDocument
 * @typedef {{ version?: number, intentId: string, phase: string, status: string, sequence: number, updatedAt?: string, sourceEvent?: string }} IntentStateProjection
 * @typedef {{ id: string, question: string, requiresUser: boolean, status: string, source?: string, resolution?: string }} DecisionItem
 * @typedef {{ state: IntentStateProjection | null, approvals: Map<string, RuntimeEvent>, consumed: Set<string>, decisions: Map<string, DecisionItem> }} ReducedState
 */

const lifecycle = JSON.parse(await readFile(path.join(phasesDirectory, 'intent-lifecycle.json'), 'utf8'));
const lifecycleSchema = JSON.parse(await readFile(path.join(engineSchemasDirectory, 'intent-lifecycle.schema.json'), 'utf8'));
const validateLifecycle = ajv.compile(lifecycleSchema);
if (!validateLifecycle(lifecycle)) throw new Error(`intent-lifecycle.json inválido: ${ajv.errorsText(validateLifecycle.errors)}`);
const phaseList = lifecycle.phases;
const phaseIds = phaseList.map((phase) => phase.id);
const gatePolicy = JSON.parse(await readFile(path.join(phasesDirectory, 'phase-gate-policy.json'), 'utf8'));
const gatePolicySchema = JSON.parse(await readFile(path.join(engineSchemasDirectory, 'phase-gate-policy.schema.json'), 'utf8'));
const validateGatePolicy = ajv.compile(gatePolicySchema);
if (!validateGatePolicy(gatePolicy)) throw new Error(`phase-gate-policy.json inválido: ${ajv.errorsText(validateGatePolicy.errors)}`);
const phaseTemplates = Object.fromEntries(gatePolicy.phases.map(({ phase, checks }) => [phase, checks]));
if (new Set(phaseIds).size !== phaseIds.length) throw new Error('El catálogo de fases debe contener IDs únicos.');
for (const phase of phaseIds) if (!phaseTemplates[phase]) throw new Error(`No hay gate-policy configurada para la fase ${phase}.`);
for (const phase of Object.keys(phaseTemplates)) if (!phaseIds.includes(phase)) throw new Error(`La gate-policy contiene una fase ausente del catálogo: ${phase}.`);

const files = {
  events: 'runtime-events.jsonl',
  state: 'intent-state.json',
  gates: 'checklist-fase-actual.json',
  decisions: 'decisions.json',
  intent: 'intent.md',
  audit: 'audit.md',
  backlog: 'backlog.json',
  traceability: 'traceability.json',
};

const usage = `Usage:
  npm run intent-engine -- init <intent-directory> [--model <model-id>]
  npm run intent-engine -- adopt <intent-directory> --phase <PHASE> [--model <model-id>]
  npm run intent-engine -- status <intent-directory> [--next]
  npm run intent-engine -- validate <intent-directory>
  npm run intent-engine -- check <intent-directory> <check-id> --status PASS|PENDING|BLOCKED --actor <name> [--evidence file:<relative-file>]
  npm run intent-engine -- record-message <intent-directory> --actor user|assistant --text <exact-message>
  npm run intent-engine -- approve <intent-directory> --action <action> --target <scope> --actor <name>
  npm run intent-engine -- transition <intent-directory> --to <PHASE> --approval <approval-id> [--model <model-id>]
  npm run intent-engine -- model <intent-directory> --model <model-id> --actor <name>
  npm run intent-engine -- block <intent-directory> --reason <text> --actor <name>
  npm run intent-engine -- resume <intent-directory> --approval <approval-id>
  npm run intent-engine -- complete <intent-directory> --approval <approval-id> [--model <model-id>]
  npm run intent-engine -- decision <intent-directory> add --id <id> --question <text> --requires-user true|false --source <reference> --actor <name>
  npm run intent-engine -- decision <intent-directory> resolve --id <id> --resolution <text> --actor <name>
  npm run intent-engine -- authorize-action <intent-directory> --action <action> --target <scope> --approval <approval-id>
  npm run intent-engine -- sync <intent-directory>
  npm run intent-engine -- analyze-code <intent-directory> <path>... [--include <path,path>]`;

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

/** @param {string} message @returns {never} */
function fail(message) {
  void traceStep('rechaza la operación por una comprobación bloqueante en', 'fail', 'method',
    { method: 'fail', status: 'error', code: 'PRECONDITION_FAILED' });
  throw new Error(message);
}

const unavailableModelPattern = /^(?:no disponible|no registrado|unknown|none|null|n\/a)$/i;

function isRecordedModel(value) {
  return typeof value === 'string' && value.trim() !== '' && !unavailableModelPattern.test(value.trim());
}

function submittedModel(options = {}) {
  const option = typeof options.model === 'string' ? options.model.trim() : '';
  if (option && option !== 'true') return option;
  const environment = typeof process.env.AIDLC_MODEL === 'string' ? process.env.AIDLC_MODEL.trim() : '';
  return environment || null;
}

/** @param {RuntimeEvent[]} [events] @returns {string | null} */
function lastRecordedModel(events = []) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (isRecordedModel(events[index].model)) return events[index].model.trim();
  }
  return null;
}

/** @param {Record<string, any>} [options] @param {RuntimeEvent[]} [events] @returns {string} */
function resolveModel(options = {}, events = []) {
  const submitted = submittedModel(options);
  if (isRecordedModel(submitted)) return submitted;
  return lastRecordedModel(events) ?? 'No disponible';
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

/** @param {string} directory @param {RuntimeEvent} event @returns {Promise<RuntimeEvent>} */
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

/** @param {string} directory @returns {Promise<RuntimeEvent[]>} */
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

/** @param {string} intentId @param {RuntimeEvent[]} events @returns {ReducedState} */
function reduceState(intentId, events) {
  void traceStep('reconstruye el estado desde', files.events, 'file', { method: 'reduceState', status: 'start' });
  let state = null;
  const approvals = new Map();
  const consumed = new Set();
  const decisions = new Map();
  for (const event of events) {
    void traceStep('reproduce el evento histórico ' + event.event, files.events, 'file',
      { method: 'reduceState', eventType: event.event, phase: event.phase ?? event.toPhase });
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
      const previousSequence = state?.sequence ?? -1;
      if (state && event.event === 'intent.opened') fail('El registro contiene más de un intent.opened.');
      state = { phase: event.phase, status: 'ACTIVE', sequence: previousSequence + 1, sourceEvent: event.event };
    } else if (event.event === 'phase.entered' && !state) {
      assertPhase(event.phase);
      state = { phase: event.phase, status: 'ACTIVE', sequence: 0, sourceEvent: event.event };
    } else if (event.event === 'phase.transitioned') {
      if (!state) fail('No se puede transicionar antes de abrir o adoptar el intent.');
      if (state.status !== 'ACTIVE') fail('El intent no está ACTIVE; reanúdalo con aprobación antes de transicionar.');
      const currentState = state;
      assertPhase(event.fromPhase);
      assertPhase(event.toPhase);
      const fromIndex = phaseIds.indexOf(event.fromPhase);
      if (currentState.phase !== event.fromPhase) fail(`Evento ${event.id ?? ''} parte de ${event.fromPhase}, pero el estado es ${currentState.phase}.`);
      if (phaseIds[fromIndex + 1] !== event.toPhase) fail(`Salto de fase no permitido: ${event.fromPhase} → ${event.toPhase}.`);
      if (!event.approvalId || !approvals.has(event.approvalId) || consumed.has(event.approvalId)) fail('Transición sin aprobación válida, coincidente y no consumida.');
      const approval = approvals.get(event.approvalId);
      if (approval.action !== 'phase-transition' || approval.target !== event.toPhase) fail('La aprobación no corresponde a esta transición.');
      consumed.add(event.approvalId);
      state = { phase: event.toPhase, status: 'ACTIVE', sequence: state.sequence + 1, sourceEvent: event.id };
    } else if (event.event === 'intent.blocked') {
      if (!state || state.status !== 'ACTIVE') fail('Solo un intent activo puede quedar bloqueado.');
      const blockedState = state;
      state = { ...blockedState, status: 'BLOCKED', sourceEvent: event.id };
    } else if (event.event === 'intent.resumed') {
      if (!state || state.status !== 'BLOCKED') fail('Solo un intent bloqueado puede reanudarse.');
      const approval = approvals.get(event.approvalId);
      if (!approval || consumed.has(event.approvalId) || approval.action !== 'resume' || approval.target !== state.phase) fail('Reanudación sin aprobación válida para la fase activa.');
      consumed.add(event.approvalId);
      const resumedState = state;
      state = { ...resumedState, status: 'ACTIVE', sourceEvent: event.id };
    } else if (event.event === 'intent.completed') {
      if (!state || state.status !== 'ACTIVE' || state.phase !== phaseIds.at(-1)) fail('Solo se puede completar un intent activo en la última fase.');
      const approval = approvals.get(event.approvalId);
      if (!approval || consumed.has(event.approvalId) || approval.action !== 'intent-complete' || approval.target !== state.phase) fail('Cierre sin aprobación válida para la última fase.');
      consumed.add(event.approvalId);
      const completedState = state;
      state = { ...completedState, status: 'COMPLETED', sourceEvent: event.id };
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
  void traceStep('ha reconstruido el estado', files.state, 'file',
    { method: 'reduceState', phase: state?.phase, status: 'success', result: state?.status ?? 'SIN_ESTADO' });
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

/** @param {string} phase @returns {GateDocument} */
function gateDocument(phase) {
  void traceStep('consulta la plantilla de ' + phase, 'phase-gate-policy.json', 'config',
    { method: 'gateDocument', phase, status: 'start' });
  if (!phaseTemplates[phase]) fail(`No hay plantilla de gates para ${phase}; configura phase-gate-policy.json.`);
  return { version: 1, phase, checks: phaseTemplates[phase].map((check) => ({ ...check, status: 'PENDING', evidence: '' })) };
}

/** @param {string} intentText @returns {string[]} */
function extractCriteria(intentText) {
  const section = intentText.split(/^##\s+(?:\d+\.\s*)?Criterios de aceptación\s*$/im)[1]?.split(/^##\s+/m)[0] ?? '';
  return section
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:[-*+]|\d+\.)\s+/.test(line))
    .map((line) => line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, '').trim())
    .filter(Boolean);
}

/** @param {string} text @returns {string} */
function normalizeQuestion(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?.,;:()"]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** @param {string} intentText @returns {string[]} */
function extractOpenQuestions(intentText) {
  const section = intentText
    .split(/^##\s+(?:\d+\.\s*)?(?:Aspectos a concretar|Preguntas pendientes|Decisiones pendientes|Decisiones y preguntas)\s*$/im)[1]
    ?.split(/^##\s+/m)[0] ?? '';
  return section
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:[-*+]|\d+\.)\s+/.test(line))
    .map((line) => line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, '').trim())
    .filter((line) => line.includes('?'))
    .map((line) => line.slice(0, line.indexOf('?') + 1).trim());
}

/** @param {string} directory @returns {Promise<boolean>} */
async function ensureTraceabilitySkeleton(directory) {
  const tracePath = path.join(directory, files.traceability);
  if (await exists(tracePath)) return false;
  const intentText = await readFile(path.join(directory, files.intent), 'utf8').catch(() => '');
  const criteria = extractCriteria(intentText);
  if (!criteria.length) return false;
  await atomicJson(tracePath, {
    version: 1,
    links: criteria.map((criterion) => ({
      criterion, backlogItemIds: [], codeFiles: [], evidenceFiles: [], verification: 'PENDING',
    })),
  });
  return true;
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
        ...(isRecordedModel(event.model) ? ['- Modelo: `' + event.model + '`'] : []),
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'model.changed') {
      await writeAuditEntry(directory, 'Cambio de modelo', [
        '- Fase: ' + event.phase,
        '- Modelo anterior: ' + (event.previousModel ?? 'No disponible'),
        '- Modelo nuevo: ' + event.model,
        '- Actor: ' + event.actor,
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
        ...(isRecordedModel(event.model) ? ['- Modelo: `' + event.model + '`'] : []),
        '- Fecha: ' + event.timestamp,
      ]);
    } else if (event.event === 'intent.opened' || event.event === 'intent.adopted') {
      await writeAuditEntry(directory, event.event === 'intent.opened' ? 'Intent inicializado' : 'Intent adoptado por el motor', [
        '- Fase: ' + event.phase,
        '- Actor: ' + (event.actor ?? 'runtime'),
        ...(isRecordedModel(event.model) ? ['- Modelo: `' + event.model + '`'] : []),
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
        ...(isRecordedModel(event.model) ? ['- Modelo: `' + event.model + '`'] : []),
        '- Fecha: ' + event.timestamp,
      ]);
    }
  }
}

/** @param {string} directory @param {string} intentId @param {RuntimeEvent[]} events */
async function renderAuditTables(directory, intentId, events) {
  const auditPath = path.join(directory, files.audit);
  let audit = await readFile(auditPath, 'utf8').catch(() => '');
  if (!audit) audit = '# Auditoría\n\n## Eventos del motor determinista\n';
  if (!audit.includes('## Eventos del motor determinista')) audit += '\n## Eventos del motor determinista\n';
  const cell = (value) => {
    const text = String(value ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();
    return text || '—';
  };
  const decisions = [...reduceState(intentId, events).decisions.values()]
    .sort((a, b) => a.id.localeCompare(b.id));
  const transitions = events.filter((event) => event.event === 'phase.transitioned');
  const block = [
    '<!-- motor-tables:start -->',
    '### Decisiones registradas (generado automáticamente por sync)',
    '',
    '| ID | Estado | Requiere usuario | Pregunta | Resolución |',
    '| --- | --- | --- | --- | --- |',
    ...(decisions.length
      ? decisions.map((decision) => `| ${cell(decision.id)} | ${cell(decision.status)} | ${decision.requiresUser ? 'Sí' : 'No'} | ${cell(decision.question)} | ${cell(decision.resolution)} |`)
      : ['| — | — | — | Sin decisiones registradas. | — |']),
    '',
    '### Transiciones de fase (generado automáticamente por sync)',
    '',
    '| # | Desde | Hacia | Aprobación | Fecha |',
    '| --- | --- | --- | --- | --- |',
    ...(transitions.length
      ? transitions.map((event, index) => `| ${index + 1} | ${cell(event.fromPhase)} | ${cell(event.toPhase)} | ${cell(event.approvalId)} | ${cell(event.timestamp)} |`)
      : ['| — | — | — | Sin transiciones registradas. | — |']),
    '<!-- motor-tables:end -->',
  ].join('\n');
  const start = audit.indexOf('<!-- motor-tables:start -->');
  const end = audit.indexOf('<!-- motor-tables:end -->');
  audit = start >= 0 && end > start
    ? audit.slice(0, start) + block + audit.slice(end + '<!-- motor-tables:end -->'.length)
    : audit.replace(/\s*$/, '\n\n') + block + '\n';
  await writeFile(auditPath, audit);
}

async function validateWithSchema(value, schemaRelativePath, label, errors) {
  const before = errors.length;
  await traceStep('comprueba ' + label + ' contra', path.basename(schemaRelativePath), 'schema',
    { method: 'validateWithSchema', status: 'start' });
  const schemaPath = path.join(engineDirectory, schemaRelativePath);
  const schema = JSON.parse(await readFile(schemaPath, 'utf8'));
  const validate = ajv.compile(schema);
  if (!validate(value)) {
    for (const error of validate.errors ?? []) errors.push(`${label} ${error.instancePath || '/'} ${error.message}`);
  }
  await traceStep('ha comprobado el formato de ' + label + ' con', path.basename(schemaRelativePath), 'schema',
    { method: 'validateWithSchema', status: errors.length === before ? 'success' : 'error',
      result: errors.length === before ? 'VALIDO' : 'FORMATO_INVALIDO' });
}

// Nombres históricos de evidencia por fase citados en eventos ya firmados.
// Los eventos no se reescriben: validate acepta el nombre canónico actual como equivalente.
const renamedEvidenceFiles = {
  'construction-evidence.md': 'construccion-evidencia.md',
  'construction-report.md': 'construccion-evidencia.md',
  'technical-review-evidence.md': 'revision-tecnica-evidencia.md',
  'business-validation-evidence.md': 'validacion-negocio-evidencia.md',
  'business-validation.md': 'validacion-negocio-evidencia.md',
};

/** @param {string} directory @param {string} evidencePath @returns {Promise<boolean>} */
async function evidenceFileExists(directory, evidencePath) {
  if (await exists(evidencePath)) return true;
  const alias = renamedEvidenceFiles[path.basename(evidencePath)];
  return alias ? exists(path.join(path.dirname(evidencePath), alias)) : false;
}

async function validateIntent(directory, { requireState = false } = {}) {
  await traceStep('inicia la validación estructural y de relaciones de', files.intent, 'file',
    { method: 'validateIntent', status: 'start' });
  const errors = [];
  const warnings = [];
  const intentId = path.basename(directory).split('-')[0];
  const events = await readEvents(directory);
  let statePhase = null;
  const activeSchema = (name) => path.relative(engineDirectory, path.join(spaceSchemasDirectory, name));
  const auditText = await readFile(path.join(directory, files.audit), 'utf8').catch(() => '');
  for (let index = 0; index < events.length; index += 1) {
    await validateWithSchema(events[index], activeSchema('runtime-events.schema.json'), `${files.events}:${index + 1}`, errors);
  }
  for (const event of events) {
    const before = errors.length;
    if (event.id && ['intent.opened', 'intent.adopted', 'conversation.message', 'decision.opened', 'decision.resolved', 'phase.transitioned', 'model.changed', 'gate.checked', 'approval.granted', 'approval.consumed', 'intent.blocked', 'intent.resumed', 'intent.completed'].includes(event.event) && !auditText.includes(event.timestamp)) {
      errors.push(files.audit + ' no registra el evento ' + event.event + ' de ' + event.timestamp + '; ejecuta sync.');
    }
    await traceStep('comprueba la presencia de ' + event.event + ' en', files.audit, 'file',
      { method: 'validateIntent', status: before === errors.length ? 'success' : 'error', eventType: event.event });
  }
  const statePath = path.join(directory, files.state);
  if (await exists(statePath)) {
    const state = await readJson(statePath);
    statePhase = state.phase;
    await validateWithSchema(state, 'schemas/intent-state.schema.json', files.state, errors);
    try {
      const reduced = reduceState(state.intentId, events).state;
      if (!reduced || reduced.phase !== state.phase || reduced.sequence !== state.sequence || reduced.status !== state.status) {
        errors.push(`${files.state} no coincide con la proyección del registro de eventos.`);
      }
      await traceStep('contrasta fase, secuencia y estado con el diario en', files.state, 'file',
        { method: 'validateIntent', phase: state.phase,
          status: reduced && reduced.phase === state.phase && reduced.sequence === state.sequence && reduced.status === state.status ? 'success' : 'error' });
    } catch (error) { errors.push(error.message); }
  } else if (requireState) errors.push(`Falta ${files.state}; ejecuta init/adopt para habilitar transiciones controladas.`);
  else warnings.push(`Falta ${files.state}; no hay control persistente de fase para este intent.`);

  const gatesPath = path.join(directory, files.gates);
  if (await exists(gatesPath)) {
    const gates = await readJson(gatesPath);
    await validateWithSchema(gates, 'schemas/checklist-fase-actual.schema.json', files.gates, errors);
    if (await exists(statePath) && gates.phase !== (await readJson(statePath)).phase) errors.push(`${files.gates} está en ${gates.phase}, pero el intent está en otra fase; ejecuta sync.`);
    const loggedChecks = new Map(events.filter((event) => event.event === 'gate.checked' && event.phase === gates.phase).map((event) => [event.checkId, event]));
    for (const check of gates.checks ?? []) {
      const before = errors.length;
      await traceStep('contrasta el gate con los eventos y su evidencia', check.id, 'check',
        { method: 'validateIntent', phase: gates.phase, status: 'start' });
      const logged = loggedChecks.get(check.id);
      if (check.status !== (logged?.status ?? 'PENDING') || (check.status !== 'PENDING' && check.evidence !== logged?.evidence)) {
        errors.push(`Gate ${check.id}: ${files.gates} no coincide con runtime-events.jsonl; ejecuta sync o registra el cambio con check.`);
      }
      if (check.status === 'PASS') {
        if (!check.evidence) errors.push(`Gate ${check.id}: PASS requiere evidencia.`);
        else if (check.evidence.startsWith('file:')) {
          const evidencePath = path.resolve(directory, check.evidence.slice(5));
          if (!evidencePath.startsWith(`${directory}${path.sep}`) || !await evidenceFileExists(directory, evidencePath)) errors.push(`Gate ${check.id}: evidencia no encontrada o fuera del intent (${check.evidence}).`);
        } else errors.push(`Gate ${check.id}: la evidencia PASS debe usar file:<ruta-relativa> verificable.`);
      }
      await traceStep('ha contrastado el gate', check.id, 'check',
        { method: 'validateIntent', phase: gates.phase, status: before === errors.length ? 'success' : 'error',
          result: 'Estado registrado: ' + check.status });
    }
  } else if (await exists(statePath)) errors.push(`Falta ${files.gates}; ejecuta sync.`);

  const schemaFiles = [
    ['backlog.json', 'backlog.schema.json'],
    ['risk-register.json', 'risk-register.schema.json'],
    ['visual-evidence.json', 'visual-evidence.schema.json'],
    ['quality-review.json', 'quality-review.schema.json'],
  ];
  const documents = {};
  for (const [filename, schema] of schemaFiles) {
    const file = path.join(directory, filename);
    if (await exists(file)) {
      documents[filename] = await readJson(file);
      await validateWithSchema(documents[filename], activeSchema(schema), filename, errors);
    }
  }

  const backlogDocument = documents['backlog.json'];
  if (backlogDocument) {
    const items = [];
    const visitItem = (item) => { items.push(item); for (const story of item.stories ?? []) visitItem(story); };
    for (const item of backlogDocument.items ?? []) visitItem(item);
    const seen = new Set();
    const duplicated = new Set();
    for (const item of items) {
      await traceStep('comprueba que el ID no esté duplicado', item.id, 'backlog',
        { method: 'validateIntent', status: seen.has(item.id) ? 'error' : 'success' });
      if (seen.has(item.id)) duplicated.add(item.id);
      seen.add(item.id);
    }
    for (const id of duplicated) errors.push(`backlog.json: ID duplicado ${id}.`);
    const byId = new Map(items.map((item) => [item.id, item]));
    for (const item of items) for (const dep of item.dependsOn ?? []) {
      await traceStep('comprueba la dependencia ' + dep + ' de', item.id, 'backlog',
        { method: 'validateIntent', status: dep !== item.id && byId.has(dep) ? 'success' : 'error' });
      if (dep === item.id) errors.push(`backlog.json: ${item.id} depende de sí mismo.`);
      else if (!byId.has(dep)) errors.push(`backlog.json: ${item.id} depende de ${dep}, que no existe.`);
    }
    const visiting = new Set();
    const visited = new Set();
    const stack = [];
    const visitDeps = (id) => {
      if (visited.has(id)) return;
      if (visiting.has(id)) {
        errors.push(`backlog.json: dependencia circular (${[...stack, id].join(' → ')}).`);
        return;
      }
      visiting.add(id);
      stack.push(id);
      for (const dep of byId.get(id)?.dependsOn ?? []) if (byId.has(dep) && dep !== id) visitDeps(dep);
      stack.pop();
      visiting.delete(id);
      visited.add(id);
    };
    for (const item of items) {
      const before = errors.length;
      visitDeps(item.id);
      await traceStep('comprueba ciclos de dependencias desde', item.id, 'backlog',
        { method: 'validateIntent', status: before === errors.length ? 'success' : 'error' });
    }
  }

  const riskDocument = documents['risk-register.json'];
  if (riskDocument) for (const risk of riskDocument.risks ?? []) {
    if (!risk.reportFile) continue;
    const reportPath = path.resolve(directory, risk.reportFile);
    const before = errors.length;
    if (!reportPath.startsWith(`${directory}${path.sep}`) || !await exists(reportPath)) {
      errors.push(`risk-register.json: ${risk.id} declara un reportFile inexistente (${risk.reportFile}).`);
    }
    await traceStep('comprueba el informe del riesgo ' + risk.id + ' en', 'risk-register.json', 'file',
      { method: 'validateIntent', status: before === errors.length ? 'success' : 'error' });
  }

  const visualDocument = documents['visual-evidence.json'];
  if (visualDocument) for (const criterion of visualDocument.criteria ?? []) {
    for (const evidence of criterion.evidence ?? []) {
      const before = errors.length;
      const inIntent = path.resolve(directory, evidence);
      const inVisual = path.resolve(directory, 'visual-evidence', evidence);
      const inside = (candidate) => candidate.startsWith(`${directory}${path.sep}`);
      if (!inside(inIntent) && !inside(inVisual)) {
        errors.push(`visual-evidence.json: el criterio ${criterion.id} cita evidencia fuera del intent (${evidence}).`);
      } else if (!await exists(inIntent) && !await exists(inVisual)) {
        errors.push(`visual-evidence.json: el criterio ${criterion.id} cita evidencia inexistente (${evidence}).`);
      }
      await traceStep('comprueba una evidencia visual del criterio ' + criterion.id + ' en', 'visual-evidence.json', 'file',
        { method: 'validateIntent', status: before === errors.length ? 'success' : 'error' });
    }
  }

  const qualityDocument = documents['quality-review.json'];
  if (qualityDocument) for (const reviewed of qualityDocument.reviewedFiles ?? []) {
    if (!reviewed.file) continue;
    await traceStep('comprueba la vigencia de la revisión de ' + reviewed.file + ' en', 'quality-review.json', 'file',
      { method: 'validateIntent', status: 'start' });
    let reviewedPath = null;
    for (const candidate of [path.resolve(repositoryRoot, reviewed.file), path.resolve(repositoryRoot, '..', reviewed.file)]) {
      if (await exists(candidate)) { reviewedPath = candidate; break; }
    }
    if (!reviewedPath) {
      warnings.push(`quality-review.json: el archivo revisado ya no existe (${reviewed.file}); la revisión puede estar caducada.`);
      await traceStep('detecta una fuente revisada que ya no existe en', 'quality-review.json', 'file',
        { method: 'validateIntent', status: 'warning', code: 'REVIEW_SOURCE_MISSING' });
      continue;
    }
    if (reviewed.sha256) {
      const digest = createHash('sha256').update(await readFile(reviewedPath)).digest('hex');
      if (digest !== reviewed.sha256) warnings.push(`quality-review.json caducado: ${reviewed.file} cambió desde la revisión.`);
      await traceStep(digest !== reviewed.sha256 ? 'detecta una revisión caducada en' : 'confirma que la fuente revisada no cambió en',
        'quality-review.json', 'file', { method: 'validateIntent', status: digest !== reviewed.sha256 ? 'warning' : 'success' });
    }
  }

  const decisionsPath = path.join(directory, files.decisions);
  if (await exists(decisionsPath)) {
    const decisionsDocument = await readJson(decisionsPath);
    await validateWithSchema(decisionsDocument, 'schemas/decisions.schema.json', files.decisions, errors);
    const reducedDecisions = [...reduceState(intentId, events).decisions.values()];
    if (JSON.stringify(reducedDecisions) !== JSON.stringify(decisionsDocument.items)) errors.push(files.decisions + ' no coincide con los eventos; ejecuta sync.');
    await traceStep('contrasta las decisiones con el diario en', files.decisions, 'file',
      { method: 'validateIntent', status: JSON.stringify(reducedDecisions) === JSON.stringify(decisionsDocument.items) ? 'success' : 'error' });
    for (const decision of decisionsDocument.items ?? []) {
      await traceStep('consulta el estado de la decisión', decision.id, 'decision',
        { method: 'validateIntent', result: decision.status, status: 'info' });
    }
  } else if (requireState) errors.push('Falta ' + files.decisions + '; registra explícitamente las decisiones abiertas antes de avanzar.');

  const intentMarkdown = await readFile(path.join(directory, files.intent), 'utf8').catch(() => '');
  if (intentMarkdown) {
    const registeredQuestions = [...reduceState(intentId, events).decisions.values()]
      .map((decision) => normalizeQuestion(decision.question ?? ''));
    let questionIndex = 0;
    for (const question of extractOpenQuestions(intentMarkdown)) {
      questionIndex++;
      const normalized = normalizeQuestion(question);
      const registered = registeredQuestions.some((candidate) =>
        candidate && normalized.length >= 15 &&
        (candidate === normalized || candidate.includes(normalized) || normalized.includes(candidate)));
      if (!registered) warnings.push(`Pregunta en ${files.intent} sin decisión registrada: ${question.slice(0, 100)}`);
      await traceStep('contrasta la pregunta ' + questionIndex + ' con las decisiones registradas en', files.intent, 'file',
        { method: 'validateIntent', status: registered ? 'success' : 'warning',
          code: registered ? 'QUESTION_REGISTERED' : 'QUESTION_WITHOUT_DECISION' });
    }
  }

  const traceFile = path.join(directory, files.traceability);
  if (await exists(traceFile)) {
    const trace = await readJson(traceFile);
    await validateWithSchema(trace, 'schemas/traceability.schema.json', files.traceability, errors);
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
      const before = errors.length;
      await traceStep('comprueba criterio, tareas y evidencias del enlace ' + (index + 1) + ' en', files.traceability, 'file',
        { method: 'validateIntent', status: 'start' });
      if (!acceptanceSection.includes(link.criterion)) errors.push(`${files.traceability} link ${index + 1}: criterio no encontrado en intent.md.`);
      for (const itemId of link.backlogItemIds ?? []) if (!itemIds.has(itemId)) errors.push(`${files.traceability} link ${index + 1}: backlog ID inexistente ${itemId}.`);
      if (link.verification === 'PASS' && !link.evidenceFiles?.length) errors.push(`${files.traceability} link ${index + 1}: PASS requiere evidencia.`);
      if (link.verification === 'PASS') for (const evidence of link.evidenceFiles ?? []) {
        const evidencePath = path.resolve(directory, evidence);
        if (!evidencePath.startsWith(`${directory}${path.sep}`) || !await evidenceFileExists(directory, evidencePath)) errors.push(`${files.traceability} link ${index + 1}: evidencia no encontrada/fuera del intent (${evidence}).`);
      }
      if (link.verification === 'PASS') for (const source of link.codeFiles ?? []) {
        const sourcePath = path.resolve(repositoryRoot, source);
        if (!sourcePath.startsWith(`${repositoryRoot}${path.sep}`) || !await exists(sourcePath)) errors.push(`${files.traceability} link ${index + 1}: fichero de código no encontrado/fuera del repo (${source}).`);
      }
      await traceStep('ha comprobado el enlace ' + (index + 1) + ' de', files.traceability, 'file',
        { method: 'validateIntent', status: before === errors.length ? 'success' : 'error' });
    }
  } else if (statePhase && phaseIds.indexOf(statePhase) >= phaseIds.indexOf('SPECIFICATION')) {
    errors.push(`Falta ${files.traceability}; desde SPECIFICATION la trazabilidad requisito→backlog es obligatoria.`);
  } else warnings.push(`Falta ${files.traceability}; la trazabilidad requisito→backlog→código/evidencia no se comprueba.`);

  await traceStep('finaliza la validación de relaciones de', files.intent, 'file',
    { method: 'validateIntent', status: errors.length ? 'error' : warnings.length ? 'warning' : 'success',
      result: errors.length + ' errores; ' + warnings.length + ' avisos' });
  return { ok: errors.length === 0, errors, warnings };
}

async function ensurePhaseArtifacts(directory, phase) {
  await traceStep('consulta los artefactos y gates requeridos para ' + phase + ' en', 'phase-gate-policy.json', 'config',
    { method: 'ensurePhaseArtifacts', phase, status: 'start' });
  const checks = phaseTemplates[phase] ?? [];
  const blockers = [];
  const requiredArtifacts = gatePolicy.phases.find((entry) => entry.phase === phase)?.requiredArtifacts ?? [];
  for (const artifact of requiredArtifacts) {
    const before = blockers.length;
    const artifactPath = path.resolve(directory, artifact);
    if (!artifactPath.startsWith(`${directory}${path.sep}`) || !await exists(artifactPath)) blockers.push(`artefacto requerido ausente/fuera del intent: ${artifact}`);
    await traceStep('comprueba el artefacto requerido', artifact, 'file',
      { method: 'ensurePhaseArtifacts', phase, status: before === blockers.length ? 'success' : 'error' });
  }
  for (const check of checks) {
    const before = blockers.length;
    const gate = (await readJson(path.join(directory, files.gates))).checks.find((entry) => entry.id === check.id);
    if (!gate || gate.status !== 'PASS') blockers.push(`${check.id} no está PASS`);
    else if (!gate.evidence.startsWith('file:')) blockers.push(`${check.id} carece de evidencia verificable`);
    await traceStep('comprueba si el gate permite avanzar', check.id, 'check',
      { method: 'ensurePhaseArtifacts', phase, status: before === blockers.length ? 'success' : 'error',
        result: gate?.status ?? 'NO_DISPONIBLE' });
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
  const open = [...decisions.values()].filter((decision) => {
    const blocks = decision.requiresUser && decision.status === 'OPEN';
    void traceStep('comprueba si bloquea el avance la decisión', decision.id, 'decision',
      { method: 'assertNoBlockingDecisions', status: blocks ? 'warning' : 'success',
        result: blocks ? 'REQUIERE_RESPUESTA_USUARIO' : 'NO_BLOQUEA' });
    return blocks;
  });
  if (open.length) fail('Decisiones que requieren respuesta del usuario: ' + open.map((decision) => decision.id + ': ' + decision.question).join('; '));
}

async function findApproval(directory, approvalId) {
  const events = await readEvents(directory);
  const reduced = reduceState(path.basename(directory).split('-')[0], events);
  return { approval: reduced.approvals.get(approvalId), consumed: reduced.consumed.has(approvalId), events };
}

async function requireApproval(directory, approvalId, action, target) {
  await traceStep('busca la aprobación ' + approvalId + ' para ' + action + ' en', files.events, 'file',
    { method: 'requireApproval', status: 'start' });
  const found = await findApproval(directory, approvalId);
  await traceStep('comprueba que la aprobación exista y no esté consumida en', files.events, 'file',
    { method: 'requireApproval', status: found.approval && !found.consumed ? 'success' : 'error' });
  if (!found.approval || found.consumed) fail('Aprobación inexistente o ya consumida.');
  if (found.approval.action !== action || found.approval.target !== target) fail(`Aprobación no coincide: se necesita ${action} sobre ${target}.`);
  await traceStep('ha comprobado acción y alcance de la aprobación en', files.events, 'file',
    { method: 'requireApproval', status: 'success' });
  return found;
}

const analyzableExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const isAnalyzableFile = (name) => analyzableExtensions.has(path.extname(name).toLowerCase())
  && !/(\.spec\.|\.test\.)/.test(name);

async function collectSourceFiles(directory, collected = []) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory() && !['node_modules', 'dist', '.angular', '.git'].includes(entry.name)) {
      await collectSourceFiles(entryPath, collected);
    } else if (entry.isFile() && isAnalyzableFile(entry.name)) {
      collected.push(entryPath);
    }
  }
  return collected;
}

const isFunctionLike = (node) => ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) ||
  ts.isConstructorDeclaration(node) || ts.isGetAccessorDeclaration(node) ||
  ts.isFunctionExpression(node) || ts.isArrowFunction(node);

function nodeComplexity(functionNode) {
  let complexity = 1;
  const visit = (node) => {
    if (node !== functionNode && isFunctionLike(node)) return;
    if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node) ||
      ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node) ||
      ts.isCatchClause(node) || ts.isConditionalExpression(node) || ts.isCaseClause(node)) complexity += 1;
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) complexity += 1;
    ts.forEachChild(node, visit);
  };
  visit(functionNode.body ?? functionNode);
  return complexity;
}

function nodeName(node) {
  if (node.name) return node.name.getText();
  const parent = node.parent;
  if (parent && (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent))) return parent.name.getText();
  return 'anónima';
}

/** @param {string} directory @param {string[]} includePaths */
async function analyzeCode(directory, includePaths) {
  const workspaceRoot = path.resolve(repositoryRoot, '..');
  const files = [];
  for (const includePath of includePaths) {
    let resolved = null;
    for (const candidate of [path.resolve(repositoryRoot, includePath), path.resolve(workspaceRoot, includePath), path.resolve(includePath)]) {
      if (await exists(candidate)) { resolved = candidate; break; }
    }
    if (!resolved) fail(`analyze-code: no existe la ruta incluida (${includePath}).`);
    if ((await stat(resolved)).isFile()) {
      if (isAnalyzableFile(resolved)) files.push(resolved);
    } else {
      await collectSourceFiles(resolved, files);
    }
  }
  const uniqueFiles = [...new Set(files)].sort();
  const functions = [];
  const reviewedFiles = [];
  for (const file of uniqueFiles) {
    const content = await readFile(file, 'utf8');
    const relativeFile = path.relative(workspaceRoot, file).split(path.sep).join('/');
    reviewedFiles.push({ file: relativeFile, sha256: createHash('sha256').update(content).digest('hex') });
    const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (isFunctionLike(node)) {
        let returns = 0;
        let calls = 0;
        let nesting = 0;
        let maxNesting = 0;
        const measure = (child) => {
          if (child !== node && isFunctionLike(child)) return;
          if (ts.isReturnStatement(child)) returns += 1;
          if (ts.isCallExpression(child)) calls += 1;
          const branch = ts.isIfStatement(child) || ts.isForStatement(child) || ts.isForInStatement(child) ||
            ts.isForOfStatement(child) || ts.isWhileStatement(child) || ts.isDoStatement(child) || ts.isSwitchStatement(child);
          if (branch) {
            nesting += 1;
            maxNesting = Math.max(maxNesting, nesting);
          }
          ts.forEachChild(child, measure);
          if (branch) nesting -= 1;
        };
        measure(node.body ?? node);
        const start = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
        const end = source.getLineAndCharacterOfPosition(node.getEnd()).line;
        const complexity = nodeComplexity(node);
        functions.push({
          name: nodeName(node),
          file: relativeFile,
          sourceUrl: `vscode://file${encodeURI(file)}:${start + 1}`,
          line: start + 1,
          complexity,
          lines: end - start + 1,
          parameters: node.parameters?.length ?? 0,
          returns,
          maxNesting,
          cognitiveComplexity: complexity + maxNesting,
          calls,
          snippet: content.split(/\r?\n/).slice(start, start + 8).join('\n').trim(),
          code: content.slice(node.getStart(source), node.getEnd()).trim(),
          status: complexity > 20 ? 'ALTA' : complexity > 10 ? 'ATENCION' : 'OK',
        });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  functions.sort((left, right) => right.complexity - left.complexity);
  const existing = await readJson(path.join(directory, 'quality-review.json'), {});
  const summary = {
    total: functions.length,
    high: functions.filter((item) => item.status === 'ALTA').length,
    attention: functions.filter((item) => item.status === 'ATENCION').length,
  };
  await atomicJson(path.join(directory, 'quality-review.json'), {
    ...existing,
    status: 'ANALYZED',
    reviewScope: [
      'Inventario determinista de complejidad ciclomática mediante AST de TypeScript (comando analyze-code del motor).',
      `Archivos: ${uniqueFiles.length} fuentes (${[...analyzableExtensions].join(', ')}) en ${includePaths.join(', ')}, excluyendo *.spec.* y *.test.*.`,
      'Los umbrales marcan ALTA (>20), ATENCION (>10) y OK (<=10); no equivalen a una revisión semántica ni a pruebas de seguridad.',
    ],
    reviewedFiles,
    summary,
    functions,
    reviewNotes: existing.reviewNotes ?? [
      'La complejidad es una señal de mantenimiento. Las funciones marcadas requieren revisión humana según contexto; el umbral por sí solo no implica un defecto.',
      'Este informe no afirma ejecución de pruebas ni revisión semántica completa.',
    ],
  });
  return { files: uniqueFiles.length, ...summary };
}

async function executeCli() {
  const { command, directory: input, positional, options } = parseArgs(process.argv.slice(2));
  if (!command || !input || !['init', 'adopt', 'status', 'validate', 'check', 'record-message', 'decision', 'approve', 'transition', 'model', 'block', 'resume', 'complete', 'authorize-action', 'sync', 'analyze-code'].includes(command)) fail(usage);
  const directory = resolveIntentDirectory(input);
  const intentId = path.basename(directory).split('-')[0];
  const timestamp = () => new Date().toISOString();

  if (command === 'init') {
    await mkdir(directory, { recursive: true });
    if (await exists(path.join(directory, files.state)) || (await readEvents(directory)).length) fail('El intent ya tiene estado/eventos; usa adopt con la fase actual.');
    if (!await exists(path.join(directory, files.intent))) fail('Crea intent.md con el objetivo confirmado antes de inicializar el intent.');
    await writeFile(path.join(directory, files.events), '', { flag: 'wx' });
    const model = resolveModel(options);
    const event = { event: 'intent.opened', intentId, timestamp: timestamp(), estimated: false, phase: phaseIds[0], actor: 'runtime', model };
    await appendEvent(directory, event);
    await atomicJson(path.join(directory, files.gates), gateDocument(phaseIds[0]));
    await atomicJson(path.join(directory, files.decisions), { version: 1, items: [] });
    await persistProjection(directory, intentId, await readEvents(directory));
    await ensureTraceabilitySkeleton(directory);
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
    const event = { event: 'intent.adopted', intentId, timestamp: timestamp(), estimated: false, phase, actor: String(options.actor ?? 'user'), model: resolveModel(options, priorEvents) };
    await appendEvent(directory, event);
    await atomicJson(path.join(directory, files.gates), gateDocument(phase));
    if (!await exists(path.join(directory, files.decisions))) await atomicJson(path.join(directory, files.decisions), { version: 1, items: [] });
    await persistProjection(directory, intentId, await readEvents(directory));
    await ensureTraceabilitySkeleton(directory);
    await writeAuditEntry(directory, 'Intent adoptado por el motor', [`- Fase base declarada: \`${phase}\``, `- Actor: ${event.actor}`, `- Modelo: \`${event.model}\``, `- Evento: \`${event.timestamp}\``]);
    console.log(`Intent ${intentId} adoptado en ${phase}; los documentos anteriores se conservaron.`);
    return;
  }

  if (!await exists(directory)) fail(`No existe el directorio ${directory}.`);
  if (command === 'status') {
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state) fail('No hay estado de intent; usa init o adopt.');
    if (options.next === undefined) {
      console.log(JSON.stringify({ intentId, ...reduced.state, model: lastRecordedModel(events) ?? 'No disponible', approvalsOutstanding: [...reduced.approvals.keys()].filter((id) => !reduced.consumed.has(id)) }, null, 2));
      return;
    }
    const state = reduced.state;
    const phaseName = phaseList.find((entry) => entry.id === state.phase)?.name ?? state.phase;
    const nextPhase = phaseIds[phaseIds.indexOf(state.phase) + 1] ?? null;
    const checks = gateDocument(state.phase).checks;
    for (const event of events) {
      if (event.event !== 'gate.checked' || event.phase !== state.phase) continue;
      const check = checks.find((entry) => entry.id === event.checkId);
      if (check) { check.status = event.status; check.evidence = event.evidence ?? ''; }
    }
    const pendingChecks = checks.filter((check) => check.status !== 'PASS');
    const openUserDecisions = [...reduced.decisions.values()]
      .filter((decision) => decision.status === 'OPEN' && decision.requiresUser);
    const engineCommand = (args) => `npm --prefix aidlc/dashboard run intent-engine -- ${args}`;
    console.log(`Intent ${intentId} — fase actual: ${state.phase} (${phaseName}), estado: ${state.status}`);
    console.log(`Modelo vigente: ${lastRecordedModel(events) ?? 'No disponible'}`);
    if (state.status === 'COMPLETED') {
      console.log('Nada pendiente: el intent está completado.');
      return;
    }
    if (state.status === 'BLOCKED') {
      console.log('Siguiente comando (reanudar con aprobación de un solo uso):');
      console.log(`  ${engineCommand(`approve ${input} --action resume --target ${state.phase} --actor usuario`)}`);
      console.log(`  ${engineCommand(`resume ${input} --approval <id-de-la-aprobación>`)}`);
      return;
    }
    for (const check of pendingChecks) console.log(`Pendiente [${check.status}] ${check.id} — ${check.description}`);
    for (const decision of openUserDecisions) console.log(`Decisión del usuario [OPEN] ${decision.id} — ${decision.question}`);
    if (pendingChecks.length) {
      const first = pendingChecks[0];
      console.log('Siguiente comando:');
      console.log(`  ${engineCommand(`check ${input} ${first.id} --status PASS --actor usuario --evidence file:<ruta-relativa>`)}`);
    } else if (openUserDecisions.length) {
      const first = openUserDecisions[0];
      console.log('Siguiente comando:');
      console.log(`  ${engineCommand(`decision ${input} resolve --id ${first.id} --resolution "<respuesta>" --actor user`)}`);
    } else if (nextPhase) {
      console.log(`Todas las comprobaciones de ${state.phase} están en PASS.`);
      console.log('Siguiente comando:');
      console.log(`  ${engineCommand(`approve ${input} --action phase-transition --target ${nextPhase} --actor usuario`)}`);
      console.log(`  ${engineCommand(`transition ${input} --to ${nextPhase} --approval <id-de-la-aprobación>`)}`);
    } else {
      console.log(`Todas las comprobaciones de ${state.phase} están en PASS.`);
      console.log('Siguiente comando:');
      console.log(`  ${engineCommand(`approve ${input} --action intent-complete --target ${state.phase} --actor usuario`)}`);
      console.log(`  ${engineCommand(`complete ${input} --approval <id-de-la-aprobación>`)}`);
    }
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
    await ensureTraceabilitySkeleton(directory);
    await reconcileAudit(directory, events);
    await renderAuditTables(directory, intentId, events);
    console.log(`Proyecciones reconstruidas desde runtime-events.jsonl (${projection.state.phase}).`);
    return;
  }
  if (command === 'analyze-code') {
    const includes = [
      ...positional,
      ...String(options.include ?? '').split(',').map((entry) => entry.trim()).filter(Boolean),
    ];
    if (!includes.length) fail('analyze-code requiere al menos una ruta: analyze-code <intent> <ruta...> [--include <ruta,ruta>].');
    const result = await analyzeCode(directory, includes);
    console.log(`Analizadas ${result.total} funciones en ${result.files} archivos: ${result.high} altas y ${result.attention} de atención. quality-review.json actualizado.`);
    return;
  }
  if (command === 'decision') {
    const operation = positional[0];
    const decisionId = String(options.id ?? '');
    const actor = String(options.actor ?? '');
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state || ['COMPLETED', 'CANCELLED'].includes(reduced.state.status)) fail('No se pueden cambiar decisiones de un intent cerrado.');
    const recordedModel = actor === 'user' ? null : resolveModel(options, events);
    /** @type {RuntimeEvent} */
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
        ...(recordedModel ? { model: recordedModel } : {}),
      };
    } else if (operation === 'resolve') {
      await traceStep('está consultando la decisión', decisionId, 'decision');
      const decision = reduced.decisions.get(decisionId);
      const resolution = String(options.resolution ?? '');
      if (!decisionId || !decision || decision.status !== 'OPEN' || !resolution || !actor) fail('decision resolve requiere una decisión OPEN, --resolution y --actor.');
      if (decision.requiresUser) {
        if (actor !== 'user' || !process.stdin.isTTY || !process.stdout.isTTY) fail('La decisión requiere respuesta directa del usuario en un terminal interactivo.');
        const phrase = 'RESOLVE ' + intentId + ' ' + decisionId;
        const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
        await traceStep('espera tu confirmación para resolver', decisionId, 'decision', { status: 'waiting' });
        const answer = await terminal.question('Para registrar la respuesta del usuario, escribe exactamente:\\n' + phrase + '\\n> ');
        terminal.close();
        if (answer.trim() !== phrase) fail('Resolución cancelada: confirmación no coincide.');
      }
      event = {
        event: 'decision.resolved', intentId, timestamp: timestamp(), estimated: false,
        phase: reduced.state.phase, decisionId, resolution, actor,
        ...(recordedModel ? { model: recordedModel } : {}),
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
      ...(event.model ? ['- Modelo: `' + event.model + '`'] : []),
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
    const events = await readEvents(directory);
    const event = {
      event: 'gate.checked', intentId, timestamp: timestamp(), estimated: false, phase: gates.phase, checkId, status, evidence, actor,
      ...(actor === 'user' ? {} : { model: resolveModel(options, events) }),
    };
    await appendEvent(directory, event);
    await writeAuditEntry(directory, `Gate ${checkId}`, [
      `- Estado: ${status}`,
      `- Evidencia: ${evidence || 'No disponible'}`,
      `- Actor: ${event.actor}`,
      ...(event.model ? [`- Modelo: \`${event.model}\``] : []),
      `- Fecha: ${event.timestamp}`,
    ]);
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
    const recordedModel = actor === 'assistant' ? resolveModel(options, await readEvents(directory)) : null;
    /** @type {RuntimeEvent} */
    const event = { event: 'conversation.message', intentId, timestamp: timestamp(), estimated: false, actor, content, ...(recordedModel ? { model: recordedModel } : {}) };
    const recorded = await appendEvent(directory, event);
    const quoted = content.split(/\r?\n/).map((line) => `> ${line}`).join('\n');
    await writeAuditEntry(directory, `Mensaje — ${actor} — ${event.timestamp}`, [quoted]);
    console.log(`Mensaje de ${actor} registrado (${recorded.id}).`);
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
    await traceStep('espera la confirmación escrita del usuario para', 'approve', 'command', { status: 'waiting' });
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
    const model = resolveModel(options, events);
    const event = {
      event: 'phase.transitioned', intentId, timestamp: timestamp(), estimated: false,
      fromPhase: currentPhase, toPhase, approvalId, actor: approval.approval.actor, model,
    };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await atomicJson(path.join(directory, files.gates), gateDocument(toPhase));
    await writeAuditEntry(directory, 'Transición de fase', [
      `- De: \`${currentPhase}\``,
      `- A: \`${toPhase}\``,
      `- Actor: usuario`,
      `- Aprobación: \`${approvalId}\``,
      ...(isRecordedModel(model) ? [`- Modelo: \`${model}\``] : []),
      `- Fecha: ${event.timestamp}`,
    ]);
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
    const event = {
      event: 'intent.blocked', intentId, timestamp: timestamp(), estimated: false, phase: state.phase, actor, reason,
      ...(actor === 'user' ? {} : { model: resolveModel(options, events) }),
    };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent bloqueado', [
      '- Fase: ' + state.phase,
      '- Motivo: ' + reason,
      '- Actor: ' + actor,
      ...(event.model ? ['- Modelo: `' + event.model + '`'] : []),
      '- Fecha: ' + event.timestamp,
    ]);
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
    const model = resolveModel(options, events);
    const event = {
      event: 'intent.completed', intentId, timestamp: timestamp(), estimated: false,
      phase: state.phase, actor: approval.approval.actor, approvalId, model,
    };
    await appendEvent(directory, event);
    await persistProjection(directory, intentId, await readEvents(directory));
    await writeAuditEntry(directory, 'Intent completado', [
      '- Fase: ' + state.phase,
      '- Aprobación: ' + approvalId,
      ...(isRecordedModel(model) ? ['- Modelo: `' + model + '`'] : []),
      '- Fecha: ' + event.timestamp,
    ]);
    console.log('Intent completado.');
    return;
  }
  if (command === 'model') {
    const actor = String(options.actor ?? '');
    const nextModel = submittedModel(options);
    if (!actor) fail('model requiere --actor <nombre>.');
    if (!isRecordedModel(nextModel)) fail('model requiere --model <id> o AIDLC_MODEL con un identificador real.');
    const events = await readEvents(directory);
    const reduced = reduceState(intentId, events);
    if (!reduced.state) fail('No hay estado de intent; usa init o adopt.');
    if (['COMPLETED', 'CANCELLED'].includes(reduced.state.status)) fail('No se puede cambiar el modelo de un intent cerrado.');
    const previousModel = lastRecordedModel(events);
    if (previousModel === nextModel) fail(`El modelo ${nextModel} ya está registrado como vigente.`);
    const event = {
      event: 'model.changed', intentId, timestamp: timestamp(), estimated: false,
      phase: reduced.state.phase, model: nextModel, actor,
      ...(previousModel ? { previousModel } : {}),
    };
    await appendEvent(directory, event);
    await writeAuditEntry(directory, 'Cambio de modelo', [
      '- Fase: ' + reduced.state.phase,
      '- Modelo anterior: ' + (previousModel ?? 'No disponible'),
      '- Modelo nuevo: ' + nextModel,
      '- Actor: ' + actor,
      '- Fecha: ' + event.timestamp,
    ]);
    console.log(`Modelo registrado: ${previousModel ?? 'No disponible'} → ${nextModel}.`);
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
  await traceStep('solicita acceso exclusivo al intent mediante', 'withIntentLock', 'method',
    { method: 'withIntentLock', status: 'start' });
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
    await traceStep('detecta y retira un bloqueo sin proceso propietario en', 'withIntentLock', 'method',
      { method: 'withIntentLock', status: 'warning' });
    await rm(lockDirectory, { recursive: true, force: true });
    await mkdir(lockDirectory);
  }
  await writeFile(path.join(lockDirectory, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  await traceStep('ha adquirido el acceso exclusivo mediante', 'withIntentLock', 'method',
    { method: 'withIntentLock', status: 'success' });
  try { return await callback(); }
  finally {
    await rm(lockDirectory, { recursive: true, force: true });
    await traceStep('ha liberado el acceso exclusivo mediante', 'withIntentLock', 'method',
      { method: 'withIntentLock', status: 'success' });
  }
}

async function cli() {
  const { command, directory: input } = parseArgs(process.argv.slice(2));
  const directory = resolveIntentDirectory(input);
  await beginTrace(directory, path.join(spaceRoot, 'telemetry'), command,
    { schema: engineSchemasDirectory, config: phasesDirectory });
  try {
    const result = ['status', 'validate'].includes(command)
      ? await executeCli() : await withIntentLock(directory, executeCli);
    await finishTrace(!process.exitCode);
    return result;
  } catch (error) {
    await finishTrace(false);
    throw error;
  }
}

export { appendEvent, assertNoBlockingDecisions, isRecordedModel, lastRecordedModel, phaseIds, readEvents, reduceState, resolveModel, validateIntent };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
