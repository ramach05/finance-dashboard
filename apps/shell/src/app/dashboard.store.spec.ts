import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient } from '@fd/api-client';
import { createFakeApiClient, fakeOverview, fakePage, fakeTransaction } from '@fd/api-client/testing';
import { DashboardStore } from './dashboard.store';

const stubs = {
  getOverview: async () => fakeOverview,
  getTransactions: async () => fakePage([fakeTransaction('t1', 'DEBIT', 12_300)]),
  getNetWorth: async () => [{ month: '2026-11', balanceMinor: 1_00 }],
  getCashFlow: async () => [{ month: '2026-11', incomeMinor: 10, expenseMinor: 5 }],
};

describe('DashboardStore', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  function prepare(overrides: Partial<ApiClient> = {}) {
    TestBed.configureTestingModule({
      providers: [DashboardStore, { provide: ApiClient, useValue: createFakeApiClient({ ...stubs, ...overrides }) }],
    });
    return TestBed.inject(DashboardStore);
  }

  it('loads overview, recent transactions and chart series', async () => {
    const store = prepare();

    await store.load();

    expect(store.overview()?.balanceMinor).toBe(190_000_00);
    expect(store.recent()).toHaveLength(1);
    expect(store.netWorth()).toHaveLength(1);
    expect(store.cashFlow()[0]?.incomeMinor).toBe(10);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('keeps error message when request fails', async () => {
    const store = prepare({
      getOverview: async () => {
        throw new Error('Сервер недоступен');
      },
    });

    await store.load();

    expect(store.error()).toBe('Сервер недоступен');
    expect(store.loading()).toBe(false);
    expect(store.overview()).toBeNull();
  });
});
