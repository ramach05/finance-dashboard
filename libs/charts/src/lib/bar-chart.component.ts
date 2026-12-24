import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { select } from 'd3-selection';
import { yDomainForSeries, type ChartSeries } from './chart-scales';
import { clampIndex, drawAxes, type AxisLayout } from './chart-render';

interface TooltipRow {
  name: string;
  color: string;
  value: string;
}

interface ChartTooltip {
  x: number;
  y: number;
  label: string;
  rows: TooltipRow[];
}

@Component({
  selector: 'fd-bar-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full" #host>
      @if (series().length) {
        @if (series().length > 1) {
          <div class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            @for (item of series(); track item.id) {
              <span class="inline-flex items-center gap-1.5">
                <span class="size-2 rounded-full" [style.background]="item.color" aria-hidden="true"></span>
                {{ item.name }}
              </span>
            }
          </div>
        }

        <svg
          [attr.viewBox]="viewBox()"
          class="w-full"
          [attr.height]="height()"
          role="img"
          [attr.aria-label]="ariaLabel()"
          (pointermove)="onPointerMove($event)"
          (pointerleave)="tooltip.set(null)"
        >
          <g class="fd-axis"></g>
          <g class="fd-bars"></g>
        </svg>

        @if (tooltip(); as tip) {
          <div
            class="pointer-events-none absolute z-10 min-w-40 rounded-lg border border-surface-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-surface-700 dark:bg-slate-900/95"
            [style.left.px]="tip.x"
            [style.top.px]="tip.y"
          >
            <p class="mb-1 font-medium">{{ tip.label }}</p>
            @for (row of tip.rows; track row.name) {
              <p class="flex items-center justify-between gap-3">
                <span class="flex items-center gap-1.5">
                  <span class="size-2 rounded-full" [style.background]="row.color" aria-hidden="true"></span>
                  {{ row.name }}
                </span>
                <span class="tabular-nums">{{ row.value }}</span>
              </p>
            }
          </div>
        }

        <table class="sr-only">
          <caption>{{ ariaLabel() }}</caption>
          <thead>
            <tr>
              <th scope="col">Период</th>
              @for (item of series(); track item.id) {
                <th scope="col">{{ item.name }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (label of labels(); track label; let row = $index) {
              <tr>
                <th scope="row">{{ label }}</th>
                @for (item of series(); track item.id) {
                  <td>{{ valueFormat()(item.points[row]?.value ?? 0) }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <div class="flex flex-col items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <i class="pi pi-chart-bar text-xl" aria-hidden="true"></i>
          Нет данных за период
        </div>
      }
    </div>
  `,
})
export class BarChartComponent implements OnDestroy {
  readonly series = input.required<ChartSeries[]>();
  readonly height = input(240);
  readonly ariaLabel = input('Столбчатая диаграмма');
  readonly valueFormat = input<(value: number) => string>((value) => String(value));

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly isBrowser = inject(PLATFORM_ID);
  private resizeObserver: ResizeObserver | null = null;
  private readonly width = signal(640);
  private layout: AxisLayout | null = null;

  protected readonly tooltip = signal<ChartTooltip | null>(null);
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);
  protected readonly labels = computed(() => this.series()[0]?.points.map((point) => point.label) ?? []);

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
        const element = this.host()?.nativeElement;
        if (!element) {
          return;
        }
        this.resizeObserver = new ResizeObserver((entries) => {
          const next = Math.round(entries[0]?.contentRect.width ?? this.width());
          if (next > 0 && next !== this.width()) {
            this.width.set(next);
            this.render();
          }
        });
        this.resizeObserver.observe(element);
      });
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  protected onPointerMove(event: PointerEvent): void {
    const layout = this.layout;
    const element = this.host()?.nativeElement;
    const data = this.series();
    if (!layout || !element || !data.length) {
      return;
    }
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x < layout.left || x > layout.left + layout.innerW) {
      this.tooltip.set(null);
      return;
    }
    const bandStep = layout.innerW / Math.max(1, this.labels().length);
    const index = clampIndex(Math.floor((x - layout.left) / bandStep), this.labels().length);
    const label = this.labels()[index] ?? '';
    const rows = data.map((item) => ({
      name: item.name,
      color: item.color,
      value: this.valueFormat()(item.points[index]?.value ?? 0),
    }));
    const left = Math.min(Math.max(12, x + 14), Math.max(12, this.width() - 190));
    const top = Math.min(
      Math.max(8, event.clientY - rect.top - 36),
      Math.max(8, this.height() - 70),
    );
    this.tooltip.set({ x: left, y: top, label, rows });
  }

  private render(): void {
    const element = this.host()?.nativeElement;
    if (!element) {
      return;
    }
    const svg = select(element).select<SVGSVGElement>('svg');
    if (svg.empty()) {
      return;
    }
    const data = this.series();
    if (!data.length) {
      return;
    }
    const labels = data[0]?.points.map((point) => point.label) ?? [];
    const [minY, maxY] = yDomainForSeries(data);
    const layout = drawAxes(svg, {
      width: this.width(),
      height: this.height(),
      labels,
      minY,
      maxY,
      formatValue: this.valueFormat(),
      mode: 'band',
      bandPadding: 0.35,
    });
    this.layout = layout;

    const bars = svg.select<SVGGElement>('g.fd-bars');
    bars.attr('transform', `translate(${layout.left},0)`);
    bars.selectAll('*').remove();

    const zeroY = layout.y(0);
    const barWidth = data.length ? layout.band.bandwidth / data.length : layout.band.bandwidth;

    data.forEach((series, seriesIndex) => {
      series.points.forEach((point, index) => {
        const x = layout.band.x(index) + seriesIndex * barWidth;
        const yTop = layout.y(point.value);
        const rect = bars
          .append('rect')
          .attr('x', x)
          .attr('y', Math.min(yTop, zeroY))
          .attr('width', Math.max(1, barWidth - 2))
          .attr('height', Math.max(1, Math.abs(zeroY - yTop)))
          .attr('fill', series.color)
          .attr('rx', 3);
        rect.append('title').text(`${labels[index] ?? ''}: ${this.valueFormat()(point.value)}`);
      });
    });
  }
}
