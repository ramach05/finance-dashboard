import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsService, fillCashFlow, monthKeysRange, netWorthSeries } from './analytics.service';

describe('monthKeysRange', () => {
  it('returns ascending YYYY-MM keys ending with the month of the anchor date', () => {
    expect(monthKeysRange(new Date(Date.UTC(2026, 0, 15)), 4)).toEqual(['2025-10', '2025-11', '2025-12', '2026-01']);
  });

  it('crosses the year boundary backwards', () => {
    expect(monthKeysRange(new Date(Date.UTC(2026, 0, 1)), 3)).toEqual(['2025-11', '2025-12', '2026-01']);
  });
});

describe('fillCashFlow', () => {
  it('fills months without rows with zeros', () => {
    const points = fillCashFlow(
      [
        { month: '2026-02', income: 1000, expense: 200 },
        { month: '2026-01', income: null, expense: 30 },
      ],
      ['2026-01', '2026-02', '2026-03'],
    );
    expect(points).toEqual([
      { month: '2026-01', incomeMinor: 0, expenseMinor: 30 },
      { month: '2026-02', incomeMinor: 1000, expenseMinor: 200 },
      { month: '2026-03', incomeMinor: 0, expenseMinor: 0 },
    ]);
  });
});

describe('netWorthSeries', () => {
  it('walks the current balance back through monthly movements', () => {
    const months = ['2026-01', '2026-02', '2026-03'];
    const movements = new Map([
      ['2026-01', 100],
      ['2026-02', -50],
      ['2026-03', 25],
    ]);
    const series = netWorthSeries(1000, movements, months);
    expect(series).toEqual([
      { month: '2026-01', balanceMinor: 1025 },
      { month: '2026-02', balanceMinor: 975 },
      { month: '2026-03', balanceMinor: 1000 },
    ]);
  });

  it('treats missing months as zero movement', () => {
    const series = netWorthSeries(500, new Map(), ['2026-01', '2026-02']);
    expect(series.map((p) => p.balanceMinor)).toEqual([500, 500]);
  });
});

describe('AnalyticsService.cashFlow', () => {
  it('queries raw aggregates and backfills the window', async () => {
    const months = monthKeysRange(new Date(), 3);
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ month: months[1], income: 900, expense: 400 }]),
      // Double implements only the service surface used here; unit boundary mock
    } as unknown as PrismaService;
    const service = new AnalyticsService(prisma);
    const result = await service.cashFlow('user-1', 3);
    expect(result.map((p) => p.month)).toEqual(months);
    expect(result[1]).toEqual({ month: months[1], incomeMinor: 900, expenseMinor: 400 });
    expect(result[0]).toEqual({ month: months[0], incomeMinor: 0, expenseMinor: 0 });
  });
});
