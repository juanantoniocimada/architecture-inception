import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const cache = new Map();

export async function readExecutionHistory(directory) {
  try {
    const names = (await readdir(directory)).filter((name) => /\.(json|jsonl)$/.test(name)).sort();
    const runs = await Promise.all(names.map(async (name) => {
      try {
        const file = path.join(directory, name);
        const info = await stat(file);
        const key = info.mtimeMs + ':' + info.size;
        let trace = cache.get(file)?.key === key ? cache.get(file).trace : null;
        if (!trace) {
          const text = await readFile(file, 'utf8');
          if (name.endsWith('.jsonl')) {
            trace = { steps: [], status: 'running' };
            // Una escritura parcial no es todavía una observación confirmada.
            for (const line of text.split('\n').slice(0, -1)) {
              const record = JSON.parse(line);
              if (record.type === 'start') Object.assign(trace, {
                runId: record.runId, command: record.command, pid: record.pid, startedAt: record.timestamp,
              });
              if (record.type === 'step') trace.steps.push(record.step);
              if (record.type === 'finish') trace.status = record.status;
              trace.updatedAt = record.timestamp;
            }
          } else trace = JSON.parse(text);
          if (!Array.isArray(trace.steps)) return null;
          // Caché acotada; el diario persistente conserva el historial completo.
          if (cache.size > 2000) cache.clear();
          cache.set(file, { key, trace });
        }
        let active = trace.status === 'running' && Date.now() - Date.parse(trace.updatedAt) < 10000;
        if (active) {
          try { process.kill(trace.pid, 0); } catch { active = false; }
        }
        return { ...trace, runId: trace.runId ?? name, status: trace.status === 'running' && !active ? 'interrupted' : trace.status, active };
      } catch { return null; }
    }));
    return runs.filter(Boolean);
  } catch { return []; }
}

export async function readExecution(directory) {
  const runs = await readExecutionHistory(directory);
  const latest = runs.filter((run) => run.active).at(-1) ?? runs.at(-1);
  return latest ? { ...latest, runs } : null;
}

export function executionView(intentId, trace, state, gates, decisions) {
  const fileId = (name) => 'file:' + intentId + ':' + name;
  const base = { subject: 'intent-engine.mjs', subjectId: 'motor:engine' };
  if (trace) {
    const steps = trace.steps.map((step) => ({
      ...base, ...step,
      subjectId: step.method ? 'method:' + step.method : base.subjectId,
      method: step.method,
      targetId: ['command', 'schema', 'config', 'method', 'phase'].includes(step.kind) ? step.kind + ':' + step.target
        : step.kind === 'decision' ? 'decision:' + intentId + ':' + step.target
          : step.kind === 'check' ? 'check:' + step.phase + ':' + step.target
          : step.kind === 'backlog' ? 'backlog:' + intentId + ':' + step.target
          : fileId(step.target),
      related: ['motor:engine', 'intent:' + intentId, ...(step.kind === 'decision' ? [fileId('decisions.json')] : [])],
    }));
    return { runId: trace.runId, status: trace.status, active: trace.active,
      updatedAt: trace.updatedAt, command: trace.command, steps,
      ...(trace.runs ? { runs: trace.runs.map((run) => executionView(intentId, run)) } : {}) };
  }
  const decision = (decisions?.items ?? []).find((item) => item.status === 'OPEN');
  const gate = (gates?.checks ?? []).find((item) => item.status !== 'PASS');
  const step = decision
    ? { action: decision.requiresUser ? 'espera tu respuesta a' : 'tiene pendiente la decisión',
        target: decision.id, targetId: 'decision:' + intentId + ':' + decision.id,
        related: [fileId('decisions.json')] }
    : gate && state?.status !== 'COMPLETED'
      ? { action: 'tiene pendiente comprobar', target: gate.id,
          targetId: 'check:' + (state?.phase ?? gates.phase) + ':' + gate.id,
          related: [fileId('checklist-fase-actual.json')] }
      : { action: state?.status === 'COMPLETED' ? 'ha cerrado el intent' : 'espera el siguiente comando para',
          target: intentId, targetId: 'intent:' + intentId, related: [] };
  return { runId: null, active: false, status: 'waiting', updatedAt: null,
    steps: [{ ...base, ...step, index: 0 }] };
}
