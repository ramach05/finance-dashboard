import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyCompact, formatSignedMoney, parseAmountToMinor } from './money';

describe('formatMoney', () => {
  it('formats minor units as rubles with kopecks', () => {
    const formatted = formatMoney(123456);
    expect(formatted).toContain('234,56');
    expect(formatted).toContain('₽');
  });

  it('formats negative values', () => {
    expect(formatMoney(-5000)).toContain('50,00');
  });

  it('compacts large values', () => {
    const compact = formatMoneyCompact(12_500_000_00);
    expect(compact).toContain('12');
    expect(compact).toMatch(/млн|м\s/);
  });
});

describe('formatSignedMoney', () => {
  it('prefixes positive amounts with plus', () => {
    expect(formatSignedMoney(10000).startsWith('+')).toBe(true);
  });

  it('keeps minus for negative amounts', () => {
    expect(formatSignedMoney(-10000).startsWith('-')).toBe(true);
  });
});

describe('parseAmountToMinor', () => {
  it('parses dotted decimals', () => {
    expect(parseAmountToMinor('1234.56')).toBe(123456);
  });

  it('parses comma decimals', () => {
    expect(parseAmountToMinor('1234,56')).toBe(123456);
  });

  it('rounds sub-kopeck input', () => {
    expect(parseAmountToMinor('10.005')).toBe(1001);
  });

  it('returns null for garbage', () => {
    expect(parseAmountToMinor('abc')).toBeNull();
    expect(parseAmountToMinor('')).toBeNull();
  });
});
