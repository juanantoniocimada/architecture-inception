import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const children = [
  spawn(process.execPath, ['scripts/watch-intents.mjs'], {
    cwd: dashboardDirectory,
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'serve', '--host', '127.0.0.1', '--port', '4301'], {
    cwd: dashboardDirectory,
    stdio: 'inherit',
  }),
];
let stopping = false;

const stopChildren = (signal = 'SIGTERM') => {
  if (stopping) return;
  stopping = true;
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
