import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { SkeletonModule } from 'primeng/skeleton';
import { PageHeaderComponent, StateCardComponent } from '@fd/ui';
import { formatDate, formatMoney } from '@fd/utils';
import type { SavingsGoal } from '@fd/domain-models';
import { GoalsStore } from '../goals.store';

@Component({
  selector: 'fd-goals-page',
  standalone: true,
  imports: [SkeletonModule, PageHeaderComponent, StateCardComponent],
  providers: [GoalsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Цели накоплений" subtitle="Прогресс по целям из накопительных счетов" />

    @if (store.loading() && !store.goals().length) {
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        @for (i of [1, 2, 3]; track i) {
          <div class="fd-panel p-4"><p-skeleton height="7rem" /></div>
        }
      </div>
    } @else if (store.error()) {
      <fd-state-card
        title="Не удалось загрузить цели"
        [message]="store.error()"
        icon="pi pi-exclamation-triangle"
        actionLabel="Повторить"
        (action)="reload()"
      />
    } @else {
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="goals-grid">
        @for (goal of store.goals(); track goal.id) {
          <article class="fd-panel flex flex-col gap-3 p-4">
            <header class="flex items-start justify-between gap-2">
              <h2 class="min-w-0 truncate font-medium">{{ goal.name }}</h2>
              @if (goal.deadline) {
                <span class="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                  до {{ formatDate(goal.deadline) }}
                </span>
              }
            </header>

            <div
              class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="percent(goal)"
              [attr.aria-label]="'Прогресс цели ' + goal.name"
            >
              <div
                class="h-full rounded-full"
                [style.width.%]="percent(goal)"
                [style.background]="goal.color"
              ></div>
            </div>

            <div class="flex items-end justify-between gap-2">
              <div>
                <p class="text-lg font-semibold tabular-nums">{{ formatMoney(goal.savedMinor) }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  из {{ formatMoney(goal.targetMinor) }}
                </p>
              </div>
              <span class="text-sm font-medium tabular-nums" [style.color]="goal.color">
                {{ percent(goal) }}%
              </span>
            </div>

            <p class="text-xs text-slate-400 dark:text-slate-500">
              {{ remaining(goal) }}
            </p>
          </article>
        } @empty {
          <div class="sm:col-span-2 xl:col-span-3">
            <fd-state-card
              title="Целей пока нет"
              message="Когда появятся накопительные цели, прогресс будет здесь"
              icon="pi pi-flag"
            />
          </div>
        }
      </div>
    }
  `,
})
export class GoalsPage implements OnInit {
  protected readonly store = inject(GoalsStore);

  protected formatMoney = formatMoney;
  protected formatDate = formatDate;

  protected percent(goal: SavingsGoal): number {
    if (goal.targetMinor <= 0) {
      return 0;
    }
    return Math.min(100, Math.round((goal.savedMinor / goal.targetMinor) * 100));
  }

  protected remaining(goal: SavingsGoal): string {
    const left = goal.targetMinor - goal.savedMinor;
    return left <= 0 ? 'Цель достигнута' : `Осталось ${formatMoney(left)}`;
  }

  protected reload(): void {
    void this.store.load();
  }

  ngOnInit(): void {
    void this.store.load();
  }
}
