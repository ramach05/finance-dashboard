import { isPlatformBrowser } from '@angular/common';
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
import { select } from 'd3-selection';
import { clampIndex, textWidth } from './chart-render';
import { linearScale, niceTicks } from './chart-scales';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface CandleTooltip {
  x: number;
  y: number;
  title: string;
  rows: Array<{ name: string; value: string }>;
}

const UP_COLOR = '#10b981';
const DOWN_COLOR = '#f43f5e';

@Component({
  selector: 'fd-candlestick-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full" #host>
      @if (candles().length) {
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
          <g class="fd-candles"></g>
        </svg>

        @if (tooltip(); as tip) {
          <div
            class="pointer-events-none absolute z-10 min-w-40 rounded-lg border border-surface-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-surface-700 dark:bg-slate-900/95"
            [style.left.px]="tip.x"
            [style.top.px]="tip.y"
          >
            <p class="mb-1 font-medium">{{ tip.title }}</p>
            @for (row of tip.rows; track row.name) {
              <p class="flex items-center justify-between gap-3">
                <span class="text-slate-500 dark:text-slate-400">{{ row.name }}</span>
                <span class="tabular-nums">{{ row.value }}</span>
              </p>
            }
          </div>
        }

        <div class="sr-only">
          <table>
            <caption>{{ ariaLabel() }}</caption>
          <thead>
            <tr>
              <th scope="col">Свеча</th>
              <th scope="col">Открытие</th>
              <th scope="col">Максимум</th>
              <th scope="col">Минимум</th>
              <th scope="col">Закрытие</th>
            </tr>
          </thead>
          <tbody>
            @for (candle of candles(); track candle.time) {
              <tr>
                <th scope="row">{{ labelFormat()(candle.time) }}</th>
                <td>{{ valueFormat()(candle.open) }}</td>
                <td>{{ valueFormat()(candle.high) }}</td>
                <td>{{ valueFormat()(candle.low) }}</td>
                <td>{{ valueFormat()(candle.close) }}</td>
              </tr>
            }
            </tbody>
          </table>
        </div>
      } @else {
        <div
          class="flex flex-col items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400"
        >
          <i class="pi pi-chart-bar text-xl" aria-hidden="true"></i>
          Нет свечей за период
        </div>
      }
    </div>
  `,
})
export class CandlestickChartComponent implements OnDestroy {
  readonly candles = input.required<Candle[]>();
  readonly height = input(320);
  readonly ariaLabel = input('Свечной график');
  readonly valueFormat = input<(value: number) => string>((value) => String(value));
  readonly labelFormat = input<(time: number) => string>((time) => new Date(time).toLocaleDateString('ru-RU'));

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly isBrowser = inject(PLATFORM_ID);
  private readonly width = signal(720);
  private resizeObserver: ResizeObserver | null = null;

  private readonly geometry = signal<{ left: number; step: number; innerW: number } | null>(null);

  protected readonly tooltip = signal<CandleTooltip | null>(null);
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);

  constructor() {
    effect(() => {
      this.candles();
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
    const geometry = this.geometry();
    const element = this.host()?.nativeElement;
    const data = this.candles();
    if (!geometry || !element || !data.length) {
      return;
    }
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x < geometry.left || x > geometry.left + geometry.innerW) {
      this.tooltip.set(null);
      return;
    }
    const index = clampIndex(Math.floor((x - geometry.left) / geometry.step), data.length);
    const candle = data[index];
    if (!candle) {
      return;
    }
    const left = Math.min(Math.max(12, x + 14), Math.max(12, this.width() - 190));
    const top = Math.min(
      Math.max(8, event.clientY - rect.top - 36),
      Math.max(8, this.height() - 120),
    );
    this.tooltip.set({
      x: left,
      y: top,
      title: this.labelFormat()(candle.time),
      rows: [
        { name: 'Открытие', value: this.valueFormat()(candle.open) },
        { name: 'Максимум', value: this.valueFormat()(candle.high) },
        { name: 'Минимум', value: this.valueFormat()(candle.low) },
        { name: 'Закрытие', value: this.valueFormat()(candle.close) },
      ],
    });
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
    const data = this.candles();
    if (!data.length) {
      return;
    }

    const width = this.width();
    const height = this.height();
    const top = 12;
    const bottom = 28;
    const right = 12;
    const ticks = niceTicks(
      Math.min(...data.map((candle) => candle.low)),
      Math.max(...data.map((candle) => candle.high)),
      4,
    );
    const widestTick = ticks.reduce(
      (widest, tick) => Math.max(widest, textWidth(this.valueFormat()(tick))),
      0,
    );
    const left = Math.min(Math.round(width * 0.36), Math.max(44, Math.ceil(widestTick) + 14));
    const innerW = Math.max(10, width - left - right);
    const innerH = Math.max(10, height - top - bottom);

    const minY = Math.min(...data.map((candle) => candle.low));
    const maxY = Math.max(...data.map((candle) => candle.high));
    const padding = (maxY - minY) * 0.06 || Math.abs(maxY) * 0.02 || 1;
    const y = linearScale([minY - padding, maxY + padding], [top + innerH, top]);

    const step = innerW / data.length;
    this.geometry.set({ left, step, innerW });

    const axis = svg.select<SVGGElement>('g.fd-axis');
    axis.attr('transform', `translate(${left},0)`);
    axis.selectAll('*').remove();

    for (const tick of ticks) {
      const tickY = y(tick);
      axis
        .append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', tickY)
        .attr('y2', tickY)
        .attr('stroke', 'currentColor')
        .attr('opacity', 0.1);
      axis
        .append('text')
        .attr('x', -8)
        .attr('y', tickY)
        .attr('dy', '0.32em')
        .attr('text-anchor', 'end')
        .attr('font-size', 10)
        .attr('fill', 'currentColor')
        .attr('opacity', 0.55)
        .text(this.valueFormat()(tick));
    }

    const labelCount = Math.max(2, Math.min(data.length, Math.floor(innerW / 110)));
    const tickIndices = new Set<number>();
    for (let tick = 0; tick < labelCount; tick += 1) {
      tickIndices.add(Math.round((tick * (data.length - 1)) / (labelCount - 1)));
    }
    data.forEach((candle, index) => {
      if (!tickIndices.has(index)) {
        return;
      }
      const center = index * step + step / 2;
      axis
        .append('text')
        .attr('x', Math.min(innerW, Math.max(0, center)))
        .attr('y', height - 10)
        .attr('text-anchor', index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle')
        .attr('font-size', 10)
        .attr('fill', 'currentColor')
        .attr('opacity', 0.55)
        .text(this.labelFormat()(candle.time));
    });

    const group = svg.select<SVGGElement>('g.fd-candles');
    group.attr('transform', `translate(${left},0)`);
    group.selectAll('*').remove();
    const bodyWidth = Math.max(2, Math.min(14, step * 0.62));

    data.forEach((candle, index) => {
      const center = index * step + step / 2;
      const color = candle.close >= candle.open ? UP_COLOR : DOWN_COLOR;
      group
        .append('line')
        .attr('x1', center)
        .attr('x2', center)
        .attr('y1', y(candle.high))
        .attr('y2', y(candle.low))
        .attr('stroke', color)
        .attr('stroke-width', 1);
      const bodyTop = Math.min(y(candle.open), y(candle.close));
      const bodyHeight = Math.max(1, Math.abs(y(candle.open) - y(candle.close)));
      group
        .append('rect')
        .attr('x', center - bodyWidth / 2)
        .attr('y', bodyTop)
        .attr('width', bodyWidth)
        .attr('height', bodyHeight)
        .attr('rx', 1)
        .attr('fill', color);
    });
  }
}
