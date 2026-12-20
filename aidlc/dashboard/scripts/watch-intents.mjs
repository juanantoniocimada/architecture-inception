import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = path.resolve(dashboardDirectory, '../..');
const watchedRoots = [
  path.resolve(dashboardDirectory, '../spaces/default/intents'),
  path.resolve(dashboardDirectory, '../spaces/default/telemetry'),
  path.resolve(dashboardDirectory, '../spaces/default/memory'),
  path.resolve(dashboardDirectory, '../engine'),
  path.resolve(repositoryDirectory, '../ideal-casa-database'),
  ...['admin', 'back', 'front', 'frontal2', 'web'].map((name) =>
    path.join(repositoryDirectory, name),
  ),
];
const ignoredDirectories = new Set(['.git', 'node_modules', '.angular', 'dist', '.venv', 'data']);
// La telemetría solo refresca la frase; cambios de ficheros actualizan también
// el mapa global para que los enlaces de nuevos intents/decisiones existan.
const generators = [path.join(dashboardDirectory, 'scripts/generate-intents.mjs')];
let mapRequested = false;
let lastSnapshot = '';
let generationTimer;
let generationRunning = false;
let generationRequestedWhileRunning = false;

const collectFiles = async (directory, result) => {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }

  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(entryPath, result);
    } else if (entry.isFile()) {
      try {
        const info = await stat(entryPath);
        result.push(`${entryPath}:${info.size}:${info.mtimeMs}`);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  }
};

const snapshot = async () => {
  const files = [];
  for (const root of watchedRoots) await collectFiles(root, files);
  return files.sort().join('\n');
};

const runGenerator = () => {
  if (generationRunning) {
    generationRequestedWhileRunning = true;
    return;
  }
  generationRunning = true;
  const pendingGenerators = [...generators];
  if (mapRequested) pendingGenerators.push(path.join(dashboardDirectory, 'scripts/generate-map.mjs'));
  mapRequested = false;
  const runNext = (index) => {
    if (index >= pendingGenerators.length) {
      generationRunning = false;
      if (generationRequestedWhileRunning) {
        generationRequestedWhileRunning = false;
        scheduleGeneration();
      }
      return;
    }
    const child = spawn(process.execPath, [pendingGenerators[index]], { cwd: dashboardDirectory, stdio: 'inherit' });
    child.on('error', (error) => {
      console.error('No se pudo regenerar con ' + generators[index] + ':', error);
      runNext(index + 1);
    });
    child.on('exit', (code) => {
      if (code !== 0) console.error(`El generador ${generators[index]} terminó con código ${code}.`);
      runNext(index + 1);
    });
  };
  runNext(0);
};

const scheduleGeneration = () => {
  clearTimeout(generationTimer);
  generationTimer = setTimeout(runGenerator, 900);
};

lastSnapshot = await snapshot();
console.log('Observando intents y ejecución del motor; el mapa global se actualiza al cambiar sus fuentes.');
setInterval(async () => {
  try {
    const currentSnapshot = await snapshot();
    if (currentSnapshot !== lastSnapshot) {
      const graphSources = (value) => value.split('\n').filter((line) => !line.includes('/telemetry/')).join('\n');
      if (graphSources(currentSnapshot) !== graphSources(lastSnapshot)) mapRequested = true;
      lastSnapshot = currentSnapshot;
      scheduleGeneration();
    }
  } catch (error) {
    console.error('No se pudo inspeccionar los cambios del proyecto:', error);
  }
}, 2000);
