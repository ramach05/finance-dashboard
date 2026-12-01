import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { PageHeaderComponent } from '@fd/ui';
import { ACCOUNT_TYPE_LABELS, type AccountType } from '@fd/domain-models';
import { formatMoney } from '@fd/utils';
import { TransactionsStore } from '../transactions.store';

@Component({
  selector: 'fd-accounts-page',
  standalone: true,
  imports: [PageHeaderComponent, SkeletonModule, TagModule],
  providers: [TransactionsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Счета" subtitle="Балансы по всем счетам" />

    @if (store.loading() && !store.accounts().length) {
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3" data-testid="accounts-grid">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="fd-panel p-4"><p-skeleton height="4rem" /></div>
        }
      </div>
    } @else {
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3" data-testid="accounts-grid">
        @for (account of store.accounts(); track account.id) {
          <article class="fd-panel p-4 flex flex-col gap-1">
            <header class="flex items-center justify-between gap-2">
              <h2 class="font-medium truncate">{{ account.name }}</h2>
              <p-tag [value]="label(account.type)" severity="secondary" />
            </header>
            <span class="text-2xl font-semibold tabular-nums">{{ formatMoney(account.balanceMinor, account.currency) }}</span>
          </article>
        } @empty {
          <p class="text-sm opacity-60">Счетов нет.</p>
        }
      </div>
    }
    @if (store.error()) {
      <p class="text-red-500 mt-3" data-testid="accounts-error">{{ store.error() }}</p>
    }
  `,
})
export class AccountsPage implements OnInit {
  protected readonly store = inject(TransactionsStore);

  protected formatMoney = formatMoney;

  protected label(type: AccountType): string {
    return ACCOUNT_TYPE_LABELS[type];
  }

  ngOnInit(): void {
    void this.store.init();
  }
}
