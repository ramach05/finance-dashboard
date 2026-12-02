import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { select } from 'd3-selection';
import { pieArcPaths, type PieSlice } from './chart-scales';

@Component({
  selector: 'fd-pie-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full flex justify-center" #host>
      @if (total() > 0) {
        <svg [attr.viewBox]="viewBox()" [attr.height]="height()" role="img" [attr.aria-label]="ariaLabel()">
          <g class="fd-slices"></g>
          <text class="fd-center" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="currentColor" opacity="0.7"></text>
        </svg>
      } @else {
        <p class="text-sm opacity-60 py-8">Нет данных за период</p>
      }
    </div>
  `,
})
export class PieChartComponent implements OnDestroy {
  readonly slices = input.required<PieSlice[]>();
  readonly height = input(220);
  readonly ariaLabel = input('Круговая диаграмма');
  readonly centerLabel = input('');
  readonly valueFormat = input<(value: number) => string>((v) => String(v));

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly isBrowser = inject(PLATFORM_ID);
  private resizeObserver: ResizeObserver | null = null;
  private readonly width = signal(320);

  protected readonly total = computed(() => this.slices().reduce((sum, s) => sum + Math.max(0, s.value), 0));
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);

  constructor() {
    effect(() => {
      this.slices();
      this.height();
      this.centerLabel();
      if (isPlatformBrowser(this.isBrowser)) {
        queueMicrotask(() => this.render());
      }
    });
    if (isPlatformBrowser(this.isBrowser) && typeof ResizeObserver !== 'undefined') {
      queueMicrotask(() => {
        const el = this.host()?.nativeElement;
        if (!el) {
          return;
        }
        this.resizeObserver = new ResizeObserver((entries) => {
          const next = Math.round(entries[0]?.contentRect.width ?? this.width());
          if (next > 0 && next !== this.width()) {
            this.width.set(next);
            this.render();
          }
        });
        this.resizeObserver.observe(el);
      });
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  private render(): void {
    const el = this.host()?.nativeElement;
    if (!el) {
      return;
    }
    const svg = select(el).select('svg');
    if (svg.empty()) {
      return;
    }
    const size = this.height();
    const radius = Math.min(this.width(), size) / 2 - 8;
    const arcs = pieArcPaths(this.slices(), radius * 0.62, radius);

    const g = svg
      .select<SVGGElement>('g.fd-slices')
      .attr('transform', `translate(${this.width() / 2},${size / 2})`);
    g.selectAll('*').remove();
    for (const arc of arcs) {
      const path = g.append('path').attr('d', arc.d).attr('fill', arc.slice.color);
      path.append('title').text(`${arc.slice.label}: ${this.valueFormat()(arc.slice.value)}`);
    }
    svg
      .select('text.fd-center')
      .attr('x', this.width() / 2)
      .attr('y', size / 2)
      .text(this.centerLabel());
  }
}
