import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type {
  Account,
  Category,
  CreateTransactionInput,
  CreateTransferInput,
  PageMeta,
  Transaction,
  TransactionQuery,
} from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';
import { DataRefreshService } from '@fd/ui';

export const DEFAULT_QUERY: TransactionQuery = {
  page: 1,
  size: 20,
  sortDir: 'desc',
  sortBy: 'occurredAt',
};

interface TransactionsState {
  accounts: Account[];
  categories: Category[];
  items: Transaction[];
  meta: PageMeta | null;
  query: TransactionQuery;
  loading: boolean;
  mutating: boolean;
  optionsLoading: boolean;
  error: string | null;
}

const initialState: TransactionsState = {
  accounts: [],
  categories: [],
  items: [],
  meta: null,
  query: DEFAULT_QUERY,
  loading: false,
  mutating: false,
  optionsLoading: false,
  error: null,
};

export const TransactionsStore = signalStore(
  { providedIn: 'root' },
  withState<TransactionsState>(initialState),
  withComputed(({ categories }) => ({
    expenseCategories: computed(() => categories().filter((item) => item.kind === 'EXPENSE')),
    incomeCategories: computed(() => categories().filter((item) => item.kind === 'INCOME')),
  })),
  withMethods((store) => {
    const api = inject(ApiClient);
    const refresh = inject(DataRefreshService);

    async function loadOptions(): Promise<void> {
      patchState(store, { optionsLoading: true });
      try {
        const [accounts, categories] = await Promise.all([api.getAccounts(), api.getCategories()]);
        patchState(store, { accounts, categories, optionsLoading: false });
      } catch (err) {
        patchState(store, { optionsLoading: false, error: errorText(err) });
      }
    }

    async function loadTransactions(): Promise<void> {
      patchState(store, { loading: true, error: null });
      try {
        const page = await api.getTransactions(store.query());
        patchState(store, { items: page.items, meta: page.meta, loading: false });
      } catch (err) {
        patchState(store, { loading: false, error: errorText(err) });
      }
    }

    return {
      async initOptions(): Promise<void> {
        if (!store.accounts().length) {
          await loadOptions();
        }
      },
      async init(): Promise<void> {
        await Promise.all([loadOptions(), loadTransactions()]);
      },
      async setQuery(patch: Partial<TransactionQuery>): Promise<void> {
        const query: TransactionQuery = { ...store.query(), ...patch };
        if (!('page' in patch)) {
          query.page = 1;
        }
        patchState(store, { query });
        await loadTransactions();
      },
      async reload(): Promise<void> {
        await Promise.all([
          store.accounts().length ? Promise.resolve() : loadOptions(),
          loadTransactions(),
        ]);
      },
      clearError(): void {
        patchState(store, { error: null });
      },
      async createTransaction(input: CreateTransactionInput): Promise<boolean> {
        patchState(store, { mutating: true, error: null });
        try {
          await api.createTransaction(input);
          patchState(store, { mutating: false });
          refresh.bump();
          await Promise.all([loadTransactions(), loadOptions()]);
          return true;
        } catch (err) {
          patchState(store, { mutating: false, error: errorText(err) });
          return false;
        }
      },
      async createTransfer(input: CreateTransferInput): Promise<boolean> {
        patchState(store, { mutating: true, error: null });
        try {
          await api.createTransfer(input);
          patchState(store, { mutating: false });
          refresh.bump();
          await Promise.all([loadTransactions(), loadOptions()]);
          return true;
        } catch (err) {
          patchState(store, { mutating: false, error: errorText(err) });
          return false;
        }
      },
    };
  }),
);

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Не удалось загрузить данные';
}
