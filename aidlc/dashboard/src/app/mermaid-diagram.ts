import { AfterViewInit, Component, Input, OnChanges, OnDestroy, signal } from '@angular/core';

let diagramId = 0;

@Component({
  selector: 'app-mermaid-diagram',
  template: `
    @if (error()) {
      <p class="error" role="alert">No se pudo mostrar el diagrama. Consulta su código:</p>
      <pre>{{ source }}</pre>
    } @else if (imageUrl()) {
      <img [src]="imageUrl()" alt="Diagrama del documento" />
    } @else {
      <p>Cargando diagrama…</p>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow-x: auto;
      margin: 20px 0;
    }

    img {
      display: block;
      width: 100%;
      height: auto;
    }

    .error {
      color: #b91c1c;
    }

    pre {
      white-space: pre-wrap;
    }
  `,
})
export class MermaidDiagram implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) source = '';

  protected readonly imageUrl = signal('');
  protected readonly error = signal(false);
  private initialized = false;
  private renderVersion = 0;

  ngAfterViewInit(): void {
    this.initialized = true;
    void this.render();
  }

  ngOnChanges(): void {
    if (this.initialized) void this.render();
  }

  ngOnDestroy(): void {
    this.renderVersion++;
    this.revokeImage();
  }

  private async render(): Promise<void> {
    const version = ++this.renderVersion;
    this.revokeImage();
    this.error.set(false);

    try {
      const { default: mermaid } = await import('mermaid');
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        htmlLabels: false,
      });
      const { svg } = await mermaid.render(`memory-diagram-${++diagramId}`, this.source);
      if (version !== this.renderVersion) return;
      this.imageUrl.set(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
    } catch (error: unknown) {
      if (version !== this.renderVersion) return;
      console.error('No se pudo representar el diagrama Mermaid', error);
      this.error.set(true);
    }
  }

  private revokeImage(): void {
    const url = this.imageUrl();
    if (url) URL.revokeObjectURL(url);
    this.imageUrl.set('');
  }
}
