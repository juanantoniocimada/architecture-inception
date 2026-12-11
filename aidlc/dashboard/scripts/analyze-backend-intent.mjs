import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = path.resolve(dashboardDirectory, '../..');
const backendDirectory = path.resolve(repositoryDirectory, '..', 'ideal-casa-backend');
const intentDirectory = path.resolve(repositoryDirectory, 'aidlc/spaces/default/intents/002-backend-inmobiliario');
const reportFile = path.join(intentDirectory, 'quality-review.json');

const sourceFilesIn = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && !['node_modules', 'dist'].includes(entry.name)) {
      files.push(...await sourceFilesIn(file));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      files.push(file);
    }
  }
  return files;
};

const isFunctionLike = (node) => ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) ||
  ts.isConstructorDeclaration(node) || ts.isGetAccessorDeclaration(node) ||
  ts.isFunctionExpression(node) || ts.isArrowFunction(node);

const complexityOf = (functionNode) => {
  let complexity = 1;
  const visit = (node) => {
    if (node !== functionNode && isFunctionLike(node)) return;
    if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node) ||
      ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node) ||
      ts.isCatchClause(node) || ts.isConditionalExpression(node) || ts.isCaseClause(node)) complexity += 1;
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) complexity += 1;
    ts.forEachChild(node, visit);
  };
  visit(functionNode.body ?? functionNode);
  return complexity;
};

const nameOf = (node) => {
  if (node.name) return node.name.getText();
  const parent = node.parent;
  if (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)) return parent.name.getText();
  return 'anónima';
};

const existing = JSON.parse(await readFile(reportFile, 'utf8'));
const files = await sourceFilesIn(path.join(backendDirectory, 'src'));
const functions = [];
const reviewedFiles = new Map(existing.reviewedFiles.map((entry) => [entry.file, entry]));

for (const file of files) {
  const content = await readFile(file, 'utf8');
  const relativeFile = path.posix.join('ideal-casa-backend', path.relative(backendDirectory, file).split(path.sep).join('/'));
  reviewedFiles.set(relativeFile, {
    file: relativeFile,
    sha256: createHash('sha256').update(content).digest('hex'),
  });
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
  const visit = (node) => {
    if (isFunctionLike(node)) {
      let returns = 0;
      let calls = 0;
      let nesting = 0;
      let maxNesting = 0;
      const measure = (child) => {
        if (child !== node && isFunctionLike(child)) return;
        if (ts.isReturnStatement(child)) returns += 1;
        if (ts.isCallExpression(child)) calls += 1;
        const branch = ts.isIfStatement(child) || ts.isForStatement(child) || ts.isForInStatement(child) ||
          ts.isForOfStatement(child) || ts.isWhileStatement(child) || ts.isDoStatement(child) || ts.isSwitchStatement(child);
        if (branch) {
          nesting += 1;
          maxNesting = Math.max(maxNesting, nesting);
        }
        ts.forEachChild(child, measure);
        if (branch) nesting -= 1;
      };
      measure(node.body ?? node);
      const start = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
      const end = source.getLineAndCharacterOfPosition(node.getEnd()).line;
      const code = content.slice(node.getStart(source), node.getEnd()).trim();
      const complexity = complexityOf(node);
      const status = complexity > 20 ? 'ALTA' : complexity > 10 ? 'ATENCION' : 'OK';
      functions.push({
        name: nameOf(node),
        file: relativeFile,
        sourceUrl: `vscode://file${encodeURI(file)}:${start + 1}`,
        line: start + 1,
        complexity,
        lines: end - start + 1,
        parameters: node.parameters?.length ?? 0,
        returns,
        maxNesting,
        cognitiveComplexity: complexity + maxNesting,
        calls,
        snippet: content.split(/\r?\n/).slice(start, start + 8).join('\n').trim(),
        code,
        status,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

functions.sort((left, right) => right.complexity - left.complexity);
existing.status = 'ANALYZED';
existing.reviewScope = [
  'Inventario determinista de complejidad ciclomática mediante AST de TypeScript.',
  'Archivos: fuentes .ts de ideal-casa-backend/src, excluyendo archivos *.spec.ts.',
  'Los umbrales marcan ALTA (>20), ATENCION (>10) y OK (<=10); no equivalen a una revisión semántica ni a pruebas de seguridad.',
];
existing.reviewedFiles = [...reviewedFiles.values()];
existing.summary = {
  total: functions.length,
  high: functions.filter((item) => item.status === 'ALTA').length,
  attention: functions.filter((item) => item.status === 'ATENCION').length,
};
existing.functions = functions;
existing.reviewNotes = [
  'Análisis AST determinista ejecutado sobre las fuentes actuales del backend para que el intent 002 muestre resultados reales y trazables.',
  'La complejidad es una señal de mantenimiento. Las funciones marcadas requieren revisión humana según contexto; el umbral por sí solo no implica un defecto.',
  'Este informe no afirma ejecución de pruebas ni revisión semántica completa del backend.',
];

await writeFile(reportFile, `${JSON.stringify(existing, null, 2)}\n`);
console.log(`Analizadas ${functions.length} funciones en ${files.length} archivos: ${existing.summary.high} altas y ${existing.summary.attention} de atención.`);
