import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { appendEvent, assertNoBlockingDecisions, phaseIds, readEvents, reduceState } from './intent-engine.mjs';

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const requireFromDashboard = createRequire(path.join(repoRoot, 'aidlc/dashboard/package.json'));
const Ajv2020 = requireFromDashboard('ajv/dist/2020').default;
const addFormats = requireFromDashboard('ajv-formats').default;

const opened = (phase = phaseIds[0]) => ({
  event: 'intent.opened', intentId: 'test-001', timestamp: '2026-01-01T00:00:00.000Z', phase,
});
const approval = (id, target, action = 'phase-transition') => ({
  event: 'approval.granted', intentId: 'test-001', approvalId: id, action, target,
});
const transition = (fromPhase, toPhase, approvalId) => ({
  event: 'phase.transitioned', intentId: 'test-001', fromPhase, toPhase, approvalId,
});

test('phase order comes from lifecycle catalog and rejects a skipped phase', () => {
  assert.throws(() => reduceState('test-001', [
    opened(), transition('DISCOVERY', 'SPECIFICATION', 'approved-1'),
  ]), /Salto de fase no permitido/);
});

test('transition requires a matching approval and consumes it once', () => {
  const events = [opened(), approval('approved-1', 'INTENT'), transition('DISCOVERY', 'INTENT', 'approved-1')];
  assert.equal(reduceState('test-001', events).state.phase, 'INTENT');
  assert.throws(() => reduceState('test-001', [...events, transition('INTENT', 'SPECIFICATION', 'approved-1')]), /sin aprobación válida/);
});

test('approval is bound to the exact action and target', () => {
  assert.throws(() => reduceState('test-001', [
    opened(), approval('approved-1', 'SPECIFICATION'), transition('DISCOVERY', 'INTENT', 'approved-1'),
  ]), /no corresponde a esta transición/);
});

test('legacy phase-entered event can seed a projected state for validation', () => {
  const state = reduceState('test-001', [
    { event: 'phase.entered', intentId: 'test-001', phase: 'DISCOVERY' },
  ]).state;
  assert.equal(state.phase, 'DISCOVERY');
});

test('required open decisions block progress until recorded resolved', () => {
  const events = [
    opened(),
    { event: 'decision.opened', intentId: 'test-001', decisionId: 'DEC-1', question: 'Choose?', requiresUser: true, source: 'intent.md', actor: 'assistant' },
  ];
  const decisions = reduceState('test-001', events).decisions;
  assert.throws(() => assertNoBlockingDecisions(decisions), /requieren respuesta del usuario/);
  const resolved = reduceState('test-001', [
    ...events,
    { event: 'decision.resolved', intentId: 'test-001', decisionId: 'DEC-1', resolution: 'Option A', actor: 'user' },
  ]).decisions;
  assert.doesNotThrow(() => assertNoBlockingDecisions(resolved));
});

test('a blocked intent resumes only with a one-use phase-scoped approval', () => {
  const events = [
    opened(),
    { event: 'intent.blocked', intentId: 'test-001', phase: 'DISCOVERY', reason: 'Missing source', actor: 'user' },
    approval('resume-1', 'DISCOVERY', 'resume'),
    { event: 'intent.resumed', intentId: 'test-001', phase: 'DISCOVERY', approvalId: 'resume-1', actor: 'user' },
  ];
  assert.equal(reduceState('test-001', events).state.status, 'ACTIVE');
  assert.throws(() => reduceState('test-001', [
    ...events,
    { event: 'intent.blocked', intentId: 'test-001', phase: 'DISCOVERY', reason: 'Again', actor: 'user' },
    { event: 'intent.resumed', intentId: 'test-001', phase: 'DISCOVERY', approvalId: 'resume-1', actor: 'user' },
  ]), /aprobación válida/);
});

test('completion is accepted only at the final phase with a scoped approval', () => {
  const events = [opened()];
  for (let index = 0; index < phaseIds.length - 1; index += 1) {
    const from = phaseIds[index];
    const to = phaseIds[index + 1];
    const approvalId = 'phase-' + index;
    events.push(approval(approvalId, to), transition(from, to, approvalId));
  }
  events.push(approval('complete-1', phaseIds.at(-1), 'intent-complete'));
  events.push({ event: 'intent.completed', intentId: 'test-001', phase: phaseIds.at(-1), approvalId: 'complete-1', actor: 'user' });
  assert.equal(reduceState('test-001', events).state.status, 'COMPLETED');
});

test('runtime event JSON schema accepts a new event and rejects undeclared fields', async () => {
  const schema = JSON.parse(await readFile(path.join(repoRoot, 'aidlc/spaces/default/memory/phases/runtime-events.schema.json'), 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const event = { event: 'intent.opened', intentId: 'test-001', timestamp: '2026-01-01T00:00:00.000Z', phase: 'DISCOVERY' };
  assert.equal(validate(event), true);
  assert.equal(validate({ ...event, unexpected: true }), false);
});

test('hash-chained runtime events detect edits and support replay', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'intent-engine-eval-'));
  try {
    await appendEvent(directory, opened());
    await appendEvent(directory, { event: 'gate.checked', intentId: 'test-001', timestamp: '2026-01-01T00:01:00.000Z', estimated: false, phase: 'DISCOVERY', checkId: 'problem', status: 'PASS', evidence: 'file:audit.md', actor: 'user' });
    const validEvents = await readEvents(directory);
    assert.equal(validEvents.length, 2);
    const logPath = path.join(directory, 'runtime-events.jsonl');
    const content = await readFile(logPath, 'utf8');
    await writeFile(logPath, content.replace('DISCOVERY', 'INTENT'));
    await assert.rejects(() => readEvents(directory), /firma encadenada incorrecta/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
