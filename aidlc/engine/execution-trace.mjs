// Registro técnico auxiliar. Nunca contiene argumentos, contenidos o respuestas.
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

let context = null;
let queue = Promise.resolve();
let heartbeat = null;

function publish(record) {
  if (!context) return Promise.resolve();
  const output = context.output;
  const line = JSON.stringify({ ...record, timestamp: new Date().toISOString() }) + '\n';
  queue = queue.then(() => fs.appendFile(output, line)).catch(() => {});
  return queue;
}

export async function beginTrace(directory, telemetryRoot, command, roots = {}) {
  const runId = Date.now() + '-' + randomUUID();
  const target = path.join(telemetryRoot, path.basename(directory));
  try { await fs.mkdir(target, { recursive: true }); } catch { return; }
  context = { directory, output: path.join(target, runId + '.jsonl'), runId,
    pid: process.pid, command, sequence: 0, roots };
  await publish({ type: 'start', runId, pid: process.pid, command });
  await traceStep('inicia', command, 'command', { status: 'info' });
  heartbeat = setInterval(() => { void publish({ type: 'heartbeat' }); }, 2000);
  heartbeat.unref();
}

// También es utilizable desde métodos síncronos: conserva el orden y encola
// escrituras. Los métodos async pueden esperar su persistencia con await.
export function traceStep(action, target, kind = 'file', details = {}) {
  if (!context) return Promise.resolve();
  const step = { index: ++context.sequence, timestamp: new Date().toISOString(),
    action, target, kind, status: 'info' };
  for (const key of ['status', 'method', 'phase', 'line', 'eventType', 'result', 'code', 'durationMs', 'operationId']) {
    if (details[key] !== undefined) step[key] = details[key];
  }
  return publish({ type: 'step', step });
}

export async function finishTrace(success) {
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  if (!context) return;
  await traceStep(success ? 'ha terminado' : 'ha fallado en', context.command, 'command',
    { status: success ? 'success' : 'error' });
  await publish({ type: 'finish', status: success ? 'completed' : 'failed' });
  context = null;
}

function identify(file) {
  if (!context || typeof file !== 'string') return null;
  const absolute = path.resolve(file);
  const relative = path.relative(context.directory, absolute);
  if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)
      && !relative.endsWith('.tmp') && !relative.startsWith('.')) {
    return { target: relative.split(path.sep).join('/'), kind: 'file' };
  }
  for (const [kind, root] of Object.entries(context.roots)) {
    const relative = path.relative(root, absolute);
    if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)) {
      return { target: path.basename(absolute), kind };
    }
  }
  return null;
}

async function observe(action, completed, file, operation, probe = false) {
  const item = identify(file);
  if (!item) return operation();
  const operationId = randomUUID();
  const started = performance.now();
  await traceStep(action, item.target, item.kind, { status: 'start', operationId });
  try {
    const value = await operation();
    await traceStep(completed, item.target, item.kind,
      { status: 'success', operationId, durationMs: Math.round((performance.now() - started) * 100) / 100 });
    return value;
  } catch (error) {
    await traceStep(probe && error.code === 'ENOENT' ? 'no ha encontrado' : 'no ha podido completar la operación sobre',
      item.target, item.kind, { status: error.code === 'ENOENT' ? 'warning' : 'error',
        operationId, code: /^[A-Z0-9_]+$/.test(error.code ?? '') ? error.code : 'IO_ERROR' });
    throw error;
  }
}

export const access = (file, ...args) => observe('busca', 'ha encontrado', file, () => fs.access(file, ...args), true);
export const readFile = (file, ...args) => observe('está leyendo', 'ha leído', file, () => fs.readFile(file, ...args));
export const writeFile = (file, ...args) => observe('está escribiendo', 'ha escrito', file, () => fs.writeFile(file, ...args));
export const appendFile = (file, ...args) => observe('está añadiendo un registro a', 'ha añadido el registro a', file, () => fs.appendFile(file, ...args));
export const rename = (source, target) => observe('está actualizando', 'ha actualizado', target, () => fs.rename(source, target));
