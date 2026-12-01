import { type ChartSeries } from '@fd/charts';
import { formatMonthLabel } from '@fd/utils';
import type { CashFlowPoint, NetWorthPoint } from '@fd/domain-models';

export function cashFlowSeries(flow: CashFlowPoint[]): ChartSeries[] {
  const toPoints = (pick: (p: CashFlowPoint) => number) =>
    flow.map((p) => ({ label: formatMonthLabel(p.month), value: pick(p) / 100 }));
  return [
    { id: 'income', name: 'Доход', color: '#10b981', points: toPoints((p) => p.incomeMinor) },
    { id: 'expense', name: 'Расход', color: '#f43f5e', points: toPoints((p) => p.expenseMinor) },
  ];
}

export function netWorthSeries(points: NetWorthPoint[]): ChartSeries[] {
  return [
    {
      id: 'net',
      name: 'Активы',
      color: '#6366f1',
      points: points.map((p) => ({ label: formatMonthLabel(p.month), value: p.balanceMinor / 100 })),
    },
  ];
}
