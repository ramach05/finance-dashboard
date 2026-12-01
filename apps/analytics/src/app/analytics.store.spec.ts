import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient } from '@fd/api-client';
import { createFakeApiClient } from '@fd/api-client/testing';
import { AnalyticsStore } from './analytics.store';

describe('AnalyticsStore', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  const calls = { cashFlow: [] as unknown[], categories: [] as unknown[] };

  function prepare(overrides: Partial<ApiClient> = {}) {
    calls.cashFlow = [];
    calls.categories = [];
    TestBed.configureTestingModule({
      providers: [
        AnalyticsStore,
        {
          provide: ApiClient,
          useValue: createFakeApiClient({
            getCashFlow: async (months: unknown) => {
              calls.cashFlow.push(months);
              return [{ month: '2026-11', incomeMinor: 100, expenseMinor: 40 }];
            },
            getNetWorth: async () => [{ month: '2026-11', balanceMinor: 100 }],
            getCategorySlices: async (from: unknown) => {
              calls.categories.push(from);
              return [
                { categoryId: 'c1', code: 'FOOD', name: 'Продукты', color: '#f97316', totalMinor: 40, count: 2, share: 100 },
              ];
            },
            ...overrides,
          }),
        },
      ],
    });
    return TestBed.inject(AnalyticsStore);
  }

  it('loads all analytics with default 12 months', async () => {
    const store = prepare();

    await store.load();

    expect(store.cashFlow()).toHaveLength(1);
    expect(store.netWorth()).toHaveLength(1);
    expect(store.categories()).toHaveLength(1);
    expect(calls.cashFlow).toEqual([12]);
    expect(store.loading()).toBe(false);
  });

  it('reloads data when range changes', async () => {
    const store = prepare();

    await store.setMonths(3);

    expect(store.months()).toBe(3);
    expect(calls.cashFlow).toEqual([3]);
  });

  it('passes period start for categories', async () => {
    const store = prepare();

    await store.setPeriod(30);

    const from = calls.categories[0] as string;
    expect(new Date(from).getTime()).toBeLessThan(Date.now());
    expect(store.categoriesFrom()).toBe(from);
  });

  it('reports load error', async () => {
    const store = prepare({
      getNetWorth: async () => {
        throw new Error('Сервер недоступен');
      },
    });

    await store.load();

    expect(store.error()).toBe('Сервер недоступен');
    expect(store.loading()).toBe(false);
  });
});
