import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { LoadingBarComponent, PageHeaderComponent, MoneyDiffComponent, SectionTabsComponent } from '@fd/ui';
import { TRANSACTION_TYPE_LABELS, type TransactionQuery } from '@fd/domain-models';
import { AuthStore } from '@fd/api-client';
import { formatDate } from '@fd/utils';
import { TransactionsStore, DEFAULT_QUERY } from '../transactions.store';
import { TransactionFormComponent } from '../transaction-form.component';
import { TransferFormComponent } from '../transfer-form.component';
import { ACCOUNT_TABS } from '../sections';

type SortField = 'occurredAt' | 'amount';

@Component({
  selector: 'fd-transactions-page',
  standalone: true,
  imports: [
    FormsModule,
    PaginatorModule,
    SelectModule,
    ButtonModule,
    SkeletonModule,
    DialogModule,
    InputTextModule,
    PageHeaderComponent,
    MoneyDiffComponent,
    SectionTabsComponent,
    LoadingBarComponent,
    TransactionFormComponent,
    TransferFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fd-page-header title="Операции" [subtitle]="subtitle()">
      @if (auth.isFinance()) {
        <p-button
          label="Перевод"
          icon="pi pi-arrow-right-arrow-left"
          severity="secondary"
          outlined
          (onClick)="openTransfer()"
          data-testid="open-transfer"
        />
        <p-button label="Добавить операцию" icon="pi pi-plus" (onClick)="openAdd()" data-testid="open-add" />
      }
    </fd-page-header>

    <fd-section-tabs [tabs]="tabs" />

    <section class="fd-panel mb-3 p-3" aria-label="Фильтры">
      <div class="flex flex-wrap items-center gap-2">
        <input
          type="search"
          pInputText
          class="w-full sm:w-64"
          placeholder="Поиск по описанию"
          aria-label="Поиск по описанию"
          [ngModel]="searchInput()"
          (ngModelChange)="onSearch($event)"
          data-testid="filter-search"
        />
        <p-select
          [options]="typeOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="store.query().type ?? null"
          (ngModelChange)="setType($event)"
          placeholder="Все типы"
          ariaLabel="Тип операции"
          [style]="{ width: '10.5rem' }"
          data-testid="filter-type"
        />
        <p-select
          [options]="store.accounts()"
          optionLabel="name"
          optionValue="id"
          [ngModel]="store.query().accountId ?? null"
          (ngModelChange)="setAccount($event)"
          placeholder="Все счета"
          ariaLabel="Счет"
          [style]="{ width: '11.5rem' }"
          data-testid="filter-account"
        />
        <p-select
          [options]="store.categories()"
          optionLabel="name"
          optionValue="id"
          [ngModel]="store.query().categoryId ?? null"
          (ngModelChange)="setCategory($event)"
          placeholder="Все категории"
          ariaLabel="Категория"
          [style]="{ width: '11.5rem' }"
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
      </div>
    </section>

    @if (store.error()) {
      <div
        class="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        role="alert"
      >
        <span data-testid="transactions-error">{{ store.error() }}</span>
        <button type="button" class="font-medium underline" (click)="reload()">Повторить</button>
      </div>
    }

    <section
      class="fd-panel relative overflow-hidden"
      data-testid="transactions-table"
      [attr.aria-busy]="store.loading()"
    >
      <fd-loading-bar [active]="store.loading() && store.items().length > 0" />
      @if (store.loading() && !store.items().length) {
        <div class="flex flex-col gap-2 p-4" aria-hidden="true">
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <p-skeleton height="2.5rem" />
          }
        </div>
      } @else if (!store.items().length) {
        <div class="flex flex-col items-center gap-2 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          <i class="pi pi-search text-xl" aria-hidden="true"></i>
          <p>Операций не найдено</p>
          @if (hasFilters()) {
            <p-button
              label="Сбросить фильтры"
              severity="secondary"
              text
              size="small"
              (onClick)="resetFilters()"
            />
          }
        </div>
      } @else {
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-sm">
            <caption class="sr-only">
              Список операций с сортировкой по дате и сумме
            </caption>
            <thead>
              <tr
                class="border-b border-surface-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-surface-800"
              >
                <th scope="col" class="px-3 py-2 font-medium" [attr.aria-sort]="ariaSort('occurredAt')">
                  <button type="button" class="inline-flex items-center gap-1 hover:text-slate-600 dark:hover:text-slate-200" (click)="toggleSort('occurredAt')" data-testid="sort-date">
                    Дата
                    @if (sortIcon('occurredAt')) {
                      <i class="pi text-xs" [class]="sortIcon('occurredAt')" aria-hidden="true"></i>
                    }
                  </button>
                </th>
                <th scope="col" class="px-3 py-2 font-medium">Описание</th>
                <th scope="col" class="hidden px-3 py-2 font-medium xl:table-cell">Счет</th>
                <th scope="col" class="hidden px-3 py-2 font-medium xl:table-cell">Категория</th>
                <th scope="col" class="px-3 py-2 text-right font-medium" [attr.aria-sort]="ariaSort('amount')">
                  <button type="button" class="inline-flex items-center gap-1 hover:text-slate-600 dark:hover:text-slate-200" (click)="toggleSort('amount')" data-testid="sort-amount">
                    Сумма
                    @if (sortIcon('amount')) {
                      <i class="pi text-xs" [class]="sortIcon('amount')" aria-hidden="true"></i>
                    }
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (tx of store.items(); track tx.id) {
                <tr class="border-b border-surface-100 last:border-0 dark:border-surface-800/60">
                  <td class="whitespace-nowrap px-3 py-2.5 text-slate-500 dark:text-slate-400">
                    {{ formatDate(tx.occurredAt) }}
                  </td>
                  <td class="px-3 py-2.5">
                    {{ tx.description }}
                    @if (tx.counterparty) {
                      <span class="text-slate-400 dark:text-slate-500"> · {{ tx.counterparty }}</span>
                    }
                    @if (tx.type === 'TRANSFER' && tx.counterAccount) {
                      <span class="text-slate-400 dark:text-slate-500"> → {{ tx.counterAccount.name }}</span>
                    }
                  </td>
                  <td class="hidden px-3 py-2.5 xl:table-cell">{{ tx.account.name }}</td>
                  <td class="hidden px-3 py-2.5 xl:table-cell">{{ tx.category?.name ?? 'Перевод' }}</td>
                  <td class="px-3 py-2.5 text-right">
                    @if (tx.type === 'TRANSFER') {
                      <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Перевод</span>
                    } @else {
                      <fd-money-diff [amountMinor]="signed(tx)" />
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <ul class="divide-y divide-surface-100 md:hidden dark:divide-surface-800/60">
          @for (tx of store.items(); track tx.id) {
            <li class="flex items-start justify-between gap-3 p-4">
              <div class="min-w-0">
                <p class="truncate font-medium">{{ tx.description }}</p>
                <p class="mt-0.5 flex flex-wrap gap-x-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{{ formatDate(tx.occurredAt) }}</span>
                  <span>· {{ tx.account.name }}</span>
                  @if (tx.category) {
                    <span>· {{ tx.category.name }}</span>
                  }
                </p>
                @if (tx.counterparty) {
                  <p class="truncate text-xs text-slate-400 dark:text-slate-500">{{ tx.counterparty }}</p>
                }
              </div>
              @if (tx.type === 'TRANSFER') {
                <span class="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">Перевод</span>
              } @else {
                <fd-money-diff [amountMinor]="signed(tx)" />
              }
            </li>
          }
        </ul>
      }

      @if ((store.meta()?.total ?? 0) > 0) {
        <p-paginator
          [first]="first()"
          [rows]="store.query().size ?? 20"
          [totalRecords]="store.meta()?.total ?? 0"
          [rowsPerPageOptions]="[10, 20, 50]"
          [showCurrentPageReport]="true"
          currentPageReportTemplate="Стр. {currentPage} из {totalPages}"
          (onPageChange)="onPage($event)"
        />
      }
    </section>

    @if (addOpen()) {
      <p-dialog
        header="Добавление операции"
        [visible]="true"
        [modal]="true"
        [draggable]="false"
        [resizable]="false"
        [style]="{ width: '32rem' }"
        [breakpoints]="{ '640px': '92vw' }"
        (visibleChange)="addOpen.set(false)"
      >
        <fd-transaction-form (saved)="onSaved('Операция добавлена')" (dismissed)="addOpen.set(false)" />
      </p-dialog>
    }
    @if (transferOpen()) {
      <p-dialog
        header="Перевод между счетами"
        [visible]="true"
        [modal]="true"
        [draggable]="false"
        [resizable]="false"
        [style]="{ width: '32rem' }"
        [breakpoints]="{ '640px': '92vw' }"
        (visibleChange)="transferOpen.set(false)"
      >
        <fd-transfer-form (saved)="onSaved('Перевод выполнен')" (dismissed)="transferOpen.set(false)" />
      </p-dialog>
    }
  `,
})
export class TransactionsPage implements OnInit {
  protected readonly store = inject(TransactionsStore);
  protected readonly auth = inject(AuthStore);
  protected readonly tabs = ACCOUNT_TABS;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly addOpen = signal(false);
  protected readonly transferOpen = signal(false);
  protected readonly searchInput = signal('');

  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly typeOptions = Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => ({ value, label }));

  protected readonly first = computed(() => ((this.store.query().page ?? 1) - 1) * (this.store.query().size ?? 20));

  protected readonly hasFilters = computed(() => {
    const query = this.store.query();
    return Boolean(query.type || query.accountId || query.categoryId || query.search);
  });

  protected readonly subtitle = computed(() => {
    const total = this.store.meta()?.total ?? 0;
    return `Всего операций: ${total}`;
  });

  protected formatDate = formatDate;

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = this.parseQuery(params);
      if (next.search !== this.store.query().search) {
        this.searchInput.set(next.search ?? '');
      }
      void this.store.setQuery(next);
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
  }

  ngOnInit(): void {
    void this.store.initOptions();
  }

  protected signed(tx: { type: 'DEBIT' | 'CREDIT' | 'TRANSFER'; amountMinor: number }): number {
    if (tx.type === 'CREDIT') {
      return tx.amountMinor;
    }
    return tx.type === 'DEBIT' ? -tx.amountMinor : 0;
  }

  protected openAdd(): void {
    this.store.clearError();
    this.addOpen.set(true);
  }

  protected openTransfer(): void {
    this.store.clearError();
    this.transferOpen.set(true);
  }

  protected onSearch(value: string): void {
    this.searchInput.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyQuery({ search: value.trim() || undefined }), 350);
  }

  protected setType(type: string | null): void {
    this.applyQuery({ type: (type ?? undefined) as TransactionQuery['type'] });
  }

  protected setAccount(id: string | null): void {
    this.applyQuery({ accountId: id ?? undefined });
  }

  protected setCategory(id: string | null): void {
    this.applyQuery({ categoryId: id ?? undefined });
  }

  protected resetFilters(): void {
    this.searchInput.set('');
    this.applyQuery({ type: undefined, accountId: undefined, categoryId: undefined, search: undefined });
  }

  protected toggleSort(field: SortField): void {
    const query = this.store.query();
    const sortDir = query.sortBy === field && query.sortDir === 'desc' ? 'asc' : 'desc';
    this.applyQuery({ sortBy: field, sortDir });
  }

  protected sortIcon(field: SortField): string {
    const query = this.store.query();
    if (query.sortBy !== field) {
      return '';
    }
    return query.sortDir === 'desc' ? 'pi-arrow-down' : 'pi-arrow-up';
  }

  protected ariaSort(field: SortField): 'ascending' | 'descending' | null {
    const query = this.store.query();
    if (query.sortBy !== field) {
      return null;
    }
    return query.sortDir === 'desc' ? 'descending' : 'ascending';
  }

  protected onPage(event: PaginatorState): void {
    const page = Math.floor((event.first ?? 0) / (event.rows ?? 20)) + 1;
    this.applyQuery({ page, size: event.rows ?? 20 });
  }

  protected reload(): void {
    void this.store.reload();
  }

  protected onSaved(message: string): void {
    this.addOpen.set(false);
    this.transferOpen.set(false);
    this.messages.add({ severity: 'success', summary: message, life: 2500 });
  }

  private applyQuery(patch: Partial<TransactionQuery>): void {
    const next: TransactionQuery = { ...this.store.query(), ...patch };
    if (!('page' in patch)) {
      next.page = 1;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: this.toParams(next),
      replaceUrl: true,
    });
  }

  private parseQuery(params: ParamMap): TransactionQuery {
    const number = (key: string, fallback: number): number => {
      const value = Number(params.get(key));
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    const type = params.get('type');
    const sortBy = params.get('sortBy');
    return {
      page: number('page', 1),
      size: number('size', 20),
      sortBy: sortBy === 'amount' ? 'amount' : 'occurredAt',
      sortDir: params.get('sortDir') === 'asc' ? 'asc' : 'desc',
      type: type === 'DEBIT' || type === 'CREDIT' || type === 'TRANSFER' ? type : undefined,
      accountId: params.get('accountId') ?? undefined,
      categoryId: params.get('categoryId') ?? undefined,
      search: params.get('search') ?? undefined,
    };
  }

  private toParams(query: TransactionQuery): Record<string, string | number> {
    const params: Record<string, string | number> = {};
    if ((query.page ?? 1) > 1) params['page'] = query.page ?? 1;
    if ((query.size ?? DEFAULT_QUERY.size) !== DEFAULT_QUERY.size) params['size'] = query.size ?? 20;
    if (query.sortBy && query.sortBy !== DEFAULT_QUERY.sortBy) params['sortBy'] = query.sortBy;
    if (query.sortDir && query.sortDir !== DEFAULT_QUERY.sortDir) params['sortDir'] = query.sortDir;
    if (query.type) params['type'] = query.type;
    if (query.accountId) params['accountId'] = query.accountId;
    if (query.categoryId) params['categoryId'] = query.categoryId;
    if (query.search) params['search'] = query.search;
    return params;
  }
}
