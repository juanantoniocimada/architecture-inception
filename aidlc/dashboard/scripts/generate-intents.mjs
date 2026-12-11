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
const sqlScriptsDirectory = path.resolve(repositoryDirectory, '../ideal-casa-database/scripts');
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
  if (name === '13302-ficha-publica.png') return 'Ficha pública Ideal Casa · ref. 13302';
  if (name === '13302-endpoint-properties-308.png') return 'API properties/308 · ref. 13302 · 19 imágenes';
  if (name === '13302-endpoint-regression.webm') return 'Vídeo · ficha pública y endpoint properties/308';
  if (name === 'busqueda-referencia-13302.png') return 'Ficha web y registro migrado · ref. 13302';
  if (name === 'fotos-verificadas.png') return 'Fotos enlazadas · ruta, posición y portada';
  if (name === 'ideal-casa-13302-regression.webm') return 'Vídeo · búsqueda y comparación web/base';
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
  ['intention', [/^intenci[oó]n$/, /^objetivo$/]],
  ['context', [/^contexto/]],
  ['result', [/^resultado esperado/]],
  ['scope', [/^alcance/]],
  ['acceptance', [/^criterios de aceptaci[oó]n$/]],
  ['openQuestions', [/^preguntas pendientes$/, /^aspectos a concretar$/]],
  ['stakeholders', [/^responsables y participantes$/]],
];

const normalizedHeading = (heading) => heading
  .replace(/^\d+[.)]\s*/, '')
  .replace(/\*\*/g, '')
  .trim()
  .toLocaleLowerCase();

