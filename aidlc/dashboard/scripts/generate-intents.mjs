import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const intentsDirectory = path.resolve(projectDirectory, '../spaces/default/intents');
const lifecycleFile = path.resolve(projectDirectory, '../spaces/default/memory/phases/intent-lifecycle.json');
const outputFile = path.resolve(projectDirectory, 'public/intents.json');
const publicIntentsDirectory = path.resolve(projectDirectory, 'public/intents');
const visualEvidenceDirectory = path.resolve(projectDirectory, '../artifacts/visual-check');
const publicEvidenceDirectory = path.resolve(projectDirectory, 'public/evidence');
const repositoryDirectory = path.resolve(projectDirectory, '../..');
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const videoExtensions = new Set(['.webm', '.mp4']);
const evidenceCategory = (file) => {
  const name = file.toLocaleLowerCase();
  if (name.includes('admin')) return 'Admin';
  if (name.includes('front')) return 'Frontal Ionic';
  if (name.includes('web')) return 'Web';
  if (name.includes('database') || name.includes('telefonos')) return 'Base de datos';
  if (name.includes('endpoint')) return 'Endpoint';
  return 'Verificación general';
};
const evidenceLabel = (file) => {
  const name = file.toLocaleLowerCase();
  if (name === 'database-telefonos.png') return 'Teléfonos persistidos en base de datos';
  if (name === 'endpoint-200.png') return 'Endpoint POST /telefonos — HTTP 200';
  return file;
};
const areaNames = [
  ['Frontal2', /frontal2|angular native/i],
  ['Front', /`front`|front \//i],
  ['Web', /`web`|web pública|web p/i],
  ['Admin', /`admin`|administración/i],
  ['Back', /`back`|backend/i],
  ['AI-DLC', /ai-dlc|aidlc/i],
  ['Angular', /angular/i],
];
const lifecycle = JSON.parse(await readFile(lifecycleFile, 'utf8'));
const sourceDirectories = ['admin', 'back', 'front', 'frontal2', 'web']
  .map((directory) => path.join(repositoryDirectory, directory));
const detailSections = [
  ['intention', 'Intención'],
  ['context', 'Contexto'],
  ['result', 'Resultado esperado'],
  ['scope', 'Alcance'],
  ['acceptance', 'Criterios de aceptación'],
  ['openQuestions', 'Aspectos a concretar'],
  ['stakeholders', 'Responsables y participantes'],
];

const extractSection = (content, heading) =>
  content.match(new RegExp(`##\\s+\\d+\\.\\s+${heading}(?:\\s|$)[\\s\\S]*?\\n([\\s\\S]*?)(?=\\n##\\s+\\d+\\.|$)`, 'i'))?.[1]
    ?.trim() ?? '';

const extractPhaseTransactions = (content) =>
  [...content.matchAll(
    /####\s+Transición de fase[\s\S]*?- De:\s*`?([A-Z_]+)`?[\s\S]*?- A:\s*`?([A-Z_]+)`?/g,
  )].map((match) => ({
    from: match[1],
    to: match[2],
    timestamp: 'Registrada en audit.md',
    questions: [],
  })).sort(
    (left, right) =>
      lifecycle.phases.findIndex((phase) => phase.id === left.from) -
        lifecycle.phases.findIndex((phase) => phase.id === right.from),
  );

const readRuntimeEvents = async (file) => {
  try {
  const content = await readFile(file, 'utf8');
  return content
    .split(/\r?\n/)
    .map((line, index) => {
      if (!line.trim()) return null;
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Evento runtime inválido en ${file}:${index + 1}`, { cause: error });
      }
    })
    .filter(Boolean);
  } catch (error) {
  if (error.code === 'ENOENT') return [];
  throw error;
  }
};

const readJsonFile = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`JSON inválido en ${file}`, { cause: error });
  }
};

const extractTiming = (events) => {
  if (events.length === 0) return null;

  const intentOpened = events.find((event) => event.event === 'intent.opened');
  const intentCompleted = [...events].reverse().find((event) => event.event === 'intent.completed');
  const phaseTimings = new Map();

  for (const event of events) {
  if (event.event === 'phase.entered' && event.phase) {
    phaseTimings.set(event.phase, {
      phase: event.phase,
      startedAt: event.timestamp,
      endedAt: null,
      durationMs: null,
      modelDurationMs: null,
      toolsDurationMs: null,
      humanDurationMs: null,
      estimated: true,
      model: event.model ?? null,
    });
  }
  if (event.event === 'phase.exited' && event.phase) {
    const current = phaseTimings.get(event.phase) ?? {
      phase: event.phase,
      startedAt: null,
      model: event.model ?? null,
    };

    phaseTimings.set(event.phase, {
      ...current,
      endedAt: event.timestamp,
      durationMs: event.durationMs ?? current.durationMs,
      modelDurationMs: event.modelDurationMs ?? current.modelDurationMs,
      toolsDurationMs: event.toolsDurationMs ?? current.toolsDurationMs,
      humanDurationMs: event.humanDurationMs ?? current.humanDurationMs,
      estimated: event.estimated ?? true,
      model: event.model ?? current.model ?? null,
    });
  }
  }

  return {
  startedAt: intentOpened?.timestamp ?? null,
  endedAt: intentCompleted?.timestamp ?? null,
  totalDurationMs: intentCompleted?.durationMs ?? null,
  estimated: intentCompleted?.estimated ?? true,
  models: [...new Set(events.map((event) => event.model).filter(Boolean))],
  modelChanges: events
    .filter((event) => event.event === 'model.changed')
    .map((event) => ({
      timestamp: event.timestamp,
      from: event.previousModel ?? null,
      to: event.model ?? null,
    })),
  phases: lifecycle.phases
    .map((phase) => phaseTimings.get(phase.id))
    .filter(Boolean),
  };
};

const technicalConsistency = (qualityReview, auditContent, complexity) => {
  if (!qualityReview) {
    return { status: 'NO_DISPONIBLE', issues: ['Falta quality-review.json'] };
  }

  const issues = [];
  const reviewSummary = qualityReview.summary;
  if (reviewSummary) {
    for (const key of ['total', 'high', 'attention']) {
      if (typeof reviewSummary[key] === 'number' && reviewSummary[key] !== complexity.summary[key]) {
        issues.push(`summary.${key}: esperado ${complexity.summary[key]}, recibido ${reviewSummary[key]}`);
      }
    }
  }

  const auditFunctionCount = auditContent.match(/(\d+)\s+funciones\s+analizadas/i)?.[1];
  if (auditFunctionCount && Number(auditFunctionCount) !== complexity.summary.total) {
    issues.push(`audit.functions: esperado ${complexity.summary.total}, recibido ${auditFunctionCount}`);
  }

  return {
    status: issues.length === 0 ? 'OK' : 'ATENCION',
    issues,
  };
};

const isFunctionLike = (node) =>
  ts.isFunctionDeclaration(node) ||
  ts.isMethodDeclaration(node) ||
  ts.isConstructorDeclaration(node) ||
  ts.isGetAccessorDeclaration(node) ||
  ts.isSetAccessorDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node);

const complexityOf = (functionNode) => {
  let complexity = 1;
  const visit = (node) => {
    if (node !== functionNode && isFunctionLike(node)) return;
    if (
      ts.isIfStatement(node) ||
      ts.isForStatement(node) ||
      ts.isForInStatement(node) ||
      ts.isForOfStatement(node) ||
      ts.isWhileStatement(node) ||
      ts.isDoStatement(node) ||
      ts.isCatchClause(node) ||
      ts.isConditionalExpression(node) ||
      ts.isCaseClause(node)
    ) {
      complexity += 1;
    }
    if (
      ts.isBinaryExpression(node) &&
      [
        ts.SyntaxKind.AmpersandAmpersandToken,
        ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken,
      ].includes(node.operatorToken.kind)
    ) {
      complexity += 1;
    }
    ts.forEachChild(node, visit);
  };
  visit(functionNode.body ?? functionNode);
  return complexity;
};

const metricsOf = (functionNode, sourceFile) => {
  let returns = 0;
  let calls = 0;
  let maxNesting = 0;
  let nesting = 0;
  const visit = (node) => {
    if (node !== functionNode && isFunctionLike(node)) return;
    const isBranch =
      ts.isIfStatement(node) ||
      ts.isForStatement(node) ||
      ts.isForInStatement(node) ||
      ts.isForOfStatement(node) ||
      ts.isWhileStatement(node) ||
      ts.isDoStatement(node) ||
      ts.isSwitchStatement(node);
    if (ts.isReturnStatement(node)) returns += 1;
    if (ts.isCallExpression(node)) calls += 1;
    if (isBranch) {
      nesting += 1;
      maxNesting = Math.max(maxNesting, nesting);
    }
    ts.forEachChild(node, visit);
    if (isBranch) nesting -= 1;
  };
  visit(functionNode.body ?? functionNode);
  const start = sourceFile.getLineAndCharacterOfPosition(functionNode.getStart(sourceFile)).line;
  const end = sourceFile.getLineAndCharacterOfPosition(functionNode.getEnd()).line;
  const lines = end - start + 1;
  const complexity = complexityOf(functionNode);
  return {
    lines,
    parameters: functionNode.parameters?.length ?? 0,
    returns,
    maxNesting,
    cognitiveComplexity: complexity + maxNesting,
    calls,
  };
};

const functionName = (node) => {
  if (node.name) return node.name.getText();
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    const declaration = node.parent;
    if (ts.isVariableDeclaration(declaration)) return declaration.name.getText();
    if (ts.isPropertyAssignment(declaration)) return declaration.name.getText();
  }
  return 'anónima';
};

const listSourceFiles = async (directory) => {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.angular') continue;
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) files.push(...(await listSourceFiles(entryPath)));
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name) && !/\.spec\.[^.]+$/.test(entry.name)) files.push(entryPath);
    }
    return files;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

const extractComplexity = async () => {
  const sourceFiles = (await Promise.all(sourceDirectories.map(listSourceFiles))).flat();
  const functions = [];
  for (const file of sourceFiles) {
    const content = await readFile(file, 'utf8');
    const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (isFunctionLike(node)) {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        const complexity = complexityOf(node);
        const metrics = metricsOf(node, sourceFile);
        const snippet = content
          .split(/\r?\n/)
          .slice(line, line + 8)
          .join('\n')
          .trim();
        const code = content.slice(node.getStart(sourceFile), node.getEnd()).trim();
        functions.push({
          name: functionName(node),
          file: path.relative(repositoryDirectory, file),
          sourceUrl: `vscode://file${encodeURI(file)}:${line + 1}`,
          line: line + 1,
          complexity,
          ...metrics,
          snippet,
          code,
          status: complexity > 20 ? 'ALTA' : complexity > 10 ? 'ATENCION' : 'OK',
        });
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  functions.sort((left, right) => right.complexity - left.complexity);
  return {
    functions,
    summary: {
      total: functions.length,
      high: functions.filter(({ status }) => status === 'ALTA').length,
      attention: functions.filter(({ status }) => status === 'ATENCION').length,
    },
  };
};

const scopeComplexityForIntent = (content, report) => {
  const explicitPaths = [...content.matchAll(
    /\b(?:admin|back|front|frontal2|web)\/[A-Za-z0-9_./-]+\.(?:ts|tsx|js|jsx)\b/g,
  )].map((match) => match[0]);
  const applications = ['admin', 'back', 'front', 'frontal2', 'web']
    .filter((application) => new RegExp(`\\b${application}\\b`, 'i').test(content));
  const componentKeywords = [...content.matchAll(/\b([A-Z][A-Za-z]+)Component\b/g)]
    .map((match) => match[1].toLocaleLowerCase());
  const scopedFunctions = report.functions.filter((item) => {
    const explicitMatch = explicitPaths.some((file) => item.file === file);
    if (explicitMatch) return true;
    return applications.some((application) => item.file.startsWith(`${application}/`)) &&
      componentKeywords.some((keyword) => item.file.toLocaleLowerCase().includes(`/${keyword}/`));
  });
  const summary = {
    total: scopedFunctions.length,
    high: scopedFunctions.filter(({ status }) => status === 'ALTA').length,
    attention: scopedFunctions.filter(({ status }) => status === 'ATENCION').length,
  };
  return {
    status: scopedFunctions.length === 0
      ? 'NO_DISPONIBLE'
      : summary.high > 0
        ? 'ALTA'
        : summary.attention > 0
          ? 'ATENCION'
          : 'OK',
    functions: scopedFunctions,
    summary,
  };
};

const scopeComplexityByReview = (report, reviewScope) => {
  if (!Array.isArray(reviewScope) || reviewScope.length === 0) {
    return report;
  }

  const scopedFunctions = report.functions.filter((item) =>
    reviewScope.some(
      (scope) => scope.file === item.file && scope.name === item.name,
    ),
  );
  const summary = {
    total: scopedFunctions.length,
    high: scopedFunctions.filter(({ status }) => status === 'ALTA').length,
    attention: scopedFunctions.filter(({ status }) => status === 'ATENCION').length,
  };

  return {
    status: summary.high > 0 ? 'ALTA' : summary.attention > 0 ? 'ATENCION' : 'OK',
    functions: scopedFunctions,
    summary,
  };
};

const intentFolders = (await readdir(intentsDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const visualEvidenceSources = new Map();
const complexity = await extractComplexity();

const intents = await Promise.all(
  intentFolders.map(async (folder) => {
    const folderPath = path.join(intentsDirectory, folder);
    const files = (await readdir(folderPath))
      .filter((file) => file.endsWith('.md'))
      .sort((a, b) => (a === 'intent.md' ? -1 : b === 'intent.md' ? 1 : a.localeCompare(b)));
    const id = folder.match(/^\d+/)?.[0] ?? folder;
    const evidenceCandidates = [
      path.join(visualEvidenceDirectory, folder),
      path.join(visualEvidenceDirectory, id),
    ];
    let evidencePath = evidenceCandidates[0];
    let visualFiles = [];

    for (const candidate of evidenceCandidates) {
      try {
        visualFiles = (await readdir(candidate, { withFileTypes: true }))
          .filter(
            (entry) =>
              entry.isFile() &&
              (imageExtensions.has(path.extname(entry.name).toLocaleLowerCase()) ||
                videoExtensions.has(path.extname(entry.name).toLocaleLowerCase())),
          )
          .map((entry) => entry.name)
          .sort();
        evidencePath = candidate;
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
    visualEvidenceSources.set(id, evidencePath);

    const intentPath = path.join(folderPath, 'intent.md');
    const content = await readFile(intentPath, 'utf8');
    const auditContent = files.includes('audit.md')
      ? await readFile(path.join(folderPath, 'audit.md'), 'utf8')
      : '';
    const runtimeEvents = await readRuntimeEvents(path.join(folderPath, 'runtime-events.jsonl'));
    const qualityReview = await readJsonFile(path.join(folderPath, 'quality-review.json'));
    const visualManifest = await readJsonFile(path.join(folderPath, 'visual-verification.json'));
    const backlog = await readJsonFile(path.join(folderPath, 'backlog.json'));
    const titleMatch = content.match(/^#\s+Intent\s+\d+\s+[—-]\s+(.+)$/m);
    const intentionMatch = content.match(
      /##\s+1\.\s+Intenci[oó]n\s*\n+\s*([^#]+?)(?=\n##|\n$)/is,
    );
    const scope =
      content
        .match(/##\s+4\.\s+Alcance(?: propuesto)?\s*\n+([\s\S]*?)(?=\n##\s+5\.|$)/i)?.[1]
        .split(/\*\*Fuera del alcance/i)[0] ?? '';
    const details = Object.fromEntries(
      detailSections.map(([key, heading]) => [key, extractSection(content, heading)]),
    );
    const description = intentionMatch?.[1]
      .replace(/\s+/g, ' ')
      .replace(/[*`]/g, '')
      .trim();
    const areas = areaNames.filter(([, pattern]) => pattern.test(scope)).map(([name]) => name);
    const videoEvidenceRequired = /V[ií]deo final obligatorio:\s*true/i.test(content);
    const videoEvidencePresent = visualFiles.some((file) =>
      videoExtensions.has(path.extname(file).toLocaleLowerCase()),
    );
    const intentComplexity = scopeComplexityByReview(
      scopeComplexityForIntent(content, complexity),
      qualityReview?.reviewScope,
    );
    const technicalReview = technicalConsistency(qualityReview, auditContent, intentComplexity);
    const manifestEvidence = new Map(
      (visualManifest?.criteria ?? []).flatMap((criterion) =>
        (criterion.evidence ?? []).map((file) => [file, criterion]),
      ),
    );

    return {
      id,
      slug: folder,
      title: titleMatch?.[1]?.trim() ?? folder,
      description: description || 'Intent documentado.',
      status: 'Documentado',
      areas,
      documents: files,
      chatAvailable: files.includes('audit.md'),
      phases: lifecycle.phases,
      phaseTransactions: extractPhaseTransactions(auditContent),
      timing: extractTiming(runtimeEvents),
      complexity: (() => {
        if (qualityReview?.codeToImprove) {
          const mockCode = qualityReview.codeToImprove;
          const metrics = mockCode.metrics ?? {};
          const mockComplexity = metrics.complexity ?? 12;
          intentComplexity.functions.unshift({
            name: mockCode.name ?? 'example',
            file: mockCode.file,
            sourceUrl: `vscode://file${encodeURI(path.join(folderPath, 'mock/telefono-service.ts'))}:1`,
            line: 1,
            complexity: mockComplexity,
            lines: metrics.lines ?? mockCode.code.split(/\r?\n/).length,
            parameters: metrics.parameters ?? 1,
            returns: metrics.returns ?? 1,
            maxNesting: metrics.maxNesting ?? 5,
            cognitiveComplexity: metrics.cognitiveComplexity ?? 17,
            calls: metrics.calls ?? 0,
            snippet: mockCode.code.split(/\r?\n/).slice(0, 8).join('\n'),
            code: mockCode.code,
            status: 'ALTA',
          });
          intentComplexity.summary.high += 1;
          intentComplexity.summary.total += 1;
          intentComplexity.status = 'ALTA';
        }
        return intentComplexity;
      })(),
      technicalReview,
      backlog,
      details,
      visualEvidence: visualFiles.map((file) => ({
        name: file,
        label: manifestEvidence.get(file)?.expected ?? evidenceLabel(file),
        category: manifestEvidence.get(file)?.application ?? evidenceCategory(file),
        mediaType: videoExtensions.has(path.extname(file).toLocaleLowerCase()) ? 'video' : 'image',
        url: `/evidence/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`,
      })),
      visualVerification: {
        videoRequired: videoEvidenceRequired,
        videoPresent: videoEvidencePresent,
        viewport: visualManifest?.viewport ?? null,
        criteria: visualManifest?.criteria ?? [],
        status: videoEvidenceRequired && !videoEvidencePresent ? 'BLOCKED' : 'READY',
      },
      updatedAt: content.match(/Análisis actualizado:\s*(\d{2}\/\d{2}\/\d{4})/)?.[1] ?? null,
    };
  }),
);

await mkdir(path.dirname(outputFile), { recursive: true });
await rm(publicIntentsDirectory, { recursive: true, force: true });
await rm(publicEvidenceDirectory, { recursive: true, force: true });
await mkdir(publicIntentsDirectory, { recursive: true });
await mkdir(publicEvidenceDirectory, { recursive: true });

await Promise.all(
  intents.map(({ slug }) =>
    cp(path.join(intentsDirectory, slug), path.join(publicIntentsDirectory, slug), {
      recursive: true,
      filter: (source) => !source.endsWith('scripts'),
    }),
  ),
);

await Promise.all(
  intents.map(async (intent) => {
    const destination = path.join(publicEvidenceDirectory, intent.slug);
    await mkdir(destination, { recursive: true });
    await Promise.all(
      intent.visualEvidence.map(({ name }) =>
        cp(
          path.join(visualEvidenceSources.get(intent.id), name),
          path.join(destination, name),
        ),
      ),
    );
  }),
);

await writeFile(
  outputFile,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), intents }, null, 2)}\n`,
);

console.log(`Generados ${intents.length} intents en ${path.relative(projectDirectory, outputFile)}`);
