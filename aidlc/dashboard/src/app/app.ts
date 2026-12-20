import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { MermaidDiagram } from './mermaid-diagram';
import { IntentFlowComponent, type IntentFlow } from './intent-flow';

interface IntentTask {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: string;
  engineState: IntentEngineState | null;
  phaseGates: PhaseGate[];
  phaseStateSource: 'ENGINE' | 'AUDIT';
  phaseStateWarning: string | null;
  traceability: TraceabilityLink[];
  traceabilityVerifiedCount: number;
  pendingApprovals: Array<{ id: string; action: string; target: string; actor: string; timestamp: string }>;
  decisions: IntentDecision[];
  pendingUserDecisionCount: number;
  areas: string[];
  documents: string[];
  chatAvailable: boolean;
  conversation: AuditEvent[];
  flow: IntentFlow;
  phases: IntentPhase[];
  phaseTransactions: PhaseTransaction[];
  timing: IntentTiming | null;
  complexity: IntentComplexity;
  sqlReview: SqlReview;
  details: IntentDetails;
  documentEvidence: DocumentEvidence[];
  visualEvidence: VisualEvidence[];
  visualVerification: VisualVerification;
  technicalReview: TechnicalReview;
  backlog: Backlog | null;
  risks: IntentRisk[];
}

interface IntentEngineState {
  phase: string;
  status: string;
  sequence: number;
  updatedAt: string;
}

interface PhaseGate {
  id: string;
  description: string;
  status: 'PENDING' | 'PASS' | 'BLOCKED';
  evidence: string;
}

interface TraceabilityLink {
  criterion: string;
  backlogItemIds: string[];
  codeFiles?: string[];
  evidenceFiles: string[];
  verification?: 'PENDING' | 'PASS' | 'BLOCKED';
}

interface IntentDecision {
  id: string;
  question: string;
  requiresUser: boolean;
  status: 'OPEN' | 'RESOLVED';
  resolution?: string;
  source: string;
}

interface IntentPhase {
  id: string;
  name: string;
  description: string;
}

interface IntentDetails {
  intention: string;
  context: string;
  result: string;
  scope: string;
  acceptance: string;
  openQuestions: string;
  stakeholders: string;
}

interface PhaseTransaction {
  from: string;
  to: string;
  timestamp: string;
  questions: string[];
}

interface VisualEvidence {
  name: string;
  label: string;
  category: string;
  mediaType?: 'image' | 'video';
  url: string;
}

interface DocumentEvidence {
  name: string;
  label: string;
  url: string;
}

interface PhaseTimeSegment {
  phase: string;
  durationMs: number;
  percent: number;
  color: string;
}

interface VisualVerification {
  videoRequired: boolean;
  videoPresent: boolean;
  status: 'BLOCKED' | 'READY';
  viewport: { width: number; height: number } | null;
  criteria: VisualCriterion[];
}

interface VisualCriterion {
  id: string;
  application: string;
  route: string;
  expected: string;
  evidence?: string[];
}

interface TechnicalReview {
  status: 'OK' | 'ATENCION' | 'NO_DISPONIBLE';
  issues: string[];
}

interface SqlReview {
  status: 'ANALIZADO' | 'NO_DISPONIBLE';
  files: string[];
  findings: Array<{ rule: string; file: string; line: number; message: string; absurd: boolean }>;
}

interface IntentRisk {
  id: string;
  title: string;
  description: string;
  likelihood: 'BAJA' | 'MEDIA' | 'ALTA' | 'NO_EVALUADO';
  impact: 'BAJO' | 'MEDIO' | 'ALTO' | 'NO_EVALUADO';
  status: 'ABIERTO' | 'MITIGADO' | 'ACEPTADO' | 'CERRADO';
  mitigation: string;
  source: string;
  reportFile?: string | null;
  reportUrl?: string | null;
  reportGenerated?: boolean;
}

interface Backlog {
  version: number;
  phase: 'SPECIFICATION' | 'CONSTRUCTION';
  items: BacklogItem[];
}

