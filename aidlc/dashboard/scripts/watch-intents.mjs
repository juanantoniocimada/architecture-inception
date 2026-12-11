import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = path.resolve(dashboardDirectory, '../..');
const watchedRoots = [
  path.resolve(dashboardDirectory, '../spaces/default/intents'),
  path.resolve(dashboardDirectory, '../artifacts/visual-check'),
  path.resolve(repositoryDirectory, '../ideal-casa-database'),
  ...['admin', 'back', 'front', 'frontal2', 'web'].map((name) =>
    path.join(repositoryDirectory, name),
  ),
];
const ignoredDirectories = new Set(['.git', 'node_modules', '.angular', 'dist', '.venv', 'data']);
const generator = path.join(dashboardDirectory, 'scripts/generate-intents.mjs');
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
  const child = spawn(process.execPath, [generator], { cwd: dashboardDirectory, stdio: 'inherit' });
  child.on('error', (error) => console.error('No se pudo regenerar el índice de intents:', error));
  child.on('exit', (code) => {
    generationRunning = false;
    if (code !== 0) console.error(`El generador de intents terminó con código ${code}.`);
    if (generationRequestedWhileRunning) {
      generationRequestedWhileRunning = false;
      scheduleGeneration();
    }
  });
};

const scheduleGeneration = () => {
  clearTimeout(generationTimer);
  generationTimer = setTimeout(runGenerator, 900);
};

lastSnapshot = await snapshot();
console.log('Observando intents, evidencias, scripts SQL y código del proyecto…');
setInterval(async () => {
  try {
    const currentSnapshot = await snapshot();
    if (currentSnapshot !== lastSnapshot) {
      lastSnapshot = currentSnapshot;
      scheduleGeneration();
    }
  } catch (error) {
    console.error('No se pudo inspeccionar los cambios del proyecto:', error);
  }
}, 2000);
