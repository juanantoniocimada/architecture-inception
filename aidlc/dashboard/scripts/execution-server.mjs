import { createServer } from 'node:http';
import path from 'node:path';
import { readExecutionHistory, executionView } from './execution-view.mjs';

// API local de solo lectura, publicada bajo el mismo origen mediante el proxy
// de ng serve. Conexión incremental: reenvía solo ejecuciones que han cambiado.
export async function startExecutionServer(telemetryRoot) {
  const clients = new Set();
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const folder = url.searchParams.get('intent') ?? '';
    if (request.method !== 'GET' || url.pathname !== '/api/engine-execution'
        || !/^\d+-[a-zA-Z0-9_-]+$/.test(folder)) {
      response.writeHead(400); response.end(); return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.write('retry: 1000\n\n');
    clients.add(response);
    let closed = false, running = false, initialized = false, blocked = false;
    response.on('drain', () => { blocked = false; });
    const signatures = new Map();
    const refresh = async () => {
      if (closed || running || blocked) return;
      running = true;
      try {
        const runs = await readExecutionHistory(path.join(telemetryRoot, folder));
        if (closed) return;
        const changed = runs.filter((run) => {
          const key = [run.status, run.updatedAt, run.steps.length].join(':');
          if (signatures.get(run.runId) === key) return false;
          signatures.set(run.runId, key);
          return true;
        });
        if (!initialized || changed.length) {
          const payload = {
            type: initialized ? 'update' : 'snapshot',
            runs: (initialized ? changed : runs).map((run) => executionView(folder.split('-')[0], run)),
          };
          blocked = !response.write('data: ' + JSON.stringify(payload) + '\n\n');
          initialized = true;
        }
      } finally { running = false; }
    };
    const timer = setInterval(() => { void refresh(); }, 200);
    const keepalive = setInterval(() => { if (!closed && !blocked) response.write(': keepalive\n\n'); }, 5000);
    response.on('close', () => {
      closed = true; clearInterval(timer); clearInterval(keepalive); clients.delete(response);
    });
    void refresh();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    port: server.address().port,
    close: () => { for (const client of clients) client.end(); return new Promise((resolve) => server.close(resolve)); },
  };
}
