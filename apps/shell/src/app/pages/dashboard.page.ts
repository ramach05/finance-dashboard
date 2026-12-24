import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import {
  LoadingBarComponent,
  MoneyDiffComponent,
  PageHeaderComponent,
  StatCardComponent,
  StateCardComponent,
} from '@fd/ui';
import { BarChartComponent, LineChartComponent, type ChartSeries } from '@fd/charts';
import { formatDate, formatMoney, formatMoneyCompact, formatMonthLabel, formatSignedMoney } from '@fd/utils';
import { DashboardStore } from '../dashboard.store';

@Component({
  selector: 'fd-dashboard-page',
  standalone: true,
  imports: [
    StatCardComponent,
    MoneyDiffComponent,
    PageHeaderComponent,
    StateCardComponent,
    LoadingBarComponent,
    BarChartComponent,
    LineChartComponent,
    SkeletonModule,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <fd-loading-bar [active]="store.loading() && !!store.overview()" />
      <fd-page-header title="Обзор" subtitle="Активы, движение средств и последние операции" />

    @if (store.loading() && !store.overview()) {
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-hidden="true">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="fd-panel p-4"><p-skeleton height="5rem" /></div>
        }
      </div>
      <div class="mt-3 grid gap-3 lg:grid-cols-2" aria-hidden="true">
        <div class="fd-panel p-4"><p-skeleton height="17rem" /></div>
        <div class="fd-panel p-4"><p-skeleton height="17rem" /></div>
      </div>
    } @else if (store.error()) {
      <fd-state-card
        title="Не удалось загрузить обзор"
        [message]="store.error()"
        icon="pi pi-exclamation-triangle"
        actionLabel="Повторить"
        (action)="reload()"
      />
    } @else if (store.overview(); as overview) {
      <section
        class="grid grid-cols-2 gap-3 xl:grid-cols-4"
        aria-label="Ключевые показатели"
        data-testid="stat-cards"
      >
        <fd-stat-card label="Общий баланс" [value]="formatMoney(overview.balanceMinor)" />
        <fd-stat-card
          label="Доход за месяц"
          [value]="formatMoney(overview.monthIncomeMinor)"
          tone="positive"
        />
        <fd-stat-card
          label="Расход за месяц"
          [value]="formatMoney(overview.monthExpenseMinor)"
          tone="negative"
        />
        <fd-stat-card
          label="Итог месяца"
          [value]="signedDelta()"
          [tone]="deltaTone()"
        />
      </section>

      <div class="mt-3 grid gap-3 lg:grid-cols-2">
        <section class="fd-panel p-4" aria-labelledby="cashflow-title">
          <h2 id="cashflow-title" class="mb-3 font-medium">Доходы и расходы, 12 месяцев</h2>
          <fd-bar-chart
            [series]="cashFlowSeries()"
            [height]="240"
            [valueFormat]="compactMoney"
            ariaLabel="Доходы и расходы по месяцам"
          />
        </section>
        <section class="fd-panel p-4" aria-labelledby="networth-title">
          <h2 id="networth-title" class="mb-3 font-medium">Стоимость активов</h2>
          <fd-line-chart
            [series]="netWorthSeries()"
            [height]="240"
            [area]="true"
            [valueFormat]="compactMoney"
            ariaLabel="Стоимость активов по месяцам"
          />
        </section>
      </div>

      <div class="mt-3 grid items-start gap-3 lg:grid-cols-3">
        <section class="fd-panel p-4" aria-labelledby="categories-title">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h2 id="categories-title" class="font-medium">Траты месяца по категориям</h2>
            <a
              routerLink="/analytics/categories"
              class="text-sm font-medium text-brand hover:underline dark:text-indigo-400"
              >Все</a
            >
          </div>
          <ul class="flex flex-col gap-3">
            @for (slice of overview.categories; track slice.categoryId) {
              <li>
                <div class="mb-1 flex justify-between gap-3 text-sm">
                  <span class="truncate">{{ slice.name }}</span>
                  <span class="tabular-nums text-slate-600 dark:text-slate-300">{{
                    formatMoney(slice.totalMinor)
                  }}</span>
                </div>
                <div class="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    class="h-1.5 min-w-[2px] rounded-full"
                    [style.width.%]="slice.share"
                    [style.background]="slice.color"
                  ></div>
                </div>
              </li>
            } @empty {
              <li class="text-sm text-slate-500 dark:text-slate-400">
                В этом месяце трат не было
              </li>
            }
          </ul>
        </section>

        <section class="fd-panel p-4 lg:col-span-2" aria-labelledby="recent-title">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h2 id="recent-title" class="font-medium">Последние операции</h2>
            <a
              routerLink="/accounts/transactions"
              class="text-sm font-medium text-brand hover:underline dark:text-indigo-400"
              >Все операции</a
            >
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <caption class="sr-only">
                Последние поступления и списания
              </caption>
              <thead>
                <tr
                  class="border-b border-surface-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-surface-800"
                >
                  <th scope="col" class="py-2 pr-3 font-medium">Дата</th>
                  <th scope="col" class="py-2 pr-3 font-medium">Описание</th>
                  <th scope="col" class="hidden py-2 pr-3 font-medium sm:table-cell">Счет</th>
                  <th scope="col" class="py-2 text-right font-medium">Сумма</th>
                </tr>
              </thead>
              <tbody data-testid="recent-transactions">
                @for (tx of store.recent(); track tx.id) {
                  <tr class="border-b border-surface-100 last:border-0 dark:border-surface-800/60">
                    <td class="whitespace-nowrap py-2.5 pr-3 text-slate-500 dark:text-slate-400">
                      {{ formatDate(tx.occurredAt) }}
                    </td>
                    <td class="py-2.5 pr-3">
                      {{ tx.description }}
                      @if (tx.counterparty) {
                        <span class="text-slate-400 dark:text-slate-500"> · {{ tx.counterparty }}</span>
                      }
                    </td>
                    <td class="hidden py-2.5 pr-3 sm:table-cell">{{ tx.account.name }}</td>
                    <td class="py-2.5 text-right">
                      @if (tx.type === 'TRANSFER') {
                        <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Перевод</span>
                      } @else {
                        <fd-money-diff [amountMinor]="signedAmount(tx)" />
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="py-6 text-center text-slate-500 dark:text-slate-400">
                      Операций пока нет
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    }
    </div>
  `,
})
export class DashboardPage implements OnInit {
  protected readonly store = inject(DashboardStore);

  protected readonly compactMoney = formatMoneyCompact;

  protected readonly signedDelta = computed(() =>
    formatSignedMoney(this.store.overview()?.monthDeltaMinor ?? 0),
  );

  protected readonly deltaTone = computed<'neutral' | 'positive' | 'negative'>(() => {
    const delta = this.store.overview()?.monthDeltaMinor ?? 0;
    return delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral';
  });

  protected readonly cashFlowSeries = computed<ChartSeries[]>(() => {
    const flow = this.store.cashFlow();
    const toPoints = (pick: (p: (typeof flow)[number]) => number) =>
      flow.map((p) => ({ label: formatMonthLabel(p.month), value: pick(p) }));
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
      points: this.store.netWorth().map((p) => ({ label: formatMonthLabel(p.month), value: p.balanceMinor })),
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

  protected reload(): void {
    void this.store.load();
  }

  ngOnInit(): void {
    void this.store.load();
  }
}
