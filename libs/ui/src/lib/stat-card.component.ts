import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'fd-stat-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fd-stat-card fd-panel flex flex-col gap-1 p-4">
      <span class="text-sm text-slate-500 dark:text-slate-400">{{ label() }}</span>
      <span class="text-xl font-semibold tabular-nums sm:text-2xl" [class]="toneClass()">{{ value() }}</span>
      @if (hint()) {
        <span class="text-xs text-slate-400 dark:text-slate-500">{{ hint() }}</span>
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
      ? 'text-emerald-600 dark:text-emerald-400'
      : this.tone() === 'negative'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-900 dark:text-white',
  );
}