interface BacklogItem {
  type: 'HU' | 'EPICA';
  id: string;
  title: string;
  description: string;
  areas: string[];
  status: 'PENDIENTE' | 'EN CURSO' | 'BLOQUEADA' | 'HECHA';
  acceptanceCriteria?: string[];
  dependsOn?: string[];
  stories?: BacklogStory[];
}

interface BacklogStory {
  type: 'HU';
  id: string;
  title: string;
  description: string;
  areas: string[];
  status: 'PENDIENTE' | 'EN CURSO' | 'BLOQUEADA' | 'HECHA';
  acceptanceCriteria: string[];
  dependsOn?: string[];
}

interface IntentTiming {
  startedAt: string | null;
  endedAt: string | null;
  totalDurationMs: number | null;
  estimated: boolean;
  basis?: string;
  models: string[];
  modelChanges: ModelChange[];
  phases: PhaseTiming[];
}

interface ModelChange {
  timestamp: string;
  from: string | null;
  to: string | null;
}

interface PhaseTiming {
  phase: string;
  startedAt: string | null;
  endedAt: string | null;
  durationMs: number | null;
  modelDurationMs: number | null;
  toolsDurationMs: number | null;
  humanDurationMs: number | null;
  estimated: boolean;
  model: string | null;
}

interface AuditEvent {
  type: 'Mensaje' | 'Respuesta' | 'Transición' | 'Verificación' | 'Hallazgo';
  label: string;
  timestamp: string;
  content: string;
}

interface IntentsData {
  generatedAt: string;
  intents: IntentTask[];
}

interface IntentComplexity {
  status: 'OK' | 'ATENCION' | 'ALTA' | 'NO_DISPONIBLE';
  functions: ComplexityFunction[];
  summary: {
    total: number;
    high: number;
    attention: number;
  };
}

interface ComplexityFunction {
  name: string;
  file: string;
  sourceUrl: string | null;
  line: number;
  snippet: string;
  code: string;
  complexity: number;
  lines: number;
  parameters: number;
  returns: number;
  maxNesting: number;
  cognitiveComplexity: number;
  calls: number;
  status: 'OK' | 'ATENCION' | 'ALTA';
}

type MarkdownBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'quote'; text: string }
  | { type: 'code'; language: string; lines: string[] };

