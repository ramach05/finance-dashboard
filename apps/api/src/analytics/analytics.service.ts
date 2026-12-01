import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CashFlowPoint {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
}

export interface CategorySlice {
  categoryId: string;
  code: string;
  name: string;
  color: string;
  totalMinor: number;
  count: number;
  share: number;
}

export interface NetWorthPoint {
  month: string;
  balanceMinor: number;
}

export interface OverviewResponse {
  balanceMinor: number;
  byCurrency: { currency: string; balanceMinor: number }[];
  monthIncomeMinor: number;
  monthExpenseMinor: number;
  monthDeltaMinor: number;
  categories: CategorySlice[];
}

interface MovementRow {
  month: string;
  income: number | null;
  expense: number | null;
}

export function monthKeysRange(end: Date, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function fillCashFlow(rows: MovementRow[], months: string[]): CashFlowPoint[] {
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  return months.map((month) => ({
    month,
    incomeMinor: Number(byMonth.get(month)?.income ?? 0),
    expenseMinor: Number(byMonth.get(month)?.expense ?? 0),
  }));
}

export function netWorthSeries(currentBalance: number, movementByMonth: Map<string, number>, months: string[]): NetWorthPoint[] {
  const points: NetWorthPoint[] = [];
  let future = 0;
  for (let i = months.length - 1; i >= 0; i--) {
    points.unshift({ month: months[i], balanceMinor: currentBalance - future });
    future += movementByMonth.get(months[i]) ?? 0;
  }
  return points;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async cashFlow(userId: string, monthsBack: number): Promise<CashFlowPoint[]> {
    const rows = await this.prisma.$queryRaw<MovementRow[]>(Prisma.sql`
      SELECT to_char(date_trunc('month', "occurredAt"), 'YYYY-MM') AS month,
             SUM(CASE WHEN "type" = 'CREDIT' THEN "amountMinor" ELSE 0 END)::int AS income,
             SUM(CASE WHEN "type" = 'DEBIT' THEN "amountMinor" ELSE 0 END)::int AS expense
      FROM "Transaction"
      WHERE "userId" = ${userId}::uuid
        AND "type" <> 'TRANSFER'
        AND "occurredAt" >= date_trunc('month', now()) - make_interval(months => ${monthsBack - 1})
      GROUP BY 1
    `);
    return fillCashFlow(rows, monthKeysRange(new Date(), monthsBack));
  }

  async categoriesByPeriod(userId: string, from: string, to: string): Promise<CategorySlice[]> {
    const rows = await this.prisma.$queryRaw<
      { categoryId: string; code: string; name: string; color: string; total: number; count: number }[]
    >(Prisma.sql`
      SELECT t."categoryId", c.code, c.name, c.color,
             SUM(t."amountMinor")::int AS total,
             COUNT(*)::int AS count
      FROM "Transaction" t
      JOIN "Category" c ON c.id = t."categoryId"
      WHERE t."userId" = ${userId}::uuid
        AND t."type" = 'DEBIT'
        AND t."occurredAt" >= ${from}::timestamptz
        AND t."occurredAt" <= ${to}::timestamptz
      GROUP BY t."categoryId", c.code, c.name, c.color
      ORDER BY total DESC
    `);
    const grand = rows.reduce((sum, r) => sum + r.total, 0);
    return rows.map((r) => ({
      categoryId: r.categoryId,
      code: r.code,
      name: r.name,
      color: r.color,
      totalMinor: r.total,
      count: r.count,
      share: grand === 0 ? 0 : Math.round((r.total / grand) * 1000) / 10,
    }));
  }

  async netWorth(userId: string, monthsBack: number): Promise<NetWorthPoint[]> {
    const accounts = await this.prisma.account.aggregate({
      where: { userId },
      _sum: { balanceMinor: true },
    });
    const rows = await this.prisma.$queryRaw<{ month: string; movement: number }[]>(Prisma.sql`
      SELECT to_char(date_trunc('month', "occurredAt"), 'YYYY-MM') AS month,
             SUM(CASE "type"
               WHEN 'CREDIT' THEN "amountMinor"
               WHEN 'DEBIT' THEN -"amountMinor"
               ELSE 0 END)::int AS movement
      FROM "Transaction"
      WHERE "userId" = ${userId}::uuid
      GROUP BY 1
    `);
    const months = monthKeysRange(new Date(), monthsBack);
    const movementByMonth = new Map(rows.map((r) => [r.month, r.movement]));
    return netWorthSeries(accounts._sum.balanceMinor ?? 0, movementByMonth, months);
  }

  async overview(userId: string): Promise<OverviewResponse> {
    const accounts = await this.prisma.account.findMany({ where: { userId } });
    const byCurrency = new Map<string, number>();
    for (const a of accounts) {
      byCurrency.set(a.currency, (byCurrency.get(a.currency) ?? 0) + a.balanceMinor);
    }
    const balanceMinor = [...byCurrency.values()].reduce((s, v) => s + v, 0);
    const now = new Date();
    const [flow] = await this.cashFlow(userId, 1);
    const firstOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const categories = await this.categoriesByPeriod(
      userId,
      firstOfMonth.toISOString(),
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59)).toISOString(),
    );
    return {
      balanceMinor,
      byCurrency: [...byCurrency.entries()].map(([currency, value]) => ({ currency, balanceMinor: value })),
      monthIncomeMinor: flow?.incomeMinor ?? 0,
      monthExpenseMinor: flow?.expenseMinor ?? 0,
      monthDeltaMinor: (flow?.incomeMinor ?? 0) - (flow?.expenseMinor ?? 0),
      categories: categories.slice(0, 6),
    };
  }
}