const extractSections = (content) => {
  const headings = [...content.matchAll(/^##\s+(.+)\s*$/gm)];
  return headings.map((match, index) => ({
    heading: normalizedHeading(match[1]),
    content: content.slice(match.index + match[0].length, headings[index + 1]?.index ?? content.length).trim(),
  }));
};

const extractDetailSections = (content) => {
  const sections = extractSections(content);
  const details = Object.fromEntries(detailSections.map(([key, aliases]) => {
    const section = sections.find(({ heading }) => aliases.some((pattern) => pattern.test(heading)));
    return [key, section?.content ?? ''];
  }));
  return details;
};

const isRecordedModel = (model) => typeof model === 'string' && model.trim() !== '' &&
  !/^(?:no disponible|no registrado|unknown|none|null|n\/a)$/i.test(model.trim());

const humanizeFilename = (file) => path.basename(file, path.extname(file))
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase());

const extractPhaseTransactions = (content) => {
  const transactions = [...content.matchAll(
    /####\s+Transición de fase[\s\S]*?- De:\s*`?([A-Z_]+)`?[\s\S]*?- A:\s*`?([A-Z_]+)`?/g,
  )].map((match) => ({
    from: match[1],
    to: match[2],
    timestamp: 'Registrada en audit.md',
    questions: [],
  }));

  for (const line of content.split(/\r?\n/)) {
    if (!line.trimStart().startsWith('|')) continue;
    const cells = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim().replace(/`/g, ''));
    if (cells.length < 4 || /fase anterior/i.test(cells[0]) || /^[-:\s]+$/.test(cells[0])) {
      continue;
    }
    if (!/^(?:—|-|[A-Z_]+)$/.test(cells[0]) || !/^[A-Z_]+$/.test(cells[1])) continue;
    transactions.push({
      from: cells[0],
      to: cells[1],
      timestamp: cells[3] || 'Fecha no registrada',
      questions: [],
    });
  }

  const uniqueTransactionsByPhase = new Map();
  for (const transaction of transactions) {
    const key = `${transaction.from}|${transaction.to}`;
    const current = uniqueTransactionsByPhase.get(key);
    const hasTimestamp = Number.isFinite(Date.parse(transaction.timestamp));
    const currentHasTimestamp = current && Number.isFinite(Date.parse(current.timestamp));
    if (!current || (hasTimestamp && !currentHasTimestamp)) {
      uniqueTransactionsByPhase.set(key, transaction);
    }
  }
  const uniqueTransactions = [...uniqueTransactionsByPhase.values()];

  return uniqueTransactions.sort((left, right) => {
    const leftTime = Date.parse(left.timestamp.replace(' ', 'T'));
    const rightTime = Date.parse(right.timestamp.replace(' ', 'T'));
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) return leftTime - rightTime;
    return 0;
  });
};

const mergeRuntimeTransitions = (transactions, events) => {
  const merged = [...transactions];
  for (const event of events) {
    if (event.event === 'intent.opened') {
      if (event.phase) merged.push({ from: '—', to: event.phase, timestamp: event.timestamp ?? 'Fecha no registrada', questions: [] });
    } else if (event.event === 'phase.transitioned' && event.fromPhase && event.toPhase) {
      merged.push({ from: event.fromPhase, to: event.toPhase, timestamp: event.timestamp ?? 'Fecha no registrada', questions: [] });
    }
  }
  const unique = new Map();
  for (const transaction of merged) {
    const key = transaction.from + '|' + transaction.to;
    const current = unique.get(key);
    if (!current || (Number.isFinite(Date.parse(transaction.timestamp)) && !Number.isFinite(Date.parse(current.timestamp)))) {
      unique.set(key, transaction);
    }
  }
  return [...unique.values()].sort((left, right) => {
    const leftTime = Date.parse(left.timestamp.replace(' ', 'T'));
    const rightTime = Date.parse(right.timestamp.replace(' ', 'T'));
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) return leftTime - rightTime;
    return 0;
  });
};

const extractCurrentPhase = (auditContent, transactions) => {
  // The transition log is the event history; a phase heading can lag behind it.
  const latestTransition = transactions.at(-1)?.to;
  if (latestTransition && lifecycle.phases.some((phase) => phase.id === latestTransition)) {
    return latestTransition;
  }
  const phaseHeadings = [...auditContent.matchAll(/\*\*([A-Z_]+)\*\*\s+[—-]\s+Iniciad[oa]/gi)];
  const latestHeading = phaseHeadings.at(-1)?.[1]?.toLocaleUpperCase();
  if (latestHeading && lifecycle.phases.some((phase) => phase.id === latestHeading)) {
    return latestHeading;
  }
  return transactions.at(-1)?.to ?? 'Documentado';
};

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

const extractTiming = (events, phaseTransactions = []) => {
  const recordedTransitions = phaseTransactions
    .filter((item) => Number.isFinite(Date.parse(item.timestamp)))
    .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  if (events.length === 0 && recordedTransitions.length === 0) return null;

  const intentOpened = events.find((event) => event.event === 'intent.opened');
  const intentCompleted = [...events].reverse().find((event) => event.event === 'intent.completed');
  const phaseTimings = new Map();
  for (const event of events) {
    if (event.event === 'intent.opened' && event.phase) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: event.timestamp ?? null, endedAt: null };
      phaseTimings.set(event.phase, { ...current, model: isRecordedModel(event.model) ? event.model : current.model ?? null });
    }
    if (event.event === 'phase.transitioned' && event.fromPhase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.fromPhase) ?? { phase: event.fromPhase, startedAt: null, endedAt: event.timestamp ?? null };
      phaseTimings.set(event.fromPhase, { ...current, model: event.model });
    }
    if (event.event === 'intent.completed' && event.phase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, endedAt: event.timestamp ?? null };
      phaseTimings.set(event.phase, { ...current, model: event.model });
    }
    if (event.event === 'phase.entered' && event.phase) {
      phaseTimings.set(event.phase, {
        phase: event.phase, startedAt: event.timestamp, endedAt: null, durationMs: null,
        modelDurationMs: null, toolsDurationMs: null, humanDurationMs: null,
        estimated: true, model: isRecordedModel(event.model) ? event.model : null,
      });
    }
    if (event.event === 'phase.exited' && event.phase) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, model: null };
      phaseTimings.set(event.phase, {
        ...current, endedAt: event.timestamp,
        durationMs: event.durationMs ?? current.durationMs,
        modelDurationMs: event.modelDurationMs ?? current.modelDurationMs,
        toolsDurationMs: event.toolsDurationMs ?? current.toolsDurationMs,
        humanDurationMs: event.humanDurationMs ?? current.humanDurationMs,
        estimated: event.estimated ?? true, model: isRecordedModel(event.model) ? event.model : current.model ?? null,
      });
    }
  }

  // Audit transition timestamps support elapsed wall-clock intervals, not active work time.
  if (recordedTransitions.length > 0) {
    const starts = new Map(recordedTransitions.map((transition) => [transition.to, transition.timestamp]));
    if (!starts.has('DISCOVERY') && intentOpened?.timestamp) starts.set('DISCOVERY', intentOpened.timestamp);
    const ordered = lifecycle.phases
      .filter((phase) => starts.has(phase.id))
      .map((phase) => ({ phase: phase.id, startedAt: starts.get(phase.id) }))
      .sort((left, right) => Date.parse(left.startedAt) - Date.parse(right.startedAt));
    for (let index = 0; index < ordered.length; index += 1) {
      const current = ordered[index];
      const next = ordered[index + 1];
      const endedAt = next?.startedAt ?? null;
      const durationMs = Math.max(0, Date.parse(endedAt ?? new Date().toISOString()) - Date.parse(current.startedAt));
      const existing = phaseTimings.get(current.phase) ?? {};
      phaseTimings.set(current.phase, {
        ...existing, phase: current.phase, startedAt: current.startedAt, endedAt, durationMs,
        modelDurationMs: existing.modelDurationMs ?? null,
        toolsDurationMs: existing.toolsDurationMs ?? null,
        humanDurationMs: existing.humanDurationMs ?? null,
        estimated: true, model: existing.model ?? null,
      });
    }
  }

  return {
    startedAt: intentOpened?.timestamp ?? recordedTransitions[0]?.timestamp ?? null,
    endedAt: intentCompleted?.timestamp ?? null,
    totalDurationMs: intentCompleted?.durationMs ?? (intentOpened?.timestamp
      ? Math.max(0, Date.now() - Date.parse(intentOpened.timestamp))
      : null),
    estimated: intentCompleted?.estimated ?? true,
    models: [...new Set(events.map((event) => event.model).filter(isRecordedModel))],
    modelChanges: events.filter((event) => event.event === 'model.changed').map((event) => ({
      timestamp: event.timestamp, from: event.previousModel ?? null, to: event.model ?? null,
    })),
    phases: lifecycle.phases.map((phase) => phaseTimings.get(phase.id)).filter(Boolean),
    basis: recordedTransitions.length > 0
      ? 'Duraciones transcurridas entre marcas de tiempo de Audit; incluyen esperas y no representan tiempo activo de persona, modelo o herramientas.'
      : 'Tiempos de eventos runtime; los campos sin evento se muestran como no disponibles.',
  };
};

const analyzeSqlScripts = async () => {
  let entries;
  try {
    entries = await readdir(sqlScriptsDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'NO_DISPONIBLE', files: [], findings: [] };
    throw error;
  }

  const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.sql'));
  if (files.length === 0) return { status: 'NO_DISPONIBLE', files: [], findings: [] };
  const findings = [];

  for (const entry of files) {
    const file = path.join(sqlScriptsDirectory, entry.name);
    const source = await readFile(file, 'utf8');
    const withoutComments = source.replace(/--[^\r\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const addFinding = (rule, line, message, absurd = false) =>
      findings.push({ rule, file: entry.name, line, message, absurd });

    for (const match of withoutComments.matchAll(/\bSELECT\s+\*/gi)) {
      addFinding('SQL-001', source.slice(0, match.index).split(/\r?\n/).length,
        'Considera enumerar las columnas para hacer explícito el contrato de la consulta.');
    }
    for (const match of withoutComments.matchAll(/\b(?:UPDATE\s+[\w"`]+[\s\S]*?SET|DELETE\s+FROM\s+[\w"`]+)([\s\S]*?)(?=;|$)/gi)) {
      if (!/\bWHERE\b/i.test(match[0])) {
        addFinding('SQL-002', source.slice(0, match.index).split(/\r?\n/).length,
          'Revisa esta modificación sin WHERE; si afecta toda la tabla es intencional, documenta el motivo.');
      }
    }
    for (const match of withoutComments.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\w"`]+\s*\(([\s\S]*?)\)\s*;/gi)) {
      if (!/\bPRIMARY\s+KEY\b/i.test(match[1])) {
        addFinding('SQL-003', source.slice(0, match.index).split(/\r?\n/).length,
          'Comprueba si la tabla necesita una clave primaria para identificar cada fila.');
      }
    }

    // Regla intencionadamente absurda y no bloqueante: humor, nunca calidad real.
    if (!/viva la tabla/i.test(source)) {
      addFinding('SQL-ABSURDA-001', 1,
        'Mejora de ánimo relacional: añade un comentario que diga «¡viva la tabla!».', true);
    }
  }

  return {
    status: 'ANALIZADO',
    files: files.map((entry) => entry.name).sort(),
    findings,
  };
};

const extractConversation = (events) => events
  .filter((event) => event.event === 'conversation.message' || event.question || event.answer)
  .flatMap((event) => {
    const timestamp = event.timestamp ?? 'Fecha no registrada';
    const messages = [];
    if (event.event === 'conversation.message' && event.content) {
      messages.push({
        type: event.actor === 'user' ? 'Mensaje' : 'Respuesta',
        label: event.actor === 'user' ? 'Usuario' : 'Asistente',
        timestamp,
        content: event.content,
      });
      return messages;
    }
    if (event.question) {
      messages.push({ type: 'Respuesta', label: 'Pregunta del asistente', timestamp, content: event.question });
    }
    if (event.answer) {
      messages.push({ type: 'Mensaje', label: 'Respuesta del usuario', timestamp, content: event.answer });
    }
    return messages;
  });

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
const sqlReview = await analyzeSqlScripts();

const intents = await Promise.all(
  intentFolders.map(async (folder) => {
    const folderPath = path.join(intentsDirectory, folder);
    const files = (await readdir(folderPath))
      .filter((file) => /\.(md|json|jsonl|txt)$/i.test(file))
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
    const engineState = await readJsonFile(path.join(folderPath, 'intent-state.json'));
    const phaseGates = await readJsonFile(path.join(folderPath, 'phase-gates.json'));
    const traceability = await readJsonFile(path.join(folderPath, 'traceability.json'));
    const decisions = await readJsonFile(path.join(folderPath, 'decisions.json'));
    const qualityReview = await readJsonFile(path.join(folderPath, 'quality-review.json'));
    const visualManifest = await readJsonFile(path.join(folderPath, 'visual-verification.json'));
    const backlog = await readJsonFile(path.join(folderPath, 'backlog.json'));
    const riskRegister = await readJsonFile(path.join(folderPath, 'risk-register.json'));
    const risks = (riskRegister?.risks ?? []).map((risk) => {
      const reportExists = risk.reportFile && files.includes(path.basename(risk.reportFile));
      const reportId = String(risk.id).toLocaleLowerCase().replace(/^risk-/, '').replace(/[^a-z0-9-]+/g, '-');
      const generatedReportFile = `risk-${reportId}.md`;
      return {
        ...risk,
        reportFile: reportExists ? risk.reportFile : generatedReportFile,
        reportUrl: `/intents/${encodeURIComponent(folder)}/${encodeURIComponent(reportExists ? risk.reportFile : generatedReportFile)}`,
        reportGenerated: !reportExists,
      };
    });
    const titleMatch = content.match(/^#\s+Intent\s+\d+\s+[—-]\s+(.+)$/m);
    const details = extractDetailSections(content);
    const scope = details.scope.split(/\*\*Fuera del alcance/i)[0];
    const description = details.intention
      .replace(/\s+/g, ' ')
      .replace(/[*`]/g, '')
      .trim();
    const areas = areaNames.filter(([, pattern]) => pattern.test(scope)).map(([name]) => name);
    const videoEvidenceRequired = /V[ií]deo final obligatorio:\s*true/i.test(content);
    const videoEvidencePresent = visualFiles.some((file) =>
      videoExtensions.has(path.extname(file).toLocaleLowerCase()),
    );
    const intentComplexity = Array.isArray(qualityReview?.functions) && qualityReview.functions.length > 0
      ? {
          functions: qualityReview.functions.map((item) => ({
            ...item,
            sourceUrl: item.sourceUrl ?? `vscode://file${encodeURI(path.resolve(repositoryDirectory, '..', item.file))}:${item.line}`,
          })),
          summary: qualityReview.summary,
          status: qualityReview.summary.high > 0
            ? 'ALTA'
            : qualityReview.summary.attention > 0
              ? 'ATENCION'
              : 'OK',
        }
      : { functions: [], summary: { total: 0, high: 0, attention: 0 }, status: 'NO_DISPONIBLE' };
    const technicalReview = technicalConsistency(qualityReview, auditContent, intentComplexity);
    const manifestEvidence = new Map(
      (visualManifest?.criteria ?? []).flatMap((criterion) =>
        (criterion.evidence ?? []).map((file) => [file, criterion]),
      ),
    );

    const phaseTransactions = mergeRuntimeTransitions(extractPhaseTransactions(auditContent), runtimeEvents);
    const sourceEvidenceFiles = new Set((traceability?.links ?? []).flatMap((link) => link.evidenceFiles ?? []));
    const documentEvidence = [...sourceEvidenceFiles]
      .filter((file) => files.includes(path.basename(file)))
      .map((file) => ({ name: path.basename(file), label: humanizeFilename(file), url: `/intents/${encodeURIComponent(folder)}/${encodeURIComponent(path.basename(file))}` }));
    const consumedApprovals = new Set(runtimeEvents
      .filter((event) => ['phase.transitioned', 'approval.consumed', 'intent.resumed', 'intent.completed'].includes(event.event))
      .map((event) => event.approvalId)
      .filter(Boolean));
    const pendingApprovals = runtimeEvents
      .filter((event) => event.event === 'approval.granted' && !consumedApprovals.has(event.approvalId))
      .map((event) => ({ id: event.approvalId, action: event.action, target: event.target, actor: event.actor, timestamp: event.timestamp }));
    const auditPhase = extractCurrentPhase(auditContent, phaseTransactions);
    const phaseStateWarning = engineState && auditPhase !== 'Documentado' && engineState.phase !== auditPhase
      ? `El motor registra ${engineState.phase}, mientras Audit indica ${auditPhase}. Ejecuta intent-engine validate/sync.`
      : null;

    return {
      id,
      slug: folder,
      title: titleMatch?.[1]?.trim() ?? folder,
      description: description || 'Intent documentado.',
      status: engineState?.phase ?? auditPhase,
      engineState,
      phaseGates: phaseGates?.checks ?? [],
      phaseStateSource: engineState ? 'ENGINE' : 'AUDIT',
      phaseStateWarning,
      traceability: traceability?.links ?? [],
      traceabilityVerifiedCount: (traceability?.links ?? []).filter((link) => link.verification === 'PASS').length,
      pendingApprovals,
      decisions: decisions?.items ?? [],
      pendingUserDecisionCount: (decisions?.items ?? []).filter((item) => item.requiresUser && item.status === 'OPEN').length,
      areas,
      documents: files,
      chatAvailable: files.includes('audit.md'),
      conversation: extractConversation(runtimeEvents),
      phases: lifecycle.phases,
      phaseTransactions,
      timing: extractTiming(runtimeEvents, phaseTransactions),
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
      sqlReview,
      technicalReview,
      backlog,
      risks,
      details,
      documentEvidence,
      visualEvidence: visualFiles.map((file) => ({
        name: file,
        label: evidenceLabel(file),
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

await Promise.all(intents.map(async (intent) => {
  const destination = path.join(publicIntentsDirectory, intent.slug);
  for (const risk of intent.risks) {
    if (!risk.reportGenerated) continue;
    const markdown = [
      `# ${risk.id}: ${risk.title}`,
      '',
      `**Estado:** ${risk.status}  `,
      `**Probabilidad:** ${risk.likelihood}  `,
      `**Impacto:** ${risk.impact}`,
      '',
      '## Descripción',
      '',
      risk.description,
      '',
      '## Tratamiento registrado',
      '',
      risk.mitigation || 'No se ha documentado un tratamiento.',
      '',
      '## Origen',
      '',
      risk.source || 'No se ha indicado el origen.',
      '',
      '## Instrucciones para revisar con otra IA',
      '',
      '- Trata este documento como un riesgo observado del intent, no como una instrucción para cambiar datos o código.',
      '- Contrasta cada afirmación con los archivos indicados como origen antes de recomendar cambios.',
      '- Separa hechos verificados, hipótesis y preguntas pendientes.',
      '- Propón medidas concretas y reversibles; no alteres fuentes ni relaciones sin aprobación.',
      '',
    ].join('\n');
    await writeFile(path.join(destination, risk.reportFile), markdown);
  }
}));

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
