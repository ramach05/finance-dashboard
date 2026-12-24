import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BarChartComponent } from './bar-chart.component';
import { LineChartComponent } from './line-chart.component';
import { SparklineComponent } from './sparkline.component';
import { CandlestickChartComponent } from './candlestick-chart.component';
import { HeatmapComponent } from './heatmap-chart.component';
import type { ChartSeries } from './chart-scales';

const series: ChartSeries[] = [
  {
    id: 'income',
    name: 'Доход',
    color: '#22c55e',
    points: [
      { label: 'янв', value: 100 },
      { label: 'фев', value: 140 },
      { label: 'мар', value: 90 },
    ],
  },
  {
    id: 'expense',
    name: 'Расход',
    color: '#ef4444',
    points: [
      { label: 'янв', value: 80 },
      { label: 'фев', value: 60 },
      { label: 'мар', value: 70 },
    ],
  },
];

describe('LineChartComponent', () => {
  it('renders one path per series and dots per point', async () => {
    const fixture = await TestBed.createComponent(LineChartComponent);
    fixture.componentRef.setInput('series', series);
    fixture.componentRef.setInput('area', true);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const paths = el.querySelectorAll('g.fd-series path');
    expect(paths.length).toBe(4);
    expect(el.querySelectorAll('g.fd-series circle').length).toBe(6);
    expect((el.querySelector('g.fd-series path')?.getAttribute('d') ?? '').startsWith('M')).toBe(true);
  });

  it('shows an empty state without data', async () => {
    const fixture = await TestBed.createComponent(LineChartComponent);
    fixture.componentRef.setInput('series', []);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Нет данных');
  });
});

describe('BarChartComponent', () => {
  it('renders one rect per point across series', async () => {
    const fixture = await TestBed.createComponent(BarChartComponent);
    fixture.componentRef.setInput('series', series);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    await fixture.whenStable();

    const rects = (fixture.nativeElement as HTMLElement).querySelectorAll('g.fd-bars rect');
    expect(rects.length).toBe(6);
  });
});

describe('SparklineComponent', () => {
  it('draws a polyline through all values', async () => {
    const fixture = await TestBed.createComponent(SparklineComponent);
    fixture.componentRef.setInput('values', [1, 3, 2, 5]);
    fixture.detectChanges();
    const path = (fixture.nativeElement as HTMLElement).querySelector('path');
    expect(path?.getAttribute('d')?.startsWith('M')).toBe(true);
    expect(path?.getAttribute('d')?.split('L')).toHaveLength(4);
  });

  it('renders nothing for a single value', async () => {
    const fixture = await TestBed.createComponent(SparklineComponent);
    fixture.componentRef.setInput('values', [42]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('path')).toBeNull();
  });
});

describe('CandlestickChartComponent', () => {
  it('renders a wick and a body per candle', async () => {
    const fixture = await TestBed.createComponent(CandlestickChartComponent);
    fixture.componentRef.setInput('candles', [
      { time: 1, open: 100, high: 120, low: 90, close: 115 },
      { time: 2, open: 115, high: 118, low: 100, close: 102 },
      { time: 3, open: 102, high: 130, low: 101, close: 128 },
    ]);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('g.fd-candles rect').length).toBe(3);
    expect(el.querySelectorAll('g.fd-candles line').length).toBe(3);
  });

  it('shows an empty state without candles', async () => {
    const fixture = await TestBed.createComponent(CandlestickChartComponent);
    fixture.componentRef.setInput('candles', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Нет свечей');
  });
});

describe('HeatmapComponent', () => {
  it('prints values and colors them by sign', async () => {
    const fixture = await TestBed.createComponent(HeatmapComponent);
    fixture.componentRef.setInput('rows', ['USD', 'EUR']);
    fixture.componentRef.setInput('columns', ['USD', 'EUR']);
    fixture.componentRef.setInput('values', [
      [1, -0.8],
      [-0.8, 1],
    ]);
    fixture.detectChanges();
    const cells = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody td');
    expect(cells.length).toBe(4);
    expect(cells[0]?.textContent?.trim()).toBe('1.00');
    expect((cells[1] as HTMLElement).style.background).toContain('244');
  });
});

describe('resize handling', () => {
  class StubResizeObserver implements ResizeObserver {
    private readonly targets: Element[] = [];

    constructor(private readonly callback: ResizeObserverCallback) {
      observers.push(this);
    }

    observe(target: Element): void {
      this.targets.push(target);
    }

    unobserve(target: Element): void {
      this.targets.splice(this.targets.indexOf(target), 1);
    }

    disconnect(): void {
      this.targets.length = 0;
    }

    emit(width: number): void {
      this.callback([{ contentRect: { width } } as ResizeObserverEntry], this);
    }
  }

  const observers: StubResizeObserver[] = [];

  it('keeps viewBox in sync with the measured host width', async () => {
    observers.length = 0;
    const nativeResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = StubResizeObserver;

    try {
      const fixture = await TestBed.createComponent(BarChartComponent);
      fixture.componentRef.setInput('series', series);
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();

      const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
      expect(svg?.getAttribute('viewBox')).toBe('0 0 640 240');

      observers[0]?.emit(900);
      fixture.detectChanges();

      expect(svg?.getAttribute('viewBox')).toBe('0 0 900 240');
    } finally {
      globalThis.ResizeObserver = nativeResizeObserver;
    }
  });
});
