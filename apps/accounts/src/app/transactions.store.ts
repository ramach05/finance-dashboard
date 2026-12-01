import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type { Account, Category, CreateTransactionInput, CreateTransferInput, PageMeta, Transaction, TransactionQuery } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';

interface TransactionsState {
  accounts: Account[];
  categories: Category[];
  items: Transaction[];
  meta: PageMeta | null;
  query: TransactionQuery;
  loading: boolean;
  mutating: boolean;
  error: string | null;
}

const initialState: TransactionsState = {
  accounts: [],
  categories: [],
  items: [],
  meta: null,
  query: { page: 1, size: 20, sortDir: 'desc', sortBy: 'occurredAt' },
  loading: false,
  mutating: false,
  error: null,
};

export const TransactionsStore = signalStore(
  { providedIn: 'root' },
  withState<TransactionsState>(initialState),
  withComputed(({ categories }) => ({
    expenseCategories: computed(() => categories().filter((c) => c.kind === 'EXPENSE')),
    incomeCategories: computed(() => categories().filter((c) => c.kind === 'INCOME')),
  })),
  withMethods((store) => {
    const api = inject(ApiClient);

    async function reload(): Promise<void> {
      patchState(store, { loading: true, error: null });
      try {
        const page = await api.getTransactions(store.query());
        patchState(store, { items: page.items, meta: page.meta, loading: false });
      } catch (err) {
        patchState(store, { loading: false, error: err instanceof Error ? err.message : 'Ошибка загрузки' });
      }
    }

    async function refreshAccounts(): Promise<void> {
      patchState(store, { accounts: await api.getAccounts() });
    }

    return {
      async init(): Promise<void> {
        try {
          const [accounts, categories] = await Promise.all([api.getAccounts(), api.getCategories()]);
          patchState(store, { accounts, categories });
        } catch (err) {
          patchState(store, { error: err instanceof Error ? err.message : 'Ошибка загрузки' });
        }
        await reload();
      },
      async setQuery(patch: Partial<TransactionQuery>): Promise<void> {
        const query: TransactionQuery = { ...store.query(), ...patch };
        if (!('page' in patch)) {
          query.page = 1;
        }
        patchState(store, { query });
        await reload();
      },
      async reload(): Promise<void> {
        await reload();
      },
      async createTransaction(input: CreateTransactionInput): Promise<boolean> {
        patchState(store, { mutating: true });
        try {
          await api.createTransaction(input);
          patchState(store, { mutating: false });
          await Promise.all([reload(), refreshAccounts()]);
          return true;
        } catch (err) {
          patchState(store, { mutating: false, error: err instanceof Error ? err.message : 'Не удалось сохранить' });
          return false;
        }
      },
      async createTransfer(input: CreateTransferInput): Promise<boolean> {
        patchState(store, { mutating: true });
        try {
          await api.createTransfer(input);
          patchState(store, { mutating: false });
          await Promise.all([reload(), refreshAccounts()]);
          return true;
        } catch (err) {
          patchState(store, { mutating: false, error: err instanceof Error ? err.message : 'Не удалось перевести' });
          return false;
        }
      },
    };
  }),
);
