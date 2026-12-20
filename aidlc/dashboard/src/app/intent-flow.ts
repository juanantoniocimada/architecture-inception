import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild, computed, signal } from '@angular/core';

interface ExecutionStep {
  index: number;
  timestamp?: string;
  subject: string;
  subjectId: string;
  action: string;
  target: string;
  targetId: string;
  related: string[];
  method?: string;
  status?: string;
  result?: string;
  code?: string;
  durationMs?: number;
}

interface ExecutionRun {
  runId: string | null;
  command?: string;
  status: string;
  active: boolean;
  updatedAt: string | null;
  steps: ExecutionStep[];
}

export interface IntentFlow {
  execution: ExecutionRun & { runs?: ExecutionRun[] };
}

@Component({
  selector: 'app-intent-flow',
  template: `
    <section class="execution" aria-label="Registro técnico del motor">
      <header>
        <strong>Registro técnico</strong>
        <span class="connection" [class.connected]="connected()">{{ connected() ? 'EN DIRECTO' : 'Reconectando · datos registrados' }}</span>
        <span>{{ rows().length }} observaciones · {{ runs().length }} ejecuciones</span>
        <button type="button" class="toggle-all" (click)="toggleAll()">{{ showAll() ? 'Ocultar todo' : 'Ver todo' }}</button>
      </header>

      @if (currentRow(); as row) {
        <div class="current-panel" [class.live]="hasActiveRun()" aria-label="Paso actual">
          <div class="current-head">
            <span class="indicator" [class.running]="isRunning(row.run, row.step)" aria-hidden="true"></span>
            <span class="live-badge">{{ hasActiveRun() ? 'EN DIRECTO · ocurriendo ahora' : 'Última observación' }}</span>
            <span>{{ row.run.command ?? 'Estado documentado' }} · #{{ row.step.index }}</span>
            <time [attr.datetime]="row.step.timestamp">{{ time(row.step.timestamp) }}</time>
          </div>
          <p class="sentence">
            <a class="node engine" [href]="mapLink(row.step, row.step.subjectId)" target="aidlc-global-map">{{ row.step.subject }}@if (row.step.method) { · {{ row.step.method }} }</a>
            <a class="relation" [href]="mapLink(row.step)" target="aidlc-global-map">{{ row.step.action }} →</a>
            <a class="node target" [href]="mapLink(row.step, row.step.targetId)" target="aidlc-global-map">{{ row.step.target }}</a>
            @if (row.step.result) { <span class="result">{{ row.step.result }}</span> }
            @if (row.step.code) { <code>{{ row.step.code }}</code> }
            @if (row.step.durationMs !== undefined) { <small>{{ row.step.durationMs }} ms</small> }
          </p>
        </div>
      } @else {
        <div class="current-panel" aria-label="Sin ejecuciones">
          <span class="live-badge muted">Sin ejecuciones</span>
          <span class="empty">No hay observaciones registradas todavía.</span>
        </div>
      }

      @if (showAll()) {
        <div class="timeline" #timeline (scroll)="onScroll()" tabindex="0" aria-label="Historial de operaciones">
          @if (rows().length > visibleLimit()) {
            <button type="button" class="earlier" (click)="showEarlier()">Mostrar 200 observaciones anteriores</button>
          }
          @for (row of visibleRows(); track row.key) {
            <article class="step" [class.current]="isRunning(row.run, row.step)" [class.error]="row.step.status === 'error'" [class.warning]="row.step.status === 'warning'">
              <div class="stamp">
                <span class="indicator" [class.running]="isRunning(row.run, row.step)" aria-hidden="true"></span>
                <time [attr.datetime]="row.step.timestamp">{{ time(row.step.timestamp) }}</time>
                <span>{{ row.run.command ?? 'Estado documentado' }} · #{{ row.step.index }}</span>
                <span class="badge" [attr.data-status]="row.step.status">{{ statusLabel(row.step.status) }}</span>
                @if (isRunning(row.run, row.step)) { <span class="live-badge">En curso</span> }
              </div>
              <p class="sentence">
                <a class="node engine" [href]="mapLink(row.step, row.step.subjectId)" target="aidlc-global-map">{{ row.step.subject }}@if (row.step.method) { · {{ row.step.method }} }</a>
                <a class="relation" [href]="mapLink(row.step)" target="aidlc-global-map">{{ row.step.action }} →</a>
                <a class="node target" [href]="mapLink(row.step, row.step.targetId)" target="aidlc-global-map">{{ row.step.target }}</a>
                @if (row.step.result) { <span class="result">{{ row.step.result }}</span> }
                @if (row.step.code) { <code>{{ row.step.code }}</code> }
                @if (row.step.durationMs !== undefined) { <small>{{ row.step.durationMs }} ms</small> }
              </p>
            </article>
          }
        </div>
        <footer>
          <span role="status" aria-live="polite">{{ connected() ? 'Recibiendo operaciones del motor' : 'El historial permanece disponible durante la reconexión' }}</span>
          @if (hasActiveRun() || !following()) {
            <button type="button" (click)="resume()">{{ hasActiveRun() ? 'Ir al paso en curso ↓' : 'Ir al último paso ↓' }}</button>
          }
        </footer>
      }
    </section>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .execution { border: 1px solid #dbe4f0; border-radius: 12px; background: #f8fafc; overflow: hidden; }
    header, footer { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; padding: 12px 16px; font-size: .75rem; color: #64748b; }
    header { border-bottom: 1px solid #dbe4f0; }
    header strong { color: #0f172a; font-size: .9rem; }
    .connection { border-radius: 12px; padding: 2px 8px; background: #e2e8f0; }
    .connection.connected { background: #dcfce7; color: #15803d; }
    .toggle-all { margin-left: auto; }
    .current-panel { padding: 14px 16px; border-bottom: 1px solid #dbe4f0; background: #f8fafc; }
    .current-panel.live { border-bottom-color: #93c5fd; background: #eff6ff; box-shadow: inset 4px 0 0 #2563eb; }
    .current-head { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; font-size: .72rem; color: #475569; }
    .current-panel .sentence { margin: 8px 0 0; font-size: .84rem; }
    .empty { color: #64748b; font-size: .8rem; margin-left: 8px; }
    .live-badge.muted { color: #64748b; background: #e2e8f0; }
    .timeline { max-height: 490px; overflow-y: auto; overflow-anchor: none; padding: 0 16px; }
    .step { padding: 12px 0 12px 12px; border-left: 2px solid #cbd5e1; border-bottom: 1px solid #e2e8f0; }
    .step.current { border-left-color: #2563eb; background: #eff6ff; box-shadow: inset 3px 0 0 #2563eb; }
    .step.error { border-left-color: #dc2626; background: #fff1f2; }
    .step.warning { border-left-color: #d97706; background: #fffbeb; }
    .stamp { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; font-size: .68rem; color: #64748b; }
    .sentence { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 8px 0 0; font-size: .82rem; line-height: 1.6; }
    a { text-decoration: none; }
    a:hover { text-decoration: underline; }
    a:focus-visible, button:focus-visible, .timeline:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
    .node { border-radius: 6px; padding: 2px 7px; border: 1px solid; overflow-wrap: anywhere; font-family: monospace; }
    .engine { color: #1d4ed8; background: #dbeafe; border-color: #93c5fd; }
    .target { color: #475569; background: #e2e8f0; border-color: #94a3b8; }
    .relation, .result { color: #334155; }
    .badge { border-radius: 4px; background: #e2e8f0; padding: 1px 5px; }
    .badge[data-status=success] { color: #15803d; background: #dcfce7; }
    .badge[data-status=error] { color: #b91c1c; background: #fee2e2; }
    .badge[data-status=warning], .badge[data-status=waiting] { color: #92400e; background: #fef3c7; }
    .live-badge { border-radius: 4px; padding: 1px 6px; color: #1d4ed8; background: #dbeafe; font-weight: 600; }
    .indicator { width: 8px; height: 8px; border-radius: 50%; background: #94a3b8; flex: none; }
    .indicator.running { background: transparent; border: 2px solid #bfdbfe; border-top-color: #2563eb; animation: spin .8s linear infinite; }
    button { border: 1px solid #cbd5e1; border-radius: 5px; background: white; color: #334155; cursor: pointer; padding: 4px 8px; }
    .earlier { margin: 10px 0; }
    footer { border-top: 1px solid #dbe4f0; justify-content: space-between; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .indicator.running { animation: none; } }
  `,
})
export class IntentFlowComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) flow!: IntentFlow;
  @Input({ required: true }) intentSlug!: string;
  @ViewChild('timeline') private timeline?: ElementRef<HTMLDivElement>;
  protected readonly runs = signal<ExecutionRun[]>([]);
  protected readonly connected = signal(false);
  protected readonly following = signal(true);
  protected readonly visibleLimit = signal(200);
  protected readonly showAll = signal(false);
  private readonly now = signal(Date.now());
  private slug = '';
  private source?: EventSource;
  private scrollFrame = 0;
  private readonly timer = setInterval(() => this.now.set(Date.now()), 1000);
  protected readonly rows = computed(() => this.runs().flatMap((run) =>
    run.steps.map((step) => ({ run, step, key: (run.runId ?? 'state') + ':' + step.index })))
    .sort((a, b) => (a.step.timestamp ?? '').localeCompare(b.step.timestamp ?? '') || a.key.localeCompare(b.key)));
  protected readonly visibleRows = computed(() => this.rows().slice(-this.visibleLimit()));
  protected readonly activeRow = computed(() => {
    const now = this.now();
    const rows = this.rows();
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      if (row.run.active && row.step.index === row.run.steps.at(-1)?.index
        && now - Date.parse(row.run.updatedAt ?? '') < 10000) return row;
    }
    return null;
  });
  protected readonly hasActiveRun = computed(() => this.activeRow() !== null);
  protected readonly currentRow = computed(() => this.activeRow() ?? this.rows().at(-1) ?? null);

  ngOnChanges(): void {
    if (this.slug !== this.intentSlug) {
      this.source?.close();
      this.slug = this.intentSlug;
      this.runs.set([]);
      this.connected.set(false);
      this.following.set(true);
      this.visibleLimit.set(200);
      this.source = new EventSource('/api/engine-execution?intent=' + encodeURIComponent(this.intentSlug));
      this.source.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (Array.isArray(message.runs)) {
            this.connected.set(true);
            this.merge(message.runs);
          }
        } catch { this.connected.set(false); }
      };
      this.source.onopen = () => this.connected.set(true);
      this.source.onerror = () => this.connected.set(false);
    }
    this.merge(this.flow.execution.runs ?? [this.flow.execution]);
  }
  private merge(incoming: ExecutionRun[]): void {
    const byId = new Map(this.runs().map((run) => [run.runId, run]));
    for (const run of incoming) {
      const old = byId.get(run.runId);
      if (!old || (run.updatedAt ?? '') >= (old.updatedAt ?? '')) byId.set(run.runId, run);
    }
    if ([...byId.keys()].some((key) => key !== null)) byId.delete(null);
    this.runs.set([...byId.values()].sort((a, b) => (a.runId ?? '').localeCompare(b.runId ?? '')));
    if (this.following()) this.scrollToEnd();
  }
  private scrollToEnd(): void {
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = requestAnimationFrame(() => {
      const el = this.timeline?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
  protected onScroll(): void {
    const el = this.timeline?.nativeElement;
    if (el) this.following.set(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
  }
  protected toggleAll(): void {
    const next = !this.showAll();
    this.showAll.set(next);
    if (next) { this.following.set(true); this.scrollToEnd(); }
  }
  protected resume(): void { this.following.set(true); this.scrollToEnd(); }
  protected showEarlier(): void { this.following.set(false); this.visibleLimit.update((n) => n + 200); }
  ngOnDestroy(): void { this.source?.close(); clearInterval(this.timer); cancelAnimationFrame(this.scrollFrame); }
  protected time(timestamp?: string): string {
    return timestamp ? new Date(timestamp).toLocaleTimeString('es-ES', { fractionalSecondDigits: 3 }) : 'Sin ejecución registrada';
  }
  protected statusLabel(status = 'info'): string {
    return ({ start: 'Inicio', success: 'Resultado OK', error: 'Error', warning: 'Aviso', waiting: 'Espera', info: 'Observación' } as Record<string, string>)[status] ?? status;
  }
  protected isRunning(run: ExecutionRun, step: ExecutionStep): boolean {
    return run.active && step.index === run.steps.at(-1)?.index
      && this.now() - Date.parse(run.updatedAt ?? '') < 10000;
  }
  protected mapLink(step: ExecutionStep, focus = step.targetId): string {
    const hash = new URLSearchParams({ focus });
    for (const id of new Set([step.subjectId, step.targetId, ...step.related])) hash.append('node', id);
    return '/mapa-interactivo.html#' + hash.toString();
  }
}
