import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { select } from 'd3-selection';
import { bandPositions, DEFAULT_PADDING, linearScale, yDomainForSeries, type ChartSeries } from './chart-scales';

@Component({
  selector: 'fd-bar-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full" #host>
      @if (series().length) {
        <svg [attr.viewBox]="viewBox()" class="w-full" [attr.height]="height()" role="img" [attr.aria-label]="ariaLabel()">
          <g class="fd-axis"></g>
          <g class="fd-bars"></g>
        </svg>
      } @else {
        <p class="text-sm opacity-60 py-8 text-center">Нет данных за период</p>
      }
    </div>
  `,
})
export class BarChartComponent implements OnDestroy {
  readonly series = input.required<ChartSeries[]>();
  readonly height = input(240);
  readonly ariaLabel = input('Столбчатая диаграмма');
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
    const band = bandPositions(labels.length, innerW, 0.35);
    const groupWidth = band.bandwidth;
    const barWidth = data.length ? groupWidth / data.length : groupWidth;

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
        .attr('x', band.x(i) + groupWidth / 2)
        .attr('y', this.height() - 8)
        .attr('text-anchor', 'middle')
        .attr('font-size', 10)
        .attr('fill', 'currentColor')
        .attr('opacity', 0.6)
        .text(label);
    });

    const bars = svg.select<SVGGElement>('g.fd-bars');
    bars.attr('transform', `translate(${left},0)`);
    bars.selectAll('*').remove();
    const zeroY = y(Math.max(0, minY));
    data.forEach((s, si) => {
      s.points.forEach((p, i) => {
        const x = band.x(i) + si * barWidth;
        const yTop = y(p.value);
        bars
          .append('rect')
          .attr('x', x)
          .attr('y', Math.min(yTop, zeroY))
          .attr('width', Math.max(1, barWidth - 2))
          .attr('height', Math.max(1, Math.abs(zeroY - yTop)))
          .attr('fill', s.color)
          .attr('rx', 2);
      });
    });
  }
}
