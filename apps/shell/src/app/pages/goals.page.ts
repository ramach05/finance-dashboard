import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ProgressBarModule } from 'primeng/progressbar';
import { SkeletonModule } from 'primeng/skeleton';
import { PageHeaderComponent } from '@fd/ui';
import { formatMoney, formatDate } from '@fd/utils';
import type { SavingsGoal } from '@fd/domain-models';
import { GoalsStore } from '../goals.store';

@Component({
  selector: 'fd-goals-page',
  standalone: true,
  imports: [ProgressBarModule, SkeletonModule, PageHeaderComponent],
  providers: [GoalsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Цели накоплений" subtitle="Прогресс по целям из накопительных счетов" />

    @if (store.loading() && !store.goals().length) {
      <div class="grid sm:grid-cols-2 gap-3">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="fd-panel p-4"><p-skeleton height="5rem" /></div>
        }
      </div>
    } @else {
      <div class="grid sm:grid-cols-2 gap-3" data-testid="goals-grid">
        @for (goal of store.goals(); track goal.id) {
          <article class="fd-panel p-4 flex flex-col gap-2">
            <header class="flex items-center justify-between">
              <h2 class="font-medium" [style.color]="goal.color">{{ goal.name }}</h2>
              @if (goal.deadline) {
                <span class="text-xs opacity-60">до {{ formatDate(goal.deadline) }}</span>
              }
            </header>
            <p-progressbar [value]="percent(goal)" [showValue]="false" [style]="{ height: '8px' }" />
            <footer class="flex justify-between text-sm">
              <span class="tabular-nums">{{ formatMoney(goal.savedMinor) }}</span>
              <span class="opacity-60 tabular-nums">цель {{ formatMoney(goal.targetMinor) }} · {{ percent(goal) }}%</span>
            </footer>
          </article>
        } @empty {
          <p class="text-sm opacity-60">Целей пока нет.</p>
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

  ngOnInit(): void {
    void this.store.load();
  }
}
