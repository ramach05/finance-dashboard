import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { StatCardComponent, MoneyDiffComponent, PageHeaderComponent } from '@fd/ui';
import { BarChartComponent, LineChartComponent, type ChartSeries } from '@fd/charts';
import { formatMoney, formatMoneyCompact, formatMonthLabel, formatDate } from '@fd/utils';
import { DashboardStore } from '../dashboard.store';

@Component({
  selector: 'fd-dashboard-page',
  standalone: true,
  imports: [StatCardComponent, MoneyDiffComponent, PageHeaderComponent, BarChartComponent, LineChartComponent, SkeletonModule, RouterLink],
  providers: [DashboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Обзор" subtitle="Активы, движение средств и последние операции" />

    @if (store.loading() && !store.overview()) {
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="fd-panel p-4"><p-skeleton width="60%" height="2.5rem" /></div>
        }
      </div>
    } @else if (store.overview(); as overview) {
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" data-testid="stat-cards">
        <fd-stat-card label="Общий баланс" [value]="formatMoney(overview.balanceMinor)" />
        <fd-stat-card label="Доход за месяц" [value]="formatMoney(overview.monthIncomeMinor)" tone="positive" />
        <fd-stat-card label="Расход за месяц" [value]="formatMoney(overview.monthExpenseMinor)" tone="negative" />
        <fd-stat-card label="Итог месяца" [value]="signedDelta()" tone="neutral" />
      </section>

      <div class="grid lg:grid-cols-2 gap-3 mb-4">
        <section class="fd-panel p-4" aria-label="Доходы и расходы по месяцам">
          <h2 class="font-medium mb-2">Доходы и расходы, 12 месяцев</h2>
          <fd-bar-chart [series]="cashFlowSeries()" [height]="240" [valueFormat]="compactMoney" ariaLabel="Доходы и расходы по месяцам" />
        </section>
        <section class="fd-panel p-4" aria-label="Стоимость активов">
          <h2 class="font-medium mb-2">Стоимость активов</h2>
          <fd-line-chart [series]="netWorthSeries()" [height]="240" [area]="true" [valueFormat]="compactMoney" ariaLabel="Стоимость активов по месяцам" />
        </section>
      </div>

      <div class="grid lg:grid-cols-3 gap-3">
        <section class="fd-panel p-4" aria-label="Траты по категориям">
          <h2 class="font-medium mb-3">Траты месяца по категориям</h2>
          <ul class="flex flex-col gap-2">
            @for (slice of overview.categories; track slice.categoryId) {
              <li>
                <div class="flex justify-between text-sm mb-1">
                  <span>{{ slice.name }}</span>
                  <span class="tabular-nums">{{ formatMoney(slice.totalMinor) }}</span>
                </div>
                <div class="h-1.5 rounded bg-surface-200 dark:bg-surface-800">
                  <div class="h-1.5 rounded" [style.width.%]="slice.share" [style.background]="slice.color"></div>
                </div>
              </li>
            } @empty {
              <li class="text-sm opacity-60">В этом месяце трат не было</li>
            }
          </ul>
        </section>

        <section class="fd-panel p-4 lg:col-span-2" aria-label="Последние операции">
          <div class="flex items-center justify-between mb-2">
            <h2 class="font-medium">Последние операции</h2>
            <a routerLink="/accounts/transactions" class="text-sm underline opacity-80">Все операции</a>
          </div>
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left opacity-60">
                <th class="py-1 font-medium">Дата</th>
                <th class="py-1 font-medium">Описание</th>
                <th class="py-1 font-medium hidden sm:table-cell">Счет</th>
                <th class="py-1 font-medium text-right">Сумма</th>
              </tr>
            </thead>
            <tbody data-testid="recent-transactions">
              @for (tx of store.recent(); track tx.id) {
                <tr class="border-t border-surface-200 dark:border-surface-800">
                  <td class="py-1.5 whitespace-nowrap">{{ formatDate(tx.occurredAt) }}</td>
                  <td class="py-1.5">
                    {{ tx.description }}
                    @if (tx.counterparty) {
                      <span class="opacity-60"> · {{ tx.counterparty }}</span>
                    }
                  </td>
                  <td class="py-1.5 hidden sm:table-cell">{{ tx.account.name }}</td>
                  <td class="py-1.5 text-right"><fd-money-diff [amountMinor]="signedAmount(tx)" /></td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      </div>
    } @else if (store.error()) {
      <p class="text-red-500" data-testid="dashboard-error">{{ store.error() }}</p>
    }
  `,
})
export class DashboardPage implements OnInit {
  protected readonly store = inject(DashboardStore);

  protected readonly compactMoney = (v: number) => formatMoneyCompact(v);

  protected readonly signedDelta = computed(() => {
    const delta = this.store.overview()?.monthDeltaMinor ?? 0;
    return formatMoney(delta).replace('-', '-');
  });

  protected readonly cashFlowSeries = computed<ChartSeries[]>(() => {
    const flow = this.store.cashFlow();
    const toPoints = (pick: (p: (typeof flow)[number]) => number) =>
      flow.map((p) => ({ label: formatMonthLabel(p.month), value: pick(p) / 100 }));
    return [
      { id: 'income', name: 'Доход', color: '#10b981', points: toPoints((p) => p.incomeMinor) },
      { id: 'expense', name: 'Расход', color: '#f43f5e', points: toPoints((p) => p.expenseMinor) },
    ];
  });

  protected readonly netWorthSeries = computed<ChartSeries[]>(() => [
    {
      id: 'net',
      name: 'Активы',
      color: '#6366f1',
      points: this.store.netWorth().map((p) => ({ label: formatMonthLabel(p.month), value: p.balanceMinor / 100 })),
    },
  ]);

  protected formatMoney = formatMoney;
  protected formatDate = formatDate;

  protected signedAmount(tx: { type: string; amountMinor: number }): number {
    if (tx.type === 'CREDIT') {
      return tx.amountMinor;
    }
    if (tx.type === 'DEBIT') {
      return -tx.amountMinor;
    }
    return 0;
  }

  ngOnInit(): void {
    void this.store.load();
  }
}
