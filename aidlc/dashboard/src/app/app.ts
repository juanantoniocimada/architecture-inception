import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MermaidDiagram } from './mermaid-diagram';

interface IntentTask {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: string;
  areas: string[];
  documents: string[];
  chatAvailable: boolean;
  phases: IntentPhase[];
  phaseTransactions: PhaseTransaction[];
  timing: IntentTiming | null;
  complexity: IntentComplexity;
  details: IntentDetails;
  visualEvidence: VisualEvidence[];
  visualVerification: VisualVerification;
  technicalReview: TechnicalReview;
  backlog: Backlog | null;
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

interface EvidenceGroup {
  category: string;
  evidence: VisualEvidence[];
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

interface Backlog {
  version: number;
  phase: 'CONSTRUCTION';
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
  type: 'Mensaje' | 'Respuesta' | 'Transición' | 'Verificación';
  label: string;
  timestamp: string;
  content: string;
}

interface IntentsData {
  generatedAt: string;
  intents: IntentTask[];
  memoryDocuments: MemoryDocument[];
}

interface MemoryDocument {
  name: string;
  content: string;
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
  | { type: 'quote'; text: string }
  | { type: 'code'; language: string; lines: string[] };

@Component({
  selector: 'app-root',
  imports: [MermaidDiagram],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly http = inject(HttpClient);

  protected readonly intents = signal<IntentTask[]>([]);
  protected readonly memoryDocuments = signal<MemoryDocument[]>([]);
  protected readonly section = signal<'intents' | 'memory'>('intents');
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly search = signal('');
  protected readonly selectedArea = signal('Todas');
  protected readonly selectedIntent = signal<IntentTask | null>(null);
  protected readonly detailTab = signal<'summary' | 'backlog' | 'code' | 'audit' | 'evidence'>('summary');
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
  protected readonly chatLoading = signal(false);
  protected readonly chatError = signal('');
  protected formatDuration(durationMs: number | null): string {
    if (durationMs === null) return 'No disponible';
    const totalMinutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    if (totalMinutes === 0) return `${seconds}s`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min ${seconds}s`;
  }

  protected codeOutcome(intent: IntentTask): 'OK' | 'KO' {
    return intent.complexity.status === 'OK' ? 'OK' : 'KO';
  }

  protected evidenceGroups(intent: IntentTask): EvidenceGroup[] {
    const groups = new Map<string, VisualEvidence[]>();
    for (const evidence of intent.visualEvidence) {
      const current = groups.get(evidence.category) ?? [];
      current.push(evidence);
      groups.set(evidence.category, current);
    }
    return [...groups.entries()].map(([category, evidence]) => ({ category, evidence }));
  }

  protected phaseTiming(intent: IntentTask, phaseId: string): PhaseTiming | undefined {
    return intent.timing?.phases.find((phase) => phase.phase === phaseId);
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
    this.http.get<IntentsData>('/intents.json').subscribe({
      next: (data) => {
        this.intents.set(data.intents);
        this.memoryDocuments.set(data.memoryDocuments);
        this.generatedAt.set(
          new Date(data.generatedAt).toLocaleString('es-ES', {
            dateStyle: 'short',
            timeStyle: 'short',
          }),
        );
        const firstIntent = data.intents[0] ?? null;
        if (firstIntent) {
          this.selectIntent(firstIntent);
        }
        this.loading.set(false);
      },
      error: (error: unknown) => {
        console.error('No se pudieron cargar los intents', error);
        this.loadError.set('No se pudieron cargar los intents generados.');
        this.loading.set(false);
      },
    });

  }

  protected updateSearch(value: string): void {
    this.search.set(value);
  }

  protected selectArea(area: string): void {
    this.selectedArea.set(area);
  }

  protected selectSection(section: 'intents' | 'memory'): void {
    this.section.set(section);
    this.detailVisible.set(false);
    this.closeDocument();
  }

  protected openMemoryDocument(document: MemoryDocument): void {
    this.selectedDocument.set(document.name);
    this.documentLoading.set(false);
    this.documentError.set('');
    this.documentBlocks.set(this.parseMarkdown(document.content));
  }

  protected selectDetailTab(tab: 'summary' | 'backlog' | 'code' | 'audit' | 'evidence'): void {
    this.detailTab.set(tab);
  }

  protected selectIntent(intent: IntentTask): void {
    this.selectedIntent.set(intent);
    this.detailTab.set('summary');
    this.selectedDocument.set('');
    this.selectedEvidence.set(null);
    this.selectedComplexityFunction.set(null);
    this.documentBlocks.set([]);
    this.documentError.set('');
    this.activePhaseIndex.set(0);
    const transactions = this.readPhaseTransactions(intent);
    this.phaseTransactions.set(transactions);
    this.activePhaseIndex.set(this.phaseIndexForTransactions(intent, transactions));
    this.auditEvents.set([]);
    this.chatError.set('');
    this.chatLoading.set(intent.chatAvailable);
    if (intent.chatAvailable) {
      this.http
        .get(`/intents/${encodeURIComponent(intent.slug)}/audit.md`, { responseType: 'text' })
        .subscribe({
          next: (content) => {
            this.auditEvents.set(this.parseAudit(content));
            this.chatLoading.set(false);
          },
          error: (error: unknown) => {
            console.error('No se pudo cargar el audit del intent', error);
            this.chatError.set('No se pudo cargar la conversación de este intent.');
            this.chatLoading.set(false);
          },
        });
    }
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
      const eventHeading = line.match(/^####\s+(.+)$/);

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
        const type = heading.startsWith('Mensaje')
          ? 'Mensaje'
          : heading.startsWith('Transición')
            ? 'Transición'
            : heading.startsWith('Verificación') || heading.startsWith('Resultado')
              ? 'Verificación'
              : 'Respuesta';
        current = {
          type,
          label: heading,
          timestamp: currentDate ? `${currentDate} · hora no registrada` : 'Fecha no registrada',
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
    return events.sort((left, right) => right.timestamp.localeCompare(left.timestamp));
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
          this.documentBlocks.set(this.parseMarkdown(content));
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
