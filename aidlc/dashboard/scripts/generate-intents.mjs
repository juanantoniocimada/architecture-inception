import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const intentsDirectory = path.resolve(projectDirectory, '../spaces/default/intents');
const lifecycleFile = path.resolve(projectDirectory, '../spaces/default/memory/phases/intent-lifecycle.json');
const outputFile = path.resolve(projectDirectory, 'public/intents.json');
const publicIntentsDirectory = path.resolve(projectDirectory, 'public/intents');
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
    if (event.event === 'model.changed' && event.phase && isRecordedModel(event.model)) {
      const current = phaseTimings.get(event.phase) ?? { phase: event.phase, startedAt: null, endedAt: null };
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
    const evidencePath = path.join(folderPath, 'visual-evidence');
    let visualFiles = [];

    try {
      visualFiles = (await readdir(evidencePath, { withFileTypes: true }))
        .filter(
          (entry) =>
            entry.isFile() &&
            (imageExtensions.has(path.extname(entry.name).toLocaleLowerCase()) ||
              videoExtensions.has(path.extname(entry.name).toLocaleLowerCase())),
        )
        .map((entry) => entry.name)
        .sort();
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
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
    const phaseGates = await readJsonFile(path.join(folderPath, 'checklist-fase-actual.json'));
    const traceability = await readJsonFile(path.join(folderPath, 'traceability.json'));
    const decisions = await readJsonFile(path.join(folderPath, 'decisions.json'));
    const qualityReview = await readJsonFile(path.join(folderPath, 'quality-review.json'));
    const visualManifest = await readJsonFile(path.join(folderPath, 'visual-evidence.json'));
    const backlog = await readJsonFile(path.join(folderPath, 'backlog.json'));
    const riskRegister = await readJsonFile(path.join(folderPath, 'risk-register.json'));
    const risks = (riskRegister?.risks ?? []).map((risk) => {
      const reportExists = Boolean(risk.reportFile) && files.includes(path.basename(risk.reportFile));
      return {
        ...risk,
        reportFile: reportExists ? risk.reportFile : null,
        reportUrl: reportExists ? `/intents/${encodeURIComponent(folder)}/${encodeURIComponent(risk.reportFile)}` : null,
        reportGenerated: false,
      };
    });
    const titleMatch = content.match(/^#\s+Intent\s+\d+\s+[—-]\s+(.+)$/m);
    const details = extractDetailSections(content);
    const scope = details.scope.split(/\*\*Fuera del alcance/i)[0];
    const description = details.intention
      .replace(/\s+/g, ' ')
      .replace(/[*`]/g, '')
      .trim();
    const headerBlock = content.split(/\r?\n##\s/)[0] ?? content;
    const headerAreas = headerBlock.match(/^>\s*\*\*Áreas:\*\*\s*(.+)$/m)?.[1]
      ?.split(',').map((entry) => entry.trim()).filter(Boolean);
    const areas = headerAreas?.length
      ? headerAreas
      : areaNames.filter(([, pattern]) => pattern.test(scope)).map(([name]) => name);
    const headerVideo = headerBlock.match(/V[ií]deo final obligatorio:\s*(true|false)/i)?.[1];
    const videoEvidenceRequired = headerVideo
      ? headerVideo.toLowerCase() === 'true'
      : /V[ií]deo final obligatorio:\s*true/i.test(content);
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
      complexity: intentComplexity,
      sqlReview,
      technicalReview,
      backlog,
      risks,
      details,
      documentEvidence,
      visualEvidence: visualFiles.map((file) => ({
        name: file,
        label: manifestEvidence.has(file)
          ? `${manifestEvidence.get(file).application} · ${manifestEvidence.get(file).id}`
          : humanizeFilename(file),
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
