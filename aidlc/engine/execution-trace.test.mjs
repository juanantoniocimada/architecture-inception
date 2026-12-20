import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { beginTrace, finishTrace, readFile, writeFile, rename, traceStep } from './execution-trace.mjs';
import { readExecution, executionView } from '../dashboard/scripts/execution-view.mjs';

test('real I/O produces ordered steps, excludes contents, stops activity and preserves failure', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'aidlc-observation-'));
  const intent = path.join(root, '001-example');
  const telemetry = path.join(root, 'telemetry');
  const directory = path.join(telemetry, '001-example');
  await fs.mkdir(intent);
  try {
    await beginTrace(intent, telemetry, 'sync');
    await writeFile(path.join(intent, 'intent.md'), 'PRIVATE_CONTENT');
    assert.equal(await readFile(path.join(intent, 'intent.md'), 'utf8'), 'PRIVATE_CONTENT');
    await writeFile(path.join(intent, 'intent-state.json.tmp'), '{}');
    await rename(path.join(intent, 'intent-state.json.tmp'), path.join(intent, 'intent-state.json'));
    await traceStep('está consultando la decisión', 'DEC-001', 'decision');
    const active = await readExecution(directory);
    assert.equal(active.active, true);
    const targets = active.steps.map((step) => step.target);
    assert.equal(targets[0], 'sync');
    assert.ok(targets.includes('intent.md'));
    assert.ok(targets.includes('intent-state.json'));
    assert.equal(targets.at(-1), 'DEC-001');
    // Cada operación de fichero registra inicio y finalización: más granularidad.
    assert.ok(targets.filter((t) => t === 'intent.md').length >= 2);
    assert.ok(active.steps.every((step) => step.timestamp && step.action && step.target));
    assert.ok(!JSON.stringify(active).includes('PRIVATE_CONTENT'));
    const view = executionView('001', active);
    assert.equal(view.steps.at(-1).targetId, 'decision:001:DEC-001');
    await finishTrace(true);
    const done = await readExecution(directory);
    assert.equal(done.active, false);
    assert.equal(done.status, 'completed');
    assert.equal(done.steps.at(-1).action, 'ha terminado');
    assert.equal(done.steps.at(-1).status, 'success');

    await beginTrace(intent, telemetry, 'validate');
    await assert.rejects(readFile(path.join(intent, 'missing.json')), { code: 'ENOENT' });
    await finishTrace(false);
    assert.equal((await readExecution(directory)).status, 'failed');
  } finally {
    await finishTrace(false);
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('stale traces and pending gates never claim active execution', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'aidlc-stale-'));
  try {
    await fs.writeFile(path.join(root, '1.json'), JSON.stringify({
      steps: [], status: 'running', pid: process.pid, updatedAt: '2020-01-01T00:00:00Z',
    }));
    assert.equal((await readExecution(root)).status, 'interrupted');
    const pending = executionView('001', null, { phase: 'OUTCOME_REVIEW' },
      { checks: [{ id: 'outcome-review', status: 'PENDING' }] });
    assert.equal(pending.active, false);
    assert.equal(pending.steps[0].targetId, 'check:OUTCOME_REVIEW:outcome-review');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
