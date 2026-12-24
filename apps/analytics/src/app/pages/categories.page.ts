import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { PieChartComponent, type PieSlice } from '@fd/charts';
import { LoadingBarComponent, PageHeaderComponent, SectionTabsComponent, StateCardComponent } from '@fd/ui';
import { formatMoney, formatMoneyCompact, formatPercent } from '@fd/utils';
import { AnalyticsStore, type PeriodDays } from '../analytics.store';
import { ANALYTICS_TABS } from '../sections';

@Component({
  selector: 'fd-categories-page',
  standalone: true,
  imports: [
    PieChartComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    StateCardComponent,
    LoadingBarComponent,
    SelectModule,
    FormsModule,
    SkeletonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <fd-loading-bar [active]="store.categoriesLoading() && store.categories().length > 0" />
      <fd-page-header title="Аналитика" subtitle="Доли категорий в расходах за период">
      <p-select
        [options]="ranges"
        optionLabel="label"
        optionValue="value"
        [ngModel]="store.days()"
        (ngModelChange)="setDays($event)"
        ariaLabel="Период"
        [style]="{ width: '10rem' }"
        data-testid="period-select"
      />
    </fd-page-header>

    <fd-section-tabs [tabs]="tabs" />

    @if (store.categoriesLoading() && !store.categories().length) {
      <div class="fd-panel p-4"><p-skeleton height="20rem" /></div>
    } @else if (store.error()) {
      <fd-state-card
        title="Не удалось загрузить категории"
        [message]="store.error()"
        icon="pi pi-exclamation-triangle"
        actionLabel="Повторить"
        (action)="reload()"
      />
    } @else {
      <div class="grid gap-3 lg:grid-cols-2">
        <section class="fd-panel p-4" aria-labelledby="chart-title" data-testid="categories-chart">
          <h2 id="chart-title" class="mb-3 font-medium">Доли трат</h2>
          <fd-pie-chart
            [slices]="pieSlices()"
            [height]="280"
            [centerLabel]="centerLabel()"
            [valueFormat]="compact"
            ariaLabel="Доли категорий расходов"
          />
        </section>

        <section class="fd-panel p-4" aria-labelledby="list-title">
          <h2 id="list-title" class="mb-3 font-medium">Категории</h2>
          <ul class="flex flex-col gap-3" data-testid="categories-list">
            @for (slice of store.categories(); track slice.categoryId) {
              <li>
                <div class="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span class="flex min-w-0 items-center gap-2">
                    <span
                      class="size-2.5 shrink-0 rounded-full"
                      [style.background]="slice.color"
                      aria-hidden="true"
                    ></span>
                    <span class="truncate">{{ slice.name }}</span>
                    <span class="text-xs text-slate-400">({{ slice.count }})</span>
                  </span>
                  <span class="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">
                    {{ formatMoney(slice.totalMinor) }}
                    <span class="ml-1 text-xs text-slate-400">{{ share(slice.share) }}</span>
                  </span>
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
                Расходов за период не было
              </li>
            }
          </ul>
        </section>
      </div>
    }
    </div>
  `,
})
export class CategoriesPage implements OnInit {
  protected readonly store = inject(AnalyticsStore);
  protected readonly tabs = ANALYTICS_TABS;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly ranges: { label: string; value: PeriodDays }[] = [
    { label: '30 дней', value: 30 },
    { label: '90 дней', value: 90 },
    { label: '365 дней', value: 365 },
  ];

  protected readonly compact = formatMoneyCompact;

  protected readonly pieSlices = computed<PieSlice[]>(() =>
    this.store
      .categories()
      .map((slice) => ({
        id: slice.categoryId,
        label: slice.name,
        value: slice.totalMinor,
        color: slice.color,
      })),
  );

  protected readonly centerLabel = computed(() =>
    formatMoneyCompact(this.store.categories().reduce((sum, slice) => sum + slice.totalMinor, 0)),
  );

  protected formatMoney = formatMoney;

  protected share(sharePercent: number): string {
    return formatPercent(sharePercent);
  }

  protected setDays(days: PeriodDays): void {
    void this.store.setPeriod(days);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { period: days },
      replaceUrl: true,
    });
  }

  protected reload(): void {
    void this.store.reload();
  }

  ngOnInit(): void {
    const days = Number(this.route.snapshot.queryParamMap.get('period'));
    if ((days === 30 || days === 90 || days === 365) && days !== this.store.days()) {
      void this.store.setPeriod(days);
    } else {
      void this.store.loadCategories();
    }
  }
}
