import { describe, expect, it } from 'vitest';
import { areaPath, bandPositions, linePath, linearScale, niceTicks, yDomainForSeries, type ChartSeries } from './chart-scales';

describe('linearScale', () => {
  it('maps domain to range linearly', () => {
    const scale = linearScale([0, 100], [0, 500]);
    expect(scale(0)).toBe(0);
    expect(scale(50)).toBe(250);
    expect(scale(100)).toBe(500);
  });

  it('inverts', () => {
    const scale = linearScale([10, 20], [600, 100]);
    expect(scale.invert(350)).toBeCloseTo(15);
  });

  it('survives a zero-width domain', () => {
    const scale = linearScale([5, 5], [0, 100]);
    expect(Number.isFinite(scale(5))).toBe(true);
  });
});

describe('niceTicks', () => {
  it('produces round steps', () => {
    const ticks = niceTicks(0, 950, 4);
    expect(ticks.every((t) => t % 50 === 0)).toBe(true);
    expect(ticks[0]).toBeGreaterThanOrEqual(0);
    expect(ticks.every((t) => t <= 950)).toBe(true);
  });

  it('returns a single tick for a flat domain', () => {
    expect(niceTicks(7, 7, 4)).toEqual([7]);
  });
});

describe('linePath / areaPath', () => {
  it('starts with M and chains L commands', () => {
    const d = linePath([
      [0, 10],
      [50, 20],
      [100, 5],
    ]);
    expect(d.startsWith('M0.0 10.0')).toBe(true);
    expect((d.match(/L/g) ?? []).length).toBe(2);
  });

  it('closes the area back to the baseline', () => {
    const d = areaPath(
      [
        [0, 10],
        [100, 20],
      ],
      200,
    );
    expect(d).toMatch(/L100\.0 200\.0 L0\.0 200\.0 Z$/);
  });

  it('returns empty string for no points', () => {
    expect(linePath([])).toBe('');
    expect(areaPath([], 10)).toBe('');
  });
});

describe('bandPositions', () => {
  it('splits the width into bands with padding', () => {
    const band = bandPositions(4, 400, 0.25);
    expect(band.bandwidth).toBeCloseTo(75);
    expect(band.x(0)).toBeGreaterThanOrEqual(0);
    expect(band.x(3) + band.bandwidth).toBeLessThanOrEqual(400);
  });

  it('handles zero labels', () => {
    expect(bandPositions(0, 400).bandwidth).toBe(0);
  });
});

describe('yDomainForSeries', () => {
  const series: ChartSeries[] = [
    { id: 'a', name: 'A', color: '#fff', points: [{ label: 'x1', value: -20 }, { label: 'x2', value: 30 }] },
  ];

  it('includes zero by default', () => {
    expect(yDomainForSeries(series)).toEqual([-20, 30]);
    expect(yDomainForSeries([{ id: 'p', name: 'p', color: '', points: [{ label: 'a', value: 5 }] }])).toEqual([0, 5]);
  });

  it('expands a flat domain', () => {
    expect(yDomainForSeries([{ id: 'f', name: 'f', color: '', points: [{ label: 'a', value: 10 }] }], false)).toEqual([10, 11]);
  });

  it('defaults an empty series', () => {
    expect(yDomainForSeries([])).toEqual([0, 1]);
  });
});
