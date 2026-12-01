import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatSignedMoney } from '@fd/utils';

@Component({
  selector: 'fd-money-diff',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="cssClass()">{{ text() }}</span>`,
  host: { class: 'tabular-nums' },
})
export class MoneyDiffComponent {
  readonly amountMinor = input.required<number>();
  readonly currency = input('RUB');

  protected readonly text = computed(() => formatSignedMoney(this.amountMinor(), this.currency()));
  protected readonly cssClass = computed(() =>
    this.amountMinor() > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : this.amountMinor() < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'opacity-70',
  );
}
