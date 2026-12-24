import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import {
  LoadingBarComponent,
  PageHeaderComponent,
  SectionTabsComponent,
  StateCardComponent,
} from '@fd/ui';
import { ACCOUNT_TYPE_LABELS, type AccountType } from '@fd/domain-models';
import { formatMoney } from '@fd/utils';
import { TransactionsStore } from '../transactions.store';
import { ACCOUNT_TABS } from '../sections';

@Component({
  selector: 'fd-accounts-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SectionTabsComponent,
    StateCardComponent,
    LoadingBarComponent,
    SkeletonModule,
    TagModule,
    ButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <fd-loading-bar [active]="store.optionsLoading() && store.accounts().length > 0" />
      <fd-page-header title="Счета" subtitle="Балансы по всем счетам" />

    <fd-section-tabs [tabs]="tabs" />

    @if (store.optionsLoading() && !store.accounts().length) {
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="accounts-grid" aria-hidden="true">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="fd-panel p-4"><p-skeleton height="4.5rem" /></div>
        }
      </div>
    } @else if (store.error()) {
      <fd-state-card
        title="Не удалось загрузить счета"
        [message]="store.error()"
        icon="pi pi-exclamation-triangle"
        actionLabel="Повторить"
        (action)="reload()"
      />
    } @else {
      <div class="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="accounts-grid">
        <article class="fd-panel flex flex-wrap items-end justify-between gap-2 p-4 sm:col-span-2 xl:col-span-4">
          <div class="flex flex-col gap-1">
            <span class="text-sm text-slate-500 dark:text-slate-400">Всего на счетах</span>
            <span class="text-2xl font-semibold tabular-nums">{{ formatMoney(totalBalance()) }}</span>
          </div>
          <span class="text-xs text-slate-400 dark:text-slate-500">
            Счетов: {{ store.accounts().length }}
          </span>
        </article>

        @for (account of store.accounts(); track account.id) {
          <article class="fd-panel flex flex-col gap-1 p-4">
            <h2 class="font-medium leading-snug">{{ account.name }}</h2>
            <p-tag class="self-start" [value]="label(account.type)" severity="secondary" />
            <span class="mt-1" [class]="balanceClass(account.balanceMinor)">
              {{ formatMoney(account.balanceMinor, account.currency) }}
            </span>
            <span class="text-xs text-slate-400 dark:text-slate-500">
              {{ account.balanceMinor < 0 ? 'Задолженность' : 'Доступно' }}
            </span>
          </article>
        } @empty {
          <div class="sm:col-span-2 xl:col-span-4">
            <fd-state-card
              title="Счетов пока нет"
              message="Создайте счет в финансовом кабинете, чтобы вести операции"
              icon="pi pi-wallet"
            />
          </div>
        }
      </div>
    }
    </div>
  `,
})
export class AccountsPage implements OnInit {
  protected readonly store = inject(TransactionsStore);
  protected readonly tabs = ACCOUNT_TABS;

  protected readonly totalBalance = computed(() =>
    this.store.accounts().reduce((sum, account) => sum + account.balanceMinor, 0),
  );

  protected formatMoney = formatMoney;

  protected label(type: AccountType): string {
    return ACCOUNT_TYPE_LABELS[type];
  }

  protected balanceClass(minor: number): string {
    return `text-2xl font-semibold tabular-nums ${minor < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`;
  }

  protected reload(): void {
    void this.store.initOptions();
  }

  ngOnInit(): void {
    void this.store.initOptions();
  }
}
