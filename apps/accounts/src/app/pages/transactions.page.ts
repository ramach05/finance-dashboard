import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SkeletonModule } from 'primeng/skeleton';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { PageHeaderComponent, MoneyDiffComponent } from '@fd/ui';
import { TRANSACTION_TYPE_LABELS, type TransactionQuery } from '@fd/domain-models';
import { AuthStore } from '@fd/api-client';
import { formatDate } from '@fd/utils';
import { TransactionsStore } from '../transactions.store';
import { TransactionFormComponent } from '../transaction-form.component';
import { TransferFormComponent } from '../transfer-form.component';

@Component({
  selector: 'fd-transactions-page',
  standalone: true,
  imports: [
    FormsModule,
    TableModule,
    PaginatorModule,
    SelectModule,
    ButtonModule,
    SkeletonModule,
    DialogModule,
    PageHeaderComponent,
    MoneyDiffComponent,
    TransactionFormComponent,
    TransferFormComponent,
  ],
  providers: [TransactionsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Операции" [subtitle]="subtitle()">
      @if (auth.isFinance()) {
        <p-button label="Перевод" icon="pi pi-arrow-right-arrow-left" severity="secondary" outlined (onClick)="transferOpen.set(true)" data-testid="open-transfer" />
        <p-button label="Добавить операцию" icon="pi pi-plus" (onClick)="addOpen.set(true)" data-testid="open-add" />
      }
    </fd-page-header>

    <section class="fd-panel p-3 mb-3 flex flex-wrap items-end gap-2" aria-label="Фильтры">
      <p-select
        [options]="typeOptions"
        optionLabel="label"
        optionValue="value"
        [ngModel]="store.query().type ?? null"
        (ngModelChange)="setType($event)"
        placeholder="Все типы"
        class="w-40"
        aria-label="Тип операции"
        data-testid="filter-type"
      />
      <p-select
        [options]="store.accounts()"
        optionLabel="name"
        optionValue="id"
        [ngModel]="store.query().accountId ?? null"
        (ngModelChange)="setAccount($event)"
        placeholder="Все счета"
        class="w-48"
        aria-label="Счет"
        data-testid="filter-account"
      />
      <p-select
        [options]="store.categories()"
        optionLabel="name"
        optionValue="id"
        [ngModel]="store.query().categoryId ?? null"
        (ngModelChange)="setCategory($event)"
        placeholder="Все категории"
        class="w-48"
        aria-label="Категория"
        data-testid="filter-category"
      />
      @if (hasFilters()) {
      <p-button
        label="Сбросить"
        icon="pi pi-filter-slash"
        text
        severity="secondary"
        (onClick)="resetFilters()"
        data-testid="filter-reset"
      />
      }
    </section>

    @if (store.error()) {
      <p class="text-red-500 mb-3" data-testid="transactions-error">{{ store.error() }}</p>
    }

    <section class="fd-panel overflow-x-auto" data-testid="transactions-table">
      <p-table
        [value]="store.items()"
        [loading]="store.loading()"
        [paginator]="false"
        styleClass="w-full text-sm"
      >
        <ng-template pTemplate="header">
          <tr class="text-left">
            <th class="p-3 font-medium">
              <button type="button" class="inline-flex items-center gap-1" (click)="toggleSort('occurredAt')" data-testid="sort-date">
                Дата @if (sortIcon('occurredAt')) {
                  <i class="pi text-xs" [class]="sortIcon('occurredAt')"></i>
                }
              </button>
            </th>
            <th class="p-3 font-medium">Описание</th>
            <th class="p-3 font-medium hidden md:table-cell">Счет</th>
            <th class="p-3 font-medium hidden lg:table-cell">Категория</th>
            <th class="p-3 font-medium text-right">
              <button type="button" class="inline-flex items-center gap-1" (click)="toggleSort('amount')" data-testid="sort-amount">
                Сумма @if (sortIcon('amount')) {
                  <i class="pi text-xs" [class]="sortIcon('amount')"></i>
                }
              </button>
            </th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-tx>
          <tr class="border-t border-surface-200 dark:border-surface-800">
            <td class="p-3 whitespace-nowrap">{{ formatDate(tx.occurredAt) }}</td>
            <td class="p-3">
              {{ tx.description }}
              @if (tx.counterparty) {
                <span class="opacity-60"> · {{ tx.counterparty }}</span>
              }
              @if (tx.type === 'TRANSFER' && tx.counterAccount) {
                <span class="opacity-60"> → {{ tx.counterAccount.name }}</span>
              }
            </td>
            <td class="p-3 hidden md:table-cell">{{ tx.account.name }}</td>
            <td class="p-3 hidden lg:table-cell">{{ tx.category?.name ?? 'Перевод' }}</td>
            <td class="p-3 text-right"><fd-money-diff [amountMinor]="signed(tx)" /></td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="5" class="p-6 text-center opacity-60">
              @if (store.loading()) {
                <p-skeleton height="1rem" />
              } @else {
                Операций не найдено
              }
            </td>
          </tr>
        </ng-template>
      </p-table>
      <p-paginator
        [first]="first()"
        [rows]="store.query().size ?? 20"
        [totalRecords]="store.meta()?.total ?? 0"
        [rowsPerPageOptions]="[10, 20, 50]"
        (onPageChange)="onPage($event)"
      />
    </section>

    @if (addOpen()) {
      <p-dialog header="Добавление операции" [visible]="true" [modal]="true" [style]="{ width: '32rem' }" (visibleChange)="addOpen.set(false)">
        <fd-transaction-form (saved)="onSaved()" (dismissed)="addOpen.set(false)" />
      </p-dialog>
    }
    @if (transferOpen()) {
      <p-dialog header="Перевод между счетами" [visible]="true" [modal]="true" [style]="{ width: '32rem' }" (visibleChange)="transferOpen.set(false)">
        <fd-transfer-form (saved)="onSaved()" (dismissed)="transferOpen.set(false)" />
      </p-dialog>
    }
  `,
})
export class TransactionsPage implements OnInit {
  protected readonly store = inject(TransactionsStore);
  protected readonly auth = inject(AuthStore);

  protected readonly addOpen = signal(false);
  protected readonly transferOpen = signal(false);

  protected readonly typeOptions = Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => ({ value, label }));

  protected readonly first = computed(() => ((this.store.query().page ?? 1) - 1) * (this.store.query().size ?? 20));

  protected readonly hasFilters = computed(() => {
    const q = this.store.query();
    return Boolean(q.type || q.accountId || q.categoryId || q.search);
  });

  protected readonly subtitle = computed(() => {
    const total = this.store.meta()?.total ?? 0;
    return `Всего операций: ${total}`;
  });

  protected formatDate = formatDate;

  protected signed(tx: { type: 'DEBIT' | 'CREDIT' | 'TRANSFER'; amountMinor: number }): number {
    if (tx.type === 'CREDIT') {
      return tx.amountMinor;
    }
    return tx.type === 'DEBIT' ? -tx.amountMinor : 0;
  }

  protected setType(type: string | null): void {
    void this.store.setQuery({ type: (type ?? undefined) as TransactionQuery['type'] });
  }

  protected setAccount(id: string | null): void {
    void this.store.setQuery({ accountId: id ?? undefined });
  }

  protected setCategory(id: string | null): void {
    void this.store.setQuery({ categoryId: id ?? undefined });
  }

  protected resetFilters(): void {
    void this.store.setQuery({ type: undefined, accountId: undefined, categoryId: undefined, search: undefined });
  }

  protected toggleSort(field: 'occurredAt' | 'amount'): void {
    const q = this.store.query();
    const dir = q.sortBy === field && q.sortDir === 'desc' ? 'asc' : 'desc';
    void this.store.setQuery({ sortBy: field, sortDir: dir });
  }

  protected sortIcon(field: 'occurredAt' | 'amount'): string {
    const q = this.store.query();
    if (q.sortBy !== field) {
      return '';
    }
    return q.sortDir === 'desc' ? 'pi-arrow-down' : 'pi-arrow-up';
  }

  protected onPage(event: PaginatorState): void {
    const page = Math.floor((event.first ?? 0) / (event.rows ?? 20)) + 1;
    void this.store.setQuery({ page, size: event.rows ?? 20 });
  }

  protected async onSaved(): Promise<void> {
    this.addOpen.set(false);
    this.transferOpen.set(false);
    await this.store.reload();
  }

  ngOnInit(): void {
    void this.store.init();
  }
}
