import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient } from '@fd/api-client';
import { createFakeApiClient } from '@fd/api-client/testing';
import { GoalsStore } from './goals.store';

describe('GoalsStore', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  function prepare(stubs: Parameters<typeof createFakeApiClient>[0] = {}) {
    TestBed.configureTestingModule({
      providers: [GoalsStore, { provide: ApiClient, useValue: createFakeApiClient(stubs) }],
    });
    return TestBed.inject(GoalsStore);
  }

  it('loads goals', async () => {
    const store = prepare({
      getGoals: async () => [
        { id: 'g1', name: 'Отпуск', targetMinor: 300_000_00, savedMinor: 90_000_00, color: '#0ea5e9', deadline: null },
      ],
    });

    await store.load();

    expect(store.goals()).toHaveLength(1);
    expect(store.goals()[0]?.name).toBe('Отпуск');
    expect(store.loading()).toBe(false);
  });

  it('reports load error', async () => {
    const store = prepare({
      getGoals: async () => {
        throw new Error('Нет соединения');
      },
    });

    await store.load();

    expect(store.error()).toBe('Нет соединения');
    expect(store.goals()).toEqual([]);
  });
});
