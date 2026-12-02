import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { select } from 'd3-selection';
import { areaPath, bandPositions, DEFAULT_PADDING, linePath, linearScale, yDomainForSeries, type ChartSeries } from './chart-scales';

@Component({
  selector: 'fd-line-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full" #host>
      @if (series().length) {
        <svg [attr.viewBox]="viewBox()" class="w-full" [attr.height]="height()" role="img" [attr.aria-label]="ariaLabel()">
          <g class="fd-axis"></g>
          <g class="fd-series"></g>
        </svg>
      } @else {
        <p class="text-sm opacity-60 py-8 text-center">Нет данных за период</p>
      }
    </div>
  `,
})
export class LineChartComponent implements OnDestroy {
  readonly series = input.required<ChartSeries[]>();
  readonly height = input(240);
  readonly area = input(false);
  readonly showDots = input(true);
  readonly ariaLabel = input('График');
  readonly valueFormat = input<(value: number) => string>((v) => String(v));

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly isBrowser = inject(PLATFORM_ID);
  private resizeObserver: ResizeObserver | null = null;
  private readonly width = signal(640);

  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);

  constructor() {
    effect(() => {
      this.series();
      this.height();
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
    const data = this.series();
    const { top, right, bottom, left } = DEFAULT_PADDING;
    const innerW = Math.max(10, this.width() - left - right);
    const innerH = Math.max(10, this.height() - top - bottom);

    const [minY, maxY] = yDomainForSeries(data);
    const y = linearScale([minY, maxY], [top + innerH, top]);
    const labels = data[0]?.points.map((p) => p.label) ?? [];
    const band = bandPositions(labels.length, innerW, 0);

    const axis = svg.select<SVGGElement>('g.fd-axis');
    axis.attr('transform', `translate(${left},0)`);
    axis.selectAll('*').remove();
    for (const tick of y.ticks(4)) {
      const g = axis.append('g').attr('transform', `translate(0,${y(tick)})`);
      g.append('line').attr('x1', 0).attr('x2', innerW).attr('stroke', 'currentColor').attr('opacity', 0.12);
      g.append('text')
        .attr('x', -8)
        .attr('dy', '0.32em')
        .attr('text-anchor', 'end')
        .attr('font-size', 10)
        .attr('fill', 'currentColor')
        .attr('opacity', 0.6)
        .text(this.valueFormat()(tick));
    }
    const labelEvery = Math.max(1, Math.ceil(labels.length / 8));
    labels.forEach((label, i) => {
      if (i % labelEvery !== 0) {
        return;
      }
      axis
        .append('text')
        .attr('x', band.x(i))
        .attr('y', this.height() - 8)
        .attr('text-anchor', 'middle')
        .attr('font-size', 10)
        .attr('fill', 'currentColor')
        .attr('opacity', 0.6)
        .text(label);
    });

    const seriesG = svg.select<SVGGElement>('g.fd-series');
    seriesG.attr('transform', `translate(${left},0)`);
    seriesG.selectAll('*').remove();

    for (const s of data) {
      const pts: Array<[number, number]> = s.points.map((p, i) => [band.x(i), y(p.value)]);
      if (this.area()) {
        seriesG.append('path').attr('d', areaPath(pts, y(Math.max(0, minY)))).attr('fill', s.color).attr('opacity', 0.15);
      }
      seriesG.append('path').attr('d', linePath(pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2);
      if (this.showDots()) {
        for (const [x, py] of pts) {
          seriesG.append('circle').attr('cx', x).attr('cy', py).attr('r', 2.5).attr('fill', s.color);
        }
      }
    }
  }
}
