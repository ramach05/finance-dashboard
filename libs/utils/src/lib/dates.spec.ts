import { describe, expect, it } from 'vitest';
import { formatDate, formatMonthLabel } from './dates';

describe('formatMonthLabel', () => {
  it('formats a month key without a trailing dot', () => {
    expect(formatMonthLabel('2026-01')).toBe('янв 26');
    expect(formatMonthLabel('2025-12')).toBe('дек 25');
  });
});

describe('formatDate', () => {
  it('formats an ISO date without the year marker', () => {
    const formatted = formatDate('2026-12-21T09:00:00.000Z');
    expect(formatted).toContain('2026');
    expect(formatted).not.toContain(' г.');
    expect(formatted).not.toContain('.');
  });
});
