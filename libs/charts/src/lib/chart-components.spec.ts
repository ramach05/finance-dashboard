import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BarChartComponent } from './bar-chart.component';
import { LineChartComponent } from './line-chart.component';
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
