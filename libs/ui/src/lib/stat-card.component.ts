import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';

@Component({
  selector: 'fd-stat-card',
  standalone: true,
  imports: [NgClass],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fd-stat-card rounded-xl border p-4 flex flex-col gap-1" [ngClass]="toneClass()">
      <span class="text-sm opacity-70">{{ label() }}</span>
      <span class="text-2xl font-semibold tabular-nums">{{ value() }}</span>
      @if (hint()) {
        <span class="text-xs opacity-60">{{ hint() }}</span>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly tone = input<'neutral' | 'positive' | 'negative'>('neutral');

  protected readonly toneClass = computed(() =>
    this.tone() === 'positive'
      ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
      : this.tone() === 'negative'
        ? 'border-rose-500/40 text-rose-600 dark:text-rose-400'
        : 'border-surface-200 dark:border-surface-700 text-surface-900 dark:text-surface-0',
  );
}