@Component({
  selector: 'app-root',
  imports: [MermaidDiagram, IntentFlowComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly refreshTimer: ReturnType<typeof setInterval>;
  private refreshInFlight = false;
  private sourceGeneratedAt = '';

  protected readonly intents = signal<IntentTask[]>([]);
  protected readonly users = signal<Array<{ id: string; username: string; password: string; role: string; createdAt: string }>>([]);
  protected readonly usersError = signal<string | null>(null);
  protected readonly businessPrompt = signal('');
  protected readonly promptSaving = signal(false);
  protected readonly promptSaved = signal(false);
  protected readonly section = signal<'intents'>('intents');
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly search = signal('');
  protected readonly selectedArea = signal('Todas');
  protected readonly selectedIntent = signal<IntentTask | null>(null);
  protected readonly detailTab = signal<'summary' | 'backlog' | 'risks' | 'code' | 'audit' | 'evidence' | 'business'>('business');
  protected readonly detailVisible = signal(false);
  protected readonly generatedAt = signal('');
  protected readonly selectedDocument = signal('');
  protected readonly selectedEvidence = signal<VisualEvidence | null>(null);
  protected readonly selectedComplexityFunction = signal<ComplexityFunction | null>(null);
  protected readonly documentBlocks = signal<MarkdownBlock[]>([]);
  protected readonly documentLoading = signal(false);
  protected readonly documentError = signal('');
  protected readonly activePhaseIndex = signal(0);
  protected readonly phaseTransactions = signal<PhaseTransaction[]>([]);
  protected readonly auditEvents = signal<AuditEvent[]>([]);
  protected readonly auditContent = signal('');
  protected readonly auditFilter = signal<'Todos' | AuditEvent['type']>('Todos');
  protected readonly chatLoading = signal(false);
  protected readonly chatError = signal('');
  protected readonly auditTypes = computed(() => {
    const events = this.auditEvents().length
      ? this.auditEvents()
      : this.selectedIntent()?.conversation ?? [];
    return [...new Set(events.map((event) => event.type))];
  });
  protected readonly filteredAuditEvents = computed(() => {
    const events = this.auditEvents().length
      ? this.auditEvents()
      : this.selectedIntent()?.conversation ?? [];
    const filter = this.auditFilter();
    return filter === 'Todos' ? events : events.filter((event) => event.type === filter);
  });
  protected formatDuration(durationMs: number | null): string {
    if (durationMs === null) return 'No disponible';
    const totalMinutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    if (totalMinutes === 0) return `${seconds}s`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min ${seconds}s`;
  }

  protected formatPercent(value: number): string {
    return Math.round(value).toString() + '%';
  }

  protected codeOutcome(intent: IntentTask): 'OK' | 'KO' | 'PENDIENTE' {
    if (intent.complexity.status === 'NO_DISPONIBLE') return 'PENDIENTE';
    return intent.complexity.status === 'OK' ? 'OK' : 'KO';
  }

  protected phaseTiming(intent: IntentTask, phaseId: string): PhaseTiming | undefined {
    return intent.timing?.phases.find((phase) => phase.phase === phaseId);
  }

  protected phaseName(intent: IntentTask, phaseId: string): string {
    return intent.phases.find((phase) => phase.id === phaseId)?.name ?? phaseId;
  }

  protected renderIntentMarkdown(markdown: string): string {
    const inline = (value: string): string => value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    const blocks: string[] = [];
    const paragraphs: string[] = [];
    const listItems: string[] = [];
    const flushParagraph = (): void => {
      if (paragraphs.length) blocks.push(`<p>${paragraphs.map(inline).join('<br>')}</p>`);
      paragraphs.length = 0;
    };
    const flushList = (): void => {
      if (listItems.length) blocks.push(`<ul>${listItems.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
      listItems.length = 0;
    };

    for (const line of markdown.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushParagraph();
        flushList();
      } else if (/^[-*]\s+/.test(trimmed)) {
        flushParagraph();
        listItems.push(trimmed.replace(/^[-*]\s+/, ''));
      } else {
        flushList();
        paragraphs.push(trimmed);
      }
    }
    flushParagraph();
    flushList();
    return blocks.join('');
  }

  protected phaseTimeSegments(intent: IntentTask): PhaseTimeSegment[] {
    const palette = ['#2563eb', '#8b5cf6', '#14b8a6', '#f59e0b', '#ef4444', '#06b6d4', '#84cc16', '#ec4899'];
    const phases = intent.timing?.phases.filter((phase) => (phase.durationMs ?? 0) > 0) ?? [];
    const total = phases.reduce((sum, phase) => sum + (phase.durationMs ?? 0), 0);
    if (!total) return [];
    return phases.map((phase) => ({
      phase: this.phaseName(intent, phase.phase),
      durationMs: phase.durationMs ?? 0,
      percent: ((phase.durationMs ?? 0) / total) * 100,
      color: palette[Math.max(0, intent.phases.findIndex((item) => item.id === phase.phase)) % palette.length],
    }));
  }

  protected phaseTimeGradient(intent: IntentTask): string {
    let position = 0;
    const stops = this.phaseTimeSegments(intent).map((segment) => {
      const start = position;
      position += segment.percent;
      return `${segment.color} ${start}% ${position}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }

  protected setAuditFilter(value: string): void {
    if (value === 'Todos' || this.auditTypes().includes(value as AuditEvent['type'])) {
      this.auditFilter.set(value as 'Todos' | AuditEvent['type']);
    }
  }

  protected auditTypeCount(type: AuditEvent['type']): number {
    const events = this.auditEvents().length
      ? this.auditEvents()
      : this.selectedIntent()?.conversation ?? [];
    return events.filter((event) => event.type === type).length;
  }

  protected readonly areas = computed(() =>
    [...new Set(this.intents().flatMap((intent) => intent.areas))].sort(),
  );

  protected readonly filteredIntents = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const area = this.selectedArea();

    return this.intents().filter(
      (intent) =>
        (area === 'Todas' || intent.areas.includes(area)) &&
        (!query ||
          `${intent.id} ${intent.title} ${intent.description}`
            .toLocaleLowerCase()
            .includes(query)),
    );
  });

  protected readonly totalDocuments = computed(() =>
    this.intents().reduce((total, intent) => total + intent.documents.length, 0),
  );

  constructor() {
    this.refreshTimer = setInterval(() => this.refreshIntents(false), 5000);
    this.refreshIntents(true);
    this.loadUsers();
  }

  private loadUsers(): void {
    this.http.get<Array<{ id: string; username: string; password: string; role: string; createdAt: string }>>('/api/users').subscribe({
      next: (users) => { this.users.set(users); this.usersError.set(null); },
      error: () => { this.usersError.set('No se pudo cargar usuarios (¿backend inception en :3015?)'); },
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.refreshTimer);
  }

  private refreshIntents(initial: boolean): void {
    if (this.refreshInFlight) return;
    this.refreshInFlight = true;
    const previousGeneratedAt = this.sourceGeneratedAt;
    this.http.get<IntentsData>(`/intents.json?refresh=${Date.now()}`).subscribe({
      next: (data) => {
        this.intents.set(data.intents);
        this.sourceGeneratedAt = data.generatedAt;
        this.generatedAt.set(
          new Date(data.generatedAt).toLocaleString('es-ES', {
            dateStyle: 'short',
            timeStyle: 'short',
          }),
        );
        const selectedSlug = this.selectedIntent()?.slug;
        const refreshedSelection = selectedSlug
          ? data.intents.find((intent) => intent.slug === selectedSlug) ?? null
          : null;

        if (refreshedSelection) {
          this.selectedIntent.set(refreshedSelection);
          const transactions = this.readPhaseTransactions(refreshedSelection);
          this.phaseTransactions.set(transactions);
          this.activePhaseIndex.set(this.phaseIndexForTransactions(refreshedSelection, transactions));
          if (previousGeneratedAt && data.generatedAt !== previousGeneratedAt) {
            if (this.detailTab() === 'audit') this.loadAudit(refreshedSelection);
            if (this.selectedDocument()) this.openDocument(refreshedSelection, this.selectedDocument());
          }
        } else if (selectedSlug) {
          this.selectedIntent.set(null);
          this.detailVisible.set(false);
          this.closeDocument();
        } else if (initial && data.intents[0]) {
          this.selectIntent(data.intents[0]);
        }
        this.loading.set(false);
        this.loadError.set('');
        this.refreshInFlight = false;
      },
      error: (error: unknown) => {
        if (initial) {
          console.error('No se pudieron cargar los intents', error);
          this.loadError.set('No se pudieron cargar los intents generados.');
          this.loading.set(false);
        }
        this.refreshInFlight = false;
      },
    });
  }

  protected updateSearch(value: string): void {
    this.search.set(value);
  }

  protected selectArea(area: string): void {
    this.selectedArea.set(area);
  }

  protected selectSection(section: 'intents'): void {
    this.section.set(section);
    this.detailVisible.set(false);
    this.closeDocument();
  }

  protected selectDetailTab(tab: 'summary' | 'backlog' | 'risks' | 'code' | 'audit' | 'evidence' | 'business'): void {
    this.detailTab.set(tab);
  }


  protected selectIntent(intent: IntentTask): void {
    this.selectedIntent.set(intent);
    this.detailTab.set('business');
    this.selectedDocument.set('');
    this.selectedEvidence.set(null);
    this.selectedComplexityFunction.set(null);
    this.auditFilter.set('Todos');
    this.documentBlocks.set([]);
    this.documentError.set('');
    this.activePhaseIndex.set(0);
    const transactions = this.readPhaseTransactions(intent);
    this.phaseTransactions.set(transactions);
    this.activePhaseIndex.set(this.phaseIndexForTransactions(intent, transactions));
    this.auditEvents.set([]);
    this.auditContent.set('');
    this.businessPrompt.set('');
    this.promptSaved.set(false);
    this.loadAudit(intent);
    this.loadBusinessPrompt(intent);
  }

  private loadBusinessPrompt(intent: IntentTask): void {
    this.http.get<{ initialPrompt?: string | null }>(`/api/intents/${encodeURIComponent(intent.slug)}`).subscribe({
      next: (data) => this.businessPrompt.set(data.initialPrompt ?? ''),
      error: () => this.businessPrompt.set(''),
    });
  }

  protected saveBusinessPrompt(): void {
    const intent = this.selectedIntent();
    if (!intent || this.promptSaving()) return;
    this.promptSaving.set(true);
    this.promptSaved.set(false);
    this.http.put(`/api/intents/${encodeURIComponent(intent.slug)}/prompt`, { initialPrompt: this.businessPrompt() }).subscribe({
      next: () => { this.promptSaving.set(false); this.promptSaved.set(true); },
      error: () => { this.promptSaving.set(false); this.promptSaved.set(false); },
    });
  }

  private loadAudit(intent: IntentTask): void {
    this.chatError.set('');
    this.chatLoading.set(intent.chatAvailable);
    // Runtime messages are already part of the intent manifest. Show them
    // immediately so Audit remains a usable chat if the Markdown file fails.
    this.auditEvents.set(intent.conversation);
    if (!intent.chatAvailable) {
      this.chatLoading.set(false);
      return;
    }
    this.http
      .get(`/intents/${encodeURIComponent(intent.slug)}/audit.md?refresh=${Date.now()}`, {
        responseType: 'text',
      })
      .subscribe({
        next: (content) => {
          this.auditContent.set(content);
          // Runtime conversation events are authoritative when present. audit.md
          // also contains phase transitions, so do not parse those into the chat.
          const conversation = intent.conversation.length > 0
            ? intent.conversation
            : this.parseAudit(content).filter((event) => event.type === 'Mensaje' || event.type === 'Respuesta');
          this.auditEvents.set([...conversation].sort(
            (left, right) => this.auditTimestamp(left.timestamp) - this.auditTimestamp(right.timestamp),
          ));
          this.chatLoading.set(false);
        },
        error: (error: unknown) => {
          console.error('No se pudo cargar el audit del intent', error);
          this.chatError.set('No se pudo cargar audit.md. Se muestran los mensajes disponibles del intent.');
          this.chatLoading.set(false);
        },
      });
  }

  protected openIntent(intent: IntentTask): void {
    this.selectIntent(intent);
    this.detailVisible.set(true);
  }

  protected returnToIntentList(): void {
    this.detailVisible.set(false);
  }

  protected phaseProgress(intent: IntentTask): number {
    if (intent.phases.length < 2) {
      return 0;
    }

    return Math.round((this.activePhaseIndex() / (intent.phases.length - 1)) * 100);
  }

  protected phaseProgressForIntent(intent: IntentTask): number {
    if (intent.phases.length < 2) {
      return 0;
    }

    const transactions = this.readPhaseTransactions(intent);
    const phaseIndex = this.phaseIndexForTransactions(intent, transactions);
    return Math.round((phaseIndex / (intent.phases.length - 1)) * 100);
  }

  private phaseIndexForTransactions(
    intent: IntentTask,
    transactions: PhaseTransaction[],
  ): number {
    return transactions.reduce((highestIndex, transaction) => {
      const phaseIndex = intent.phases.findIndex((phase) => phase.id === transaction.to);
      return Math.max(highestIndex, phaseIndex);
    }, 0);
  }

  protected phaseDashOffset(intent: IntentTask): number {
    const circumference = 276.46;
    return circumference * (1 - this.phaseProgress(intent) / 100);
  }

  private readPhaseTransactions(intent: IntentTask): PhaseTransaction[] {
    return intent.phaseTransactions;
  }

  private parseAudit(content: string): AuditEvent[] {
    const events: AuditEvent[] = [];
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    let current: Omit<AuditEvent, 'content'> | null = null;
    const body: string[] = [];
    let currentDate = '';

    const flush = (): void => {
      if (!current) {
        return;
      }

      const message = body
        .map((line) => line.replace(/^>\s?/, '').trimEnd())
        .join('\n')
        .trim();

      if (message) {
        events.push({ ...current, content: message });
      }
      body.length = 0;
      current = null;
    };

    for (const line of lines) {
      const dateHeading = line.match(
        /^###\s+(\d{4}-\d{2}-\d{2})(?:\s+[-·—]?\s*(\d{2}:\d{2}))?$/,
      );
      const eventHeading = line.match(/^#{3,4}\s+(.+)$/);

      if (dateHeading) {
        flush();
        currentDate = dateHeading[2]
          ? `${dateHeading[1]} ${dateHeading[2]}`
          : dateHeading[1];
        continue;
      }

      if (eventHeading) {
        flush();
        const heading = eventHeading[1];
        const conversationHeading = heading.match(/^Mensaje\s+—\s+(user|assistant)\s+—\s+(.+)$/i);
        const type: AuditEvent['type'] = conversationHeading
          ? conversationHeading[1].toLocaleLowerCase() === 'user' ? 'Mensaje' : 'Respuesta'
          : heading.startsWith('Mensaje')
            ? 'Mensaje'
            : heading.startsWith('Transición')
            ? 'Transición'
            : heading.startsWith('Hallazgo')
              ? 'Hallazgo'
            : heading.startsWith('Verificación') || heading.startsWith('Resultado') || heading.startsWith('Evidencia')
              ? 'Verificación'
            : heading.startsWith('Decisión') || heading.startsWith('Preguntas') || heading.startsWith('Limitación')
                ? 'Hallazgo'
                : heading.startsWith('Respuesta')
                  ? 'Respuesta'
                  : 'Hallazgo';
        current = {
          type,
          label: conversationHeading
            ? conversationHeading[1].toLocaleLowerCase() === 'user' ? 'Usuario' : 'Asistente'
            : heading,
          timestamp: conversationHeading?.[2] ?? (currentDate ? `${currentDate} · hora no registrada` : 'Fecha no registrada'),
        };
        continue;
      }

      if (/^#{1,3}\s+/.test(line)) {
        flush();
        continue;
      }

      if (current) {
        body.push(line);
      }
    }

    flush();
    return events.sort((left, right) => this.auditTimestamp(right.timestamp) - this.auditTimestamp(left.timestamp));
  }

  private auditTimestamp(timestamp: string): number {
    const parsed = Date.parse(timestamp.replace(' · hora no registrada', ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  protected openDocument(intent: IntentTask, document: string): void {
    this.selectedDocument.set(document);
    this.documentLoading.set(true);
    this.documentError.set('');
    this.documentBlocks.set([]);

    this.http
      .get(`/intents/${encodeURIComponent(intent.slug)}/${encodeURIComponent(document)}`, {
        responseType: 'text',
      })
      .subscribe({
        next: (content) => {
          const extension = document.split('.').at(-1)?.toLocaleLowerCase();
          if (extension === 'json' || extension === 'jsonl') {
            const formatted = content
              .split(/\r?\n/)
              .filter((line) => line.trim())
              .map((line) => {
                try {
                  return JSON.stringify(JSON.parse(line), null, 2);
                } catch {
                  return line;
                }
              })
              .join('\n');
            this.documentBlocks.set([{ type: 'code', language: 'json', lines: formatted.split('\n') }]);
          } else if (extension === 'md') {
            this.documentBlocks.set(this.parseMarkdown(content));
          } else {
            this.documentBlocks.set([{ type: 'code', language: 'text', lines: content.split(/\r?\n/) }]);
          }
          this.documentLoading.set(false);
        },
        error: (error: unknown) => {
          console.error('No se pudo cargar el documento', error);
          this.documentError.set('No se pudo cargar el documento seleccionado.');
          this.documentLoading.set(false);
        },
      });
  }

  protected closeDocument(): void {
    this.selectedDocument.set('');
    this.documentBlocks.set([]);
    this.documentError.set('');
  }

  protected openEvidence(evidence: VisualEvidence): void {
    this.selectedEvidence.set(evidence);
  }

  protected evidenceIndex(): number {
    const intent = this.selectedIntent();
    const evidence = this.selectedEvidence();
    return intent && evidence ? intent.visualEvidence.findIndex((item) => item.url === evidence.url) : -1;
  }

  protected previousEvidence(): void {
    const intent = this.selectedIntent();
    const index = this.evidenceIndex();
    if (!intent || index <= 0) return;
    this.selectedEvidence.set(intent.visualEvidence[index - 1]);
  }

  protected nextEvidence(): void {
    const intent = this.selectedIntent();
    const index = this.evidenceIndex();
    if (!intent || index < 0 || index >= intent.visualEvidence.length - 1) return;
    this.selectedEvidence.set(intent.visualEvidence[index + 1]);
  }

  protected closeEvidence(): void {
    this.selectedEvidence.set(null);
  }

  protected openComplexityFunction(item: ComplexityFunction): void {
    this.selectedComplexityFunction.set(item);
  }

  protected openComplexityAlert(intent: IntentTask): void {
    const alert = intent.complexity.functions.find((item) => item.status !== 'OK');
    if (alert) {
      this.openComplexityFunction(alert);
    }
  }

  protected closeComplexityFunction(): void {
    this.selectedComplexityFunction.set(null);
  }

  private parseMarkdown(content: string): MarkdownBlock[] {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const blocks: MarkdownBlock[] = [];
    let index = 0;

    while (index < lines.length) {
      const line = lines[index];
      if (!line.trim()) {
        index++;
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        blocks.push({ type: 'heading', level: heading[1].length, text: this.cleanInline(heading[2]) });
        index++;
        continue;
      }

      if (line.startsWith('```')) {
        const language = line.slice(3).trim();
        const code: string[] = [];
        index++;
        while (index < lines.length && !lines[index].startsWith('```')) {
          code.push(lines[index]);
          index++;
        }
        blocks.push({ type: 'code', language, lines: code });
        index++;
        continue;
      }

      if (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1])) {
        const cells = (value: string): string[] => value.trim().replace(/^\||\|$/g, '').split('|').map((cell) => this.cleanInline(cell));
        const headers = cells(line);
        index += 2;
        const rows: string[][] = [];
        while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
          rows.push(cells(lines[index]));
          index++;
        }
        blocks.push({ type: 'table', headers, rows });
        continue;
      }

      const quote = line.match(/^>\s?(.*)$/);
      if (quote) {
        blocks.push({ type: 'quote', text: this.cleanInline(quote[1]) });
        index++;
        continue;
      }

      if (/^[-*]\s+/.test(line)) {
        const items: string[] = [];
        while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
          items.push(this.cleanInline(lines[index].replace(/^[-*]\s+/, '')));
          index++;
        }
        blocks.push({ type: 'list', items });
        continue;
      }

      const paragraph = [line];
      index++;
      while (
        index < lines.length &&
        lines[index].trim() &&
        !/^(#{1,6}\s|```|>\s?|[-*]\s+)/.test(lines[index])
      ) {
        paragraph.push(lines[index]);
        index++;
      }
      blocks.push({ type: 'paragraph', text: this.cleanInline(paragraph.join(' ')) });
    }

    return blocks;
  }

  private cleanInline(text: string): string {
    return text
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .trim();
  }
}
