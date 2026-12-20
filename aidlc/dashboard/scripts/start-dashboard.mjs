import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import { startExecutionServer } from './execution-server.mjs';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const observationServer = await startExecutionServer(path.resolve(dashboardDirectory, '../spaces/default/telemetry'));
const inceptionBackend = process.env.INCEPTION_BACKEND_URL ?? 'http://127.0.0.1:3015';
const proxyDirectory = await mkdtemp(path.join(os.tmpdir(), 'aidlc-proxy-'));
const proxyFile = path.join(proxyDirectory, 'proxy.json');
await writeFile(proxyFile, JSON.stringify({
  '/api/engine-execution': { target: 'http://127.0.0.1:' + observationServer.port, secure: false, timeout: 0 },
  '/api/users': { target: inceptionBackend, secure: false, pathRewrite: { '^/api': '' } },
  '/api/intents': { target: inceptionBackend, secure: false, pathRewrite: { '^/api': '' } },
}));
const children = [
  spawn(process.execPath, ['scripts/watch-intents.mjs'], {
    cwd: dashboardDirectory,
    stdio: 'inherit',
  }),
  // Los datos públicos cambian con cada observación. El polling de la aplicación
  // los refresca sin que Vite recargue la página y cierre el detalle del intent.
  spawn(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'serve', '--host', '127.0.0.1', '--port', '4301', '--live-reload=false', '--hmr=false', '--proxy-config', proxyFile], {
    cwd: dashboardDirectory,
    stdio: 'inherit',
  }),
];
let stopping = false;

const stopChildren = (signal = 'SIGTERM') => {
  if (stopping) return;
  stopping = true;
  void observationServer.close();
  void rm(proxyDirectory, { recursive: true, force: true });
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill(signal);
  }
};

for (const child of children) {
  child.on('error', (error) => {
    console.error('No se pudo iniciar un proceso del dashboard:', error);
    stopChildren();
  });
  child.on('exit', (code) => {
    if (!stopping && code !== 0) {
      console.error(`Un proceso del dashboard terminó con código ${code}.`);
      stopChildren();
    }
  });
}

process.on('SIGINT', () => stopChildren('SIGINT'));
process.on('SIGTERM', () => stopChildren('SIGTERM'));
