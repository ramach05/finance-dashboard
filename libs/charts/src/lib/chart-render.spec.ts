import { describe, expect, it } from 'vitest';
import { clampIndex } from './chart-render';

describe('clampIndex', () => {
  it('keeps an index inside the series', () => {
    expect(clampIndex(-3, 12)).toBe(0);
    expect(clampIndex(4, 12)).toBe(4);
    expect(clampIndex(19, 12)).toBe(11);
  });

  it('survives an empty series', () => {
    expect(clampIndex(3, 0)).toBe(0);
  });
});
