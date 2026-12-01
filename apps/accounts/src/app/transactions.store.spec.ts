import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient } from '@fd/api-client';
import { createFakeApiClient, fakeAccounts, fakeCategories, fakePage, fakeTransaction } from '@fd/api-client/testing';
import { TransactionsStore } from './transactions.store';

describe('TransactionsStore', () => {
  const queries: unknown[] = [];

  beforeEach(() => {
    TestBed.resetTestingModule();
    queries.length = 0;
  });

  function prepare(overrides: Partial<ApiClient> = {}) {
    TestBed.configureTestingModule({
      providers: [
        TransactionsStore,
        {
          provide: ApiClient,
          useValue: createFakeApiClient({
            getAccounts: async () => fakeAccounts,
            getCategories: async () => fakeCategories,
            getTransactions: async (query: unknown) => {
              queries.push(query);
              return fakePage([fakeTransaction('t1', 'TRANSFER', 5_00)]);
            },
            createTransaction: async () => fakeTransaction('t2', 'DEBIT', 1_00),
            createTransfer: async () => fakeTransaction('t3', 'TRANSFER', 2_00),
            ...overrides,
          }),
        },
      ],
    });
    return TestBed.inject(TransactionsStore);
  }

  it('loads reference data and first page', async () => {
    const store = prepare();

    await store.init();

    expect(store.accounts()).toHaveLength(2);
    expect(store.categories()).toHaveLength(2);
    expect(store.items()).toHaveLength(1);
    expect(store.meta()?.total).toBe(1);
    expect(queries.at(-1)).toMatchObject({ page: 1, size: 20 });
  });

  it('resets to first page when filters change', async () => {
    const store = prepare();
    await store.setQuery({ page: 3, size: 10 });

    await store.setQuery({ type: 'DEBIT' });

    expect(queries.at(-1)).toMatchObject({ page: 1, type: 'DEBIT', size: 10 });
  });

  it('splits categories by kind', async () => {
    const store = prepare();

    await store.init();

    expect(store.expenseCategories().map((c) => c.code)).toEqual(['FOOD']);
    expect(store.incomeCategories().map((c) => c.code)).toEqual(['SALARY']);
  });

  it('creates transfer and refreshes page and accounts', async () => {
    const store = prepare();
    await store.init();
    queries.length = 0;

    const ok = await store.createTransfer({
      fromAccountId: 'a1',
      toAccountId: 'a2',
      amountMinor: 1_00,
      description: 'В копилку',
    });

    expect(ok).toBe(true);
    expect(store.mutating()).toBe(false);
    expect(queries).toHaveLength(1);
  });

  it('reports mutation error', async () => {
    const store = prepare({
      createTransaction: async () => {
        throw new Error('Недостаточно средств');
      },
    });

    const ok = await store.createTransaction({
      accountId: 'a1',
      categoryId: 'c1',
      type: 'DEBIT',
      amountMinor: 1_00,
      description: 'Хлеб',
    });

    expect(ok).toBe(false);
    expect(store.error()).toBe('Недостаточно средств');
    expect(store.mutating()).toBe(false);
  });
});
