import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { BarChartComponent, LineChartComponent } from '@fd/charts';
import { LoadingBarComponent, PageHeaderComponent, SectionTabsComponent, StateCardComponent } from '@fd/ui';
import { formatMoney, formatMoneyCompact } from '@fd/utils';
import type { MonthRange } from '../analytics.store';
import { cashFlowSeries, netWorthSeries } from '../analytic-charts';
import { AnalyticsStore } from '../analytics.store';
import { ANALYTICS_TABS } from '../sections';

@Component({
  selector: 'fd-cashflow-page',
  standalone: true,
  imports: [
    BarChartComponent,
    LineChartComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    StateCardComponent,
    LoadingBarComponent,
    SelectModule,
    SkeletonModule,
    FormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <fd-loading-bar [active]="store.loading() && store.cashFlow().length > 0" />
      <fd-page-header title="Аналитика" subtitle="Доходы, расходы и стоимость активов по месяцам">
      <p-select
        [options]="ranges"
        optionLabel="label"
        optionValue="value"
        [ngModel]="store.months()"
        (ngModelChange)="setRange($event)"
        ariaLabel="Период"
        [style]="{ width: '10rem' }"
        data-testid="range-select"
      />
    </fd-page-header>

    <fd-section-tabs [tabs]="tabs" />

    @if (store.loading() && !store.cashFlow().length) {
      <div class="fd-panel p-4 mb-3"><p-skeleton height="18rem" /></div>
      <div class="fd-panel p-4"><p-skeleton height="18rem" /></div>
    } @else if (store.error()) {
      <fd-state-card
        title="Не удалось загрузить аналитику"
        [message]="store.error()"
        icon="pi pi-exclamation-triangle"
        actionLabel="Повторить"
        (action)="reload()"
      />
    } @else {
      <section class="fd-panel p-4 mb-3" aria-labelledby="flow-title" data-testid="cashflow-chart">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="flow-title" class="font-medium">Доходы и расходы, {{ store.months() }} мес.</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            Доход
            <span class="ml-1 font-medium tabular-nums text-emerald-600 dark:text-emerald-400">{{
              formatMoney(totals().income)
            }}</span>
            <span class="mx-2 text-slate-300 dark:text-slate-600">/</span>
            Расход
            <span class="ml-1 font-medium tabular-nums text-rose-600 dark:text-rose-400">{{
              formatMoney(totals().expense)
            }}</span>
          </p>
        </div>
        <fd-bar-chart
          [series]="flowSeries()"
          [height]="280"
          [valueFormat]="compact"
          ariaLabel="Доходы и расходы по месяцам"
        />
      </section>

      <section class="fd-panel p-4" aria-labelledby="worth-title" data-testid="networth-chart">
        <h2 id="worth-title" class="mb-3 font-medium">Стоимость активов</h2>
        <fd-line-chart
          [series]="worthSeries()"
          [height]="280"
          [area]="true"
          [valueFormat]="compact"
          ariaLabel="Стоимость активов по месяцам"
        />
      </section>
    }
    </div>
  `,
})
export class CashflowPage implements OnInit {
  protected readonly store = inject(AnalyticsStore);
  protected readonly tabs = ANALYTICS_TABS;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly ranges: { label: string; value: MonthRange }[] = [
    { label: '3 месяца', value: 3 },
    { label: '6 месяцев', value: 6 },
    { label: '12 месяцев', value: 12 },
  ];

  protected readonly compact = formatMoneyCompact;

  protected readonly totals = computed(() =>
    this.store.cashFlow().reduce(
      (acc, point) => ({
        income: acc.income + point.incomeMinor,
        expense: acc.expense + point.expenseMinor,
      }),
      { income: 0, expense: 0 },
    ),
  );

  protected readonly flowSeries = computed(() => cashFlowSeries(this.store.cashFlow()));
  protected readonly worthSeries = computed(() => netWorthSeries(this.store.netWorth()));

  protected formatMoney = formatMoney;

  protected setRange(months: MonthRange): void {
    void this.store.setMonths(months);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { months },
      replaceUrl: true,
    });
  }

  protected reload(): void {
    void this.store.reload();
  }

  ngOnInit(): void {
    const months = Number(this.route.snapshot.queryParamMap.get('months'));
    if ((months === 3 || months === 6 || months === 12) && months !== this.store.months()) {
      void this.store.setMonths(months);
    } else {
      void this.store.loadFlow();
    }
  }
}
