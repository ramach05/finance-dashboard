import { ChangeDetectionStrategy, Component, computed, inject, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { PieChartComponent, type PieSlice } from '@fd/charts';
import { PageHeaderComponent } from '@fd/ui';
import { formatMoney, formatMoneyCompact } from '@fd/utils';
import { AnalyticsStore } from '../analytics.store';

@Component({
  selector: 'fd-categories-page',
  standalone: true,
  imports: [PieChartComponent, PageHeaderComponent, SelectModule, FormsModule, SkeletonModule],
  providers: [AnalyticsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Структура трат" subtitle="Доли категорий за выбранный период">
      <p-select
        [options]="ranges"
        optionLabel="label"
        optionValue="value"
        [ngModel]="days()"
        (ngModelChange)="setDays($event)"
        ariaLabel="Период"
        data-testid="period-select"
      />
    </fd-page-header>

    @if (store.loading() && !store.categories().length) {
      <div class="fd-panel p-4"><p-skeleton height="14rem" /></div>
    } @else if (store.error()) {
      <p class="text-red-500" data-testid="analytics-error">{{ store.error() }}</p>
    } @else {
      <div class="grid lg:grid-cols-2 gap-3">
        <section class="fd-panel p-4" aria-label="Диаграмма категорий" data-testid="categories-chart">
          <h2 class="font-medium mb-2">Доли трат</h2>
          <fd-pie-chart
            [slices]="pieSlices()"
            [height]="260"
            [centerLabel]="centerLabel()"
            [valueFormat]="compact"
            ariaLabel="Доли категорий расходов"
          />
        </section>

        <section class="fd-panel p-4" aria-label="Категории по суммам">
          <h2 class="font-medium mb-3">Категории</h2>
          <ul class="flex flex-col gap-2" data-testid="categories-list">
            @for (slice of store.categories(); track slice.categoryId) {
              <li>
                <div class="flex justify-between text-sm mb-1">
                  <span class="flex items-center gap-2">
                    <span class="inline-block w-2.5 h-2.5 rounded-full" [style.background]="slice.color" aria-hidden="true"></span>
                    {{ slice.name }}
                    <span class="opacity-50 text-xs">({{ slice.count }})</span>
                  </span>
                  <span class="tabular-nums">{{ formatMoney(slice.totalMinor) }} · {{ share(slice.share) }}</span>
                </div>
                <div class="h-1.5 rounded bg-surface-200 dark:bg-surface-800">
                  <div class="h-1.5 rounded" [style.width.%]="slice.share" [style.background]="slice.color"></div>
                </div>
              </li>
            } @empty {
              <li class="text-sm opacity-60">Расходов за период не было</li>
            }
          </ul>
        </section>
      </div>
    }
  `,
})
export class CategoriesPage implements OnInit {
  protected readonly store = inject(AnalyticsStore);
  protected readonly days = () => 30;

  protected readonly ranges = [
    { label: '30 дней', value: 30 },
    { label: '90 дней', value: 90 },
    { label: '365 дней', value: 365 },
  ];

  protected readonly compact = (v: number) => formatMoneyCompact(v * 100);

  protected readonly pieSlices = computed<PieSlice[]>(() =>
    this.store.categories().map((c) => ({ id: c.categoryId, label: c.name, value: c.totalMinor / 100, color: c.color })),
  );

  protected readonly centerLabel = computed(() => formatMoneyCompact(this.store.categories().reduce((s, c) => s + c.totalMinor, 0)));

  protected formatMoney = formatMoney;

  protected share(sharePercent: number): string {
    return `${sharePercent.toFixed(1)} %`;
  }

  protected setDays(days: number): void {
    void this.store.setPeriod(days);
  }

  ngOnInit(): void {
    void this.store.load();
  }
}
