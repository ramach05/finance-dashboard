import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { BarChartComponent, LineChartComponent } from '@fd/charts';
import { PageHeaderComponent } from '@fd/ui';
import { formatMoney, formatMoneyCompact } from '@fd/utils';
import type { MonthRange } from '../analytics.store';
import { cashFlowSeries, netWorthSeries } from '../analytic-charts';
import { AnalyticsStore } from '../analytics.store';

@Component({
  selector: 'fd-cashflow-page',
  standalone: true,
  imports: [BarChartComponent, LineChartComponent, PageHeaderComponent, SelectModule, SkeletonModule, FormsModule],
  providers: [AnalyticsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Движение средств" subtitle="Доходы, расходы и стоимость активов по месяцам">
      <p-select
        [options]="ranges"
        optionLabel="label"
        optionValue="value"
        [ngModel]="store.months()"
        (ngModelChange)="setRange($event)"
        ariaLabel="Период"
        data-testid="range-select"
      />
    </fd-page-header>

    @if (store.loading() && !store.cashFlow().length) {
      <div class="fd-panel p-4 mb-3"><p-skeleton height="12rem" /></div>
      <div class="fd-panel p-4"><p-skeleton height="12rem" /></div>
    } @else if (store.error()) {
      <p class="text-red-500" data-testid="analytics-error">{{ store.error() }}</p>
    } @else {
      <section class="fd-panel p-4 mb-3" aria-label="Доходы и расходы" data-testid="cashflow-chart">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 class="font-medium">Доходы и расходы, {{ store.months() }} мес.</h2>
          <span class="text-sm tabular-nums">
            Итог:
            <span class="text-emerald-600 dark:text-emerald-400">{{ formatMoney(totals().income) }}</span>
            /
            <span class="text-rose-600 dark:text-rose-400">{{ formatMoney(totals().expense) }}</span>
          </span>
        </div>
        <fd-bar-chart [series]="flowSeries()" [height]="260" [valueFormat]="compact" ariaLabel="Доходы и расходы по месяцам" />
      </section>

      <section class="fd-panel p-4" aria-label="Стоимость активов" data-testid="networth-chart">
        <h2 class="font-medium mb-2">Стоимость активов</h2>
        <fd-line-chart [series]="worthSeries()" [height]="260" [area]="true" [valueFormat]="compact" ariaLabel="Стоимость активов по месяцам" />
      </section>
    }
  `,
})
export class CashflowPage implements OnInit {
  protected readonly store = inject(AnalyticsStore);

  protected readonly ranges: { label: string; value: MonthRange }[] = [
    { label: '3 месяца', value: 3 },
    { label: '6 месяцев', value: 6 },
    { label: '12 месяцев', value: 12 },
  ];

  protected readonly compact = (v: number) => formatMoneyCompact(v * 100);

  protected readonly totals = computed(() =>
    this.store.cashFlow().reduce(
      (acc, p) => ({ income: acc.income + p.incomeMinor, expense: acc.expense + p.expenseMinor }),
      { income: 0, expense: 0 },
    ),
  );

  protected readonly flowSeries = computed(() => cashFlowSeries(this.store.cashFlow()));
  protected readonly worthSeries = computed(() => netWorthSeries(this.store.netWorth()));

  protected formatMoney = formatMoney;

  protected setRange(months: MonthRange): void {
    void this.store.setMonths(months);
  }

  ngOnInit(): void {
    void this.store.load();
  }
}
