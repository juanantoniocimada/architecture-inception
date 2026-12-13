import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';

import { appendEvent, assertNoBlockingDecisions, isRecordedModel, lastRecordedModel, phaseIds, readEvents, reduceState, resolveModel } from './intent-engine.mjs';

const execFile = promisify(execFileCallback);

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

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
  const schema = JSON.parse(await readFile(path.join(repoRoot, 'aidlc/spaces/default/memory/schemas/runtime-events.schema.json'), 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const event = { event: 'intent.opened', intentId: 'test-001', timestamp: '2026-01-01T00:00:00.000Z', phase: 'DISCOVERY' };
  assert.equal(validate(event), true);
  assert.equal(validate({ ...event, unexpected: true }), false);
  const changed = {
    event: 'model.changed', intentId: 'test-001', timestamp: '2026-01-01T00:01:00.000Z',
    phase: 'DISCOVERY', model: 'opencode/big-pickle', previousModel: 'No disponible', actor: 'assistant',
  };
  assert.equal(validate(changed), true);
  const { model, ...withoutModel } = changed;
  assert.equal(validate(withoutModel), false);
});

test('model metadata is inherited from the last recorded event', () => {
  const previousEnvironment = process.env.AIDLC_MODEL;
  delete process.env.AIDLC_MODEL;
  try {
    const events = [
      opened(),
      {
        event: 'phase.transitioned', intentId: 'test-001', timestamp: '2026-01-01T00:01:00.000Z',
        fromPhase: phaseIds[0], toPhase: phaseIds[1], approvalId: 'approved-1', actor: 'user',
        model: 'opencode/big-pickle',
      },
    ];
    assert.equal(isRecordedModel('No disponible'), false);
    assert.equal(isRecordedModel('opencode/big-pickle'), true);
    assert.equal(lastRecordedModel(events), 'opencode/big-pickle');
    assert.equal(resolveModel({}, events), 'opencode/big-pickle');
    assert.equal(resolveModel({ model: 'other/model' }, events), 'other/model');
    assert.equal(resolveModel({}, [opened()]), 'No disponible');
  } finally {
    if (previousEnvironment === undefined) delete process.env.AIDLC_MODEL;
    else process.env.AIDLC_MODEL = previousEnvironment;
  }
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

test('the model command records a model change and the chain stays valid', async () => {
  const intentsDirectory = path.join(repoRoot, 'aidlc/spaces/default/intents');
  const directory = await mkdtemp(path.join(intentsDirectory, 'test-model-'));
  const engine = path.join(repoRoot, 'aidlc/engine/intent-engine.mjs');
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await execFile(process.execPath, [engine, 'init', directory, '--model', 'opencode/big-pickle']);
    await execFile(process.execPath, [engine, 'model', directory, '--model', 'other/model', '--actor', 'assistant']);
    const events = await readEvents(directory);
    const changed = events.at(-1);
    assert.equal(changed.event, 'model.changed');
    assert.equal(changed.phase, 'DISCOVERY');
    assert.equal(changed.previousModel, 'opencode/big-pickle');
    assert.equal(changed.model, 'other/model');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

const enginePath = path.join(repoRoot, 'aidlc/engine/intent-engine.mjs');
const intentsRoot = path.join(repoRoot, 'aidlc/spaces/default/intents');
const firstDiscoveryCheck = async () => {
  const policy = JSON.parse(await readFile(
    path.join(repoRoot, 'aidlc/spaces/default/memory/phases/phase-gate-policy.json'), 'utf8'));
  return policy.phases.find((entry) => entry.phase === 'DISCOVERY').checks[0].id;
};
const runEngine = async (args) => execFile(process.execPath, [enginePath, ...args]);
const commandOutput = async (promise) => {
  try {
    const { stdout, stderr } = await promise;
    return { stdout, stderr, failed: false };
  } catch (error) {
    return { stdout: error.stdout ?? '', stderr: error.stderr ?? '', failed: true };
  }
};

test('PASS check rejects evidence that does not exist inside the intent', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-evidence-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    const checkId = await firstDiscoveryCheck();
    const rejected = await commandOutput(runEngine([
      'check', directory, checkId, '--status', 'PASS', '--actor', 'usuario', '--evidence', 'file:no-existe.md',
    ]));
    assert.equal(rejected.failed, true);
    assert.match(`${rejected.stdout}\n${rejected.stderr}`, /No existe evidencia verificable/);
    await writeFile(path.join(directory, 'prueba.md'), 'evidencia\n');
    const accepted = await commandOutput(runEngine([
      'check', directory, checkId, '--status', 'PASS', '--actor', 'usuario', '--evidence', 'file:prueba.md',
    ]));
    assert.equal(accepted.failed, false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('validate rejects traceability links to backlog IDs that do not exist', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-traceability-'));
  try {
    await writeFile(path.join(directory, 'intent.md'),
      '# Test\n\n## Criterios de aceptación\n\n- El usuario puede registrarse con email\n');
    await runEngine(['init', directory]);
    await writeFile(path.join(directory, 'traceability.json'), JSON.stringify({
      version: 1,
      links: [{
        criterion: 'El usuario puede registrarse con email',
        backlogItemIds: ['NOPE-404'], codeFiles: [], evidenceFiles: [], verification: 'PENDING',
      }],
    }, null, 2));
    const result = await commandOutput(runEngine(['validate', directory]));
    assert.equal(result.failed, true);
    assert.match(`${result.stdout}\n${result.stderr}`, /backlog ID inexistente NOPE-404/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('sync rebuilds projections from events without duplicating transitions', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-rebuild-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    const checkId = await firstDiscoveryCheck();
    await runEngine([
      'check', directory, checkId, '--status', 'PASS', '--actor', 'usuario', '--evidence', 'file:intent.md',
    ]);
    const before = JSON.parse(await readFile(path.join(directory, 'intent-state.json'), 'utf8'));
    const eventsBefore = await readEvents(directory);
    await rm(path.join(directory, 'intent-state.json'));
    await rm(path.join(directory, 'checklist-fase-actual.json'));
    await rm(path.join(directory, 'decisions.json'));
    await runEngine(['sync', directory]);
    const rebuilt = JSON.parse(await readFile(path.join(directory, 'intent-state.json'), 'utf8'));
    assert.equal(rebuilt.phase, before.phase);
    assert.equal(rebuilt.sequence, before.sequence);
    const gates = JSON.parse(await readFile(path.join(directory, 'checklist-fase-actual.json'), 'utf8'));
    assert.equal(gates.checks.find((entry) => entry.id === checkId).status, 'PASS');
    await runEngine(['sync', directory]);
    const eventsAfter = await readEvents(directory);
    assert.equal(eventsAfter.length, eventsBefore.length);
    assert.equal(
      eventsAfter.filter((event) => event.event === 'phase.transitioned').length,
      eventsBefore.filter((event) => event.event === 'phase.transitioned').length,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

const readIntentJson = async (intent, file) => JSON.parse(await readFile(
  path.join(intentsRoot, intent, file), 'utf8'));
const withTempIntent = async (setup) => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-validation-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    await setup(directory);
    return await commandOutput(runEngine(['validate', directory]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};

test('validate rejects duplicate backlog IDs and circular dependencies', async () => {
  const template = await readIntentJson('002-backend-inmobiliario', 'backlog.json');
  const story = template.items[0].stories[0];
  const duplicated = await withTempIntent(async (directory) => {
    await writeFile(path.join(directory, 'backlog.json'), JSON.stringify({
      version: 1, phase: 'SPECIFICATION',
      items: [{ ...template.items[0], stories: [story, story] }],
    }, null, 2));
  });
  assert.equal(duplicated.failed, true);
  assert.match(`${duplicated.stdout}\n${duplicated.stderr}`, /ID duplicado/);

  const circular = await withTempIntent(async (directory) => {
    await writeFile(path.join(directory, 'backlog.json'), JSON.stringify({
      version: 1, phase: 'SPECIFICATION',
      items: [{
        ...template.items[0],
        stories: [
          { ...story, id: 'TEST-A', dependsOn: ['TEST-B'] },
          { ...story, id: 'TEST-B', dependsOn: ['TEST-A'] },
        ],
      }],
    }, null, 2));
  });
  assert.equal(circular.failed, true);
  assert.match(`${circular.stdout}\n${circular.stderr}`, /dependencia circular/);
});

test('validate rejects a risk whose declared report file does not exist', async () => {
  const template = await readIntentJson('001-migracion-datos-inmobiliarios', 'risk-register.json');
  const result = await withTempIntent(async (directory) => {
    await writeFile(path.join(directory, 'risk-register.json'), JSON.stringify({
      ...template,
      risks: template.risks.map((risk) => ({ ...risk, reportFile: 'no-existe.md' })),
    }, null, 2));
  });
  assert.equal(result.failed, true);
  assert.match(`${result.stdout}\n${result.stderr}`, /reportFile inexistente/);
});

test('validate rejects visual criteria citing captures that do not exist', async () => {
  const result = await withTempIntent(async (directory) => {
    await writeFile(path.join(directory, 'visual-evidence.json'), JSON.stringify({
      criteria: [{
        id: 'fantasma', application: 'App', route: '/x', expected: 'Se ve algo', evidence: ['fantasma.png'],
      }],
    }, null, 2));
  });
  assert.equal(result.failed, true);
  assert.match(`${result.stdout}\n${result.stderr}`, /evidencia inexistente \(fantasma\.png\)/);
});

test('validate warns when reviewed code changed since the quality review', async () => {
  const template = await readIntentJson('005-parametrizar-superficies', 'quality-review.json');
  const result = await withTempIntent(async (directory) => {
    await writeFile(path.join(directory, 'quality-review.json'), JSON.stringify({
      ...template,
      reviewedFiles: template.reviewedFiles.map((entry) => ({ ...entry, sha256: '0'.repeat(64) })),
    }, null, 2));
  });
  assert.equal(result.failed, false);
  assert.match(`${result.stdout}\n${result.stderr}`, /WARN .*caducado/);
});

test('init generates a pending traceability skeleton from intent.md criteria', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-skeleton-'));
  try {
    await writeFile(path.join(directory, 'intent.md'),
      '# Test\n\n## Criterios de aceptación\n\n- El usuario puede registrarse\n- La contraseña tiene 8 caracteres\n');
    await runEngine(['init', directory]);
    const trace = JSON.parse(await readFile(path.join(directory, 'traceability.json'), 'utf8'));
    assert.equal(trace.links.length, 2);
    assert.equal(trace.links[0].criterion, 'El usuario puede registrarse');
    assert.equal(trace.links[0].verification, 'PENDING');
    assert.deepEqual(trace.links[1].backlogItemIds, []);
    trace.links[0].verification = 'BLOCKED';
    await writeFile(path.join(directory, 'traceability.json'), JSON.stringify(trace, null, 2));
    await runEngine(['sync', directory]);
    const preserved = JSON.parse(await readFile(path.join(directory, 'traceability.json'), 'utf8'));
    assert.equal(preserved.links[0].verification, 'BLOCKED');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('status --next summarizes the phase, pending checks and the next command', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-next-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    const { stdout } = await runEngine(['status', directory, '--next']);
    assert.match(stdout, /fase actual: DISCOVERY/);
    const checkId = await firstDiscoveryCheck();
    assert.match(stdout, new RegExp(`Pendiente \\[PENDING\\] ${checkId}`));
    assert.match(stdout, /Siguiente comando:/);
    assert.match(stdout, new RegExp(`check ${directory} ${checkId} --status PASS`));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('sync regenerates decision and transition tables in audit.md without duplicating them', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-tables-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    await runEngine([
      'decision', directory, 'add', '--id', 'DEC-001', '--question', '¿Salsa | picante?',
      '--requires-user', 'true', '--source', 'intent.md', '--actor', 'assistant',
    ]);
    await runEngine(['sync', directory]);
    await runEngine(['sync', directory]);
    const audit = await readFile(path.join(directory, 'audit.md'), 'utf8');
    assert.equal(audit.split('motor-tables:start').length - 1, 1);
    assert.match(audit, /\| DEC-001 \| OPEN \| Sí \|/);
    assert.match(audit, /¿Salsa \\\| picante/);
    assert.match(audit, /Transiciones de fase \(generado automáticamente por sync\)/);
    assert.match(audit, /Sin transiciones registradas\./);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('analyze-code writes a quality review with real AST metrics and file hashes', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-analyze-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    const fixtureDirectory = path.join(directory, 'src');
    await mkdir(fixtureDirectory, { recursive: true });
    await writeFile(path.join(fixtureDirectory, 'demo.ts'), [
      'export function clasifica(n: number): string {',
      '  if (n > 10 && n < 20) { return "media"; }',
      '  if (n >= 20) { return "alta"; }',
      '  return "baja";',
      '}',
      'export const doble = (x: number) => x * 2;',
      '',
    ].join('\n'));
    const includePath = path.relative(repoRoot, fixtureDirectory).split(path.sep).join('/');
    const { stdout } = await runEngine(['analyze-code', directory, includePath]);
    assert.match(stdout, /Analizadas 2 funciones en 1 archivos/);
    const review = JSON.parse(await readFile(path.join(directory, 'quality-review.json'), 'utf8'));
    const clasifica = review.functions.find((fn) => fn.name === 'clasifica');
    assert.ok(clasifica);
    assert.ok(clasifica.complexity >= 4);
    assert.equal(review.reviewedFiles.length, 1);
    assert.match(review.reviewedFiles[0].sha256, /^[0-9a-f]{64}$/);
    assert.match(review.reviewedFiles[0].file, /demo\.ts$/);
    const validation = await commandOutput(runEngine(['validate', directory]));
    assert.equal(validation.failed, false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('validate warns about intent.md questions without a registered decision', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-questions-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), [
      '# Test',
      '',
      '## Criterios de aceptación',
      '',
      '- Uno',
      '',
      '## 6. Aspectos a concretar',
      '',
      '- ¿Qué campos adicionales serían útiles en el futuro? Se concretará después.',
      '- ¿Se aprueba el esquema propuesto de siete tablas?',
      '',
    ].join('\n'));
    await runEngine(['init', directory]);
    await runEngine([
      'decision', directory, 'add', '--id', 'DEC-001',
      '--question', '¿Se aprueba el esquema propuesto de siete tablas?',
      '--requires-user', 'true', '--source', 'intent.md', '--actor', 'assistant',
    ]);
    const result = await commandOutput(runEngine(['validate', directory]));
    assert.equal(result.failed, false);
    const output = `${result.stdout}\n${result.stderr}`;
    assert.match(output, /WARN Pregunta en intent\.md sin decisión registrada: ¿Qué campos adicionales/);
    assert.doesNotMatch(output, /sin decisión registrada: ¿Se aprueba el esquema/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('validate accepts the canonical renamed evidence file for a signed gate', async () => {
  const directory = await mkdtemp(path.join(intentsRoot, 'test-rename-'));
  try {
    await writeFile(path.join(directory, 'intent.md'), '# Test\n\n## Criterios de aceptación\n\n- Uno\n');
    await runEngine(['init', directory]);
    await writeFile(path.join(directory, 'construction-evidence.md'), '# Evidencia antigua\n');
    const checkId = await firstDiscoveryCheck();
    await runEngine([
      'check', directory, checkId, '--status', 'PASS', '--actor', 'usuario',
      '--evidence', 'file:construction-evidence.md',
    ]);
    await rename(path.join(directory, 'construction-evidence.md'), path.join(directory, 'construccion-evidencia.md'));
    const validation = await commandOutput(runEngine(['validate', directory]));
    assert.equal(validation.failed, false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
