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
import { pieArcPaths, type PieSlice } from './chart-scales';

@Component({
  selector: 'fd-pie-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full" #host>
      @if (total() > 0) {
        <svg
          [attr.viewBox]="viewBox()"
          class="mx-auto w-full"
          [attr.height]="height()"
          role="img"
          [attr.aria-label]="ariaLabel()"
        >
          <g class="fd-slices"></g>
          <text
            class="fd-center"
            text-anchor="middle"
            dominant-baseline="middle"
            font-size="12"
            fill="currentColor"
            opacity="0.7"
          ></text>
        </svg>

        <table class="sr-only">
          <caption>{{ ariaLabel() }}</caption>
          <thead>
            <tr>
              <th scope="col">Категория</th>
              <th scope="col">Сумма</th>
            </tr>
          </thead>
          <tbody>
            @for (slice of slices(); track slice.id) {
              <tr>
                <th scope="row">{{ slice.label }}</th>
                <td>{{ valueFormat()(slice.value) }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <div class="flex flex-col items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <i class="pi pi-chart-pie text-xl" aria-hidden="true"></i>
          Нет данных за период
        </div>
      }
    </div>
  `,
})
export class PieChartComponent implements OnDestroy {
  readonly slices = input.required<PieSlice[]>();
  readonly height = input(220);
  readonly ariaLabel = input('Круговая диаграмма');
  readonly centerLabel = input('');
  readonly valueFormat = input<(value: number) => string>((value) => String(value));

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly isBrowser = inject(PLATFORM_ID);
  private resizeObserver: ResizeObserver | null = null;
  private readonly width = signal(320);

  protected readonly total = computed(() =>
    this.slices().reduce((sum, slice) => sum + Math.max(0, slice.value), 0),
  );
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

  private render(): void {
    const element = this.host()?.nativeElement;
    if (!element) {
      return;
    }
    const svg = select(element).select<SVGSVGElement>('svg');
    if (svg.empty()) {
      return;
    }
    const height = this.height();
    const radius = Math.min(this.width(), height) / 2 - 8;
    const arcs = pieArcPaths(this.slices(), radius * 0.62, radius);

    const group = svg
      .select<SVGGElement>('g.fd-slices')
      .attr('transform', `translate(${this.width() / 2},${height / 2})`);
    group.selectAll('*').remove();
    for (const arc of arcs) {
      group
        .append('path')
        .attr('d', arc.d)
        .attr('fill', arc.slice.color)
        .append('title')
        .text(`${arc.slice.label}: ${this.valueFormat()(arc.slice.value)}`);
    }
    svg
      .select('text.fd-center')
      .attr('x', this.width() / 2)
      .attr('y', height / 2)
      .text(this.centerLabel());
  }
}
