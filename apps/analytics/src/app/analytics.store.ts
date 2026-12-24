import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import type { CashFlowPoint, CategorySlice, NetWorthPoint } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';
import { DataRefreshService } from '@fd/ui';

export type MonthRange = 3 | 6 | 12;
export type PeriodDays = 30 | 90 | 365;

const CACHE_TTL_MS = 60_000;

interface AnalyticsState {
  months: MonthRange;
  days: PeriodDays;
  categoriesFrom: string | null;
  cashFlow: CashFlowPoint[];
  netWorth: NetWorthPoint[];
  categories: CategorySlice[];
  loading: boolean;
  categoriesLoading: boolean;
  error: string | null;
  flowKey: string | null;
  flowLoadedAt: number | null;
  categoriesKey: string | null;
  categoriesLoadedAt: number | null;
  dataVersion: number;
}

const initialState: AnalyticsState = {
  months: 12,
  days: 30,
  categoriesFrom: null,
  cashFlow: [],
  netWorth: [],
  categories: [],
  loading: false,
  categoriesLoading: false,
  error: null,
  flowKey: null,
  flowLoadedAt: null,
  categoriesKey: null,
  categoriesLoadedAt: null,
  dataVersion: -1,
};

function fromDays(days: number): string {
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - days);
  return from.toISOString();
}

export const AnalyticsStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => {
    const api = inject(ApiClient);
    const refresh = inject(DataRefreshService);

    function flowFresh(force: boolean): boolean {
      const loadedAt = store.flowLoadedAt();
      return (
        !force &&
        store.flowKey() === `flow:${store.months()}` &&
        store.dataVersion() === refresh.version() &&
        loadedAt !== null &&
        Date.now() - loadedAt < CACHE_TTL_MS
      );
    }

    function categoriesFresh(force: boolean): boolean {
      const loadedAt = store.categoriesLoadedAt();
      return (
        !force &&
        store.categoriesKey() === `categories:${store.days()}` &&
        store.dataVersion() === refresh.version() &&
        loadedAt !== null &&
        Date.now() - loadedAt < CACHE_TTL_MS
      );
    }

    async function loadFlow(force = false): Promise<void> {
      if (flowFresh(force)) {
        return;
      }
      patchState(store, { loading: true, error: null });
      try {
        const months = store.months();
        const [cashFlow, netWorth] = await Promise.all([
          api.getCashFlow(months),
          api.getNetWorth(months),
        ]);
        patchState(store, {
          cashFlow,
          netWorth,
          loading: false,
          flowKey: `flow:${months}`,
          flowLoadedAt: Date.now(),
          dataVersion: refresh.version(),
        });
      } catch (err) {
        patchState(store, { loading: false, error: errorText(err) });
      }
    }

    async function loadCategories(force = false): Promise<void> {
      if (categoriesFresh(force)) {
        return;
      }
      patchState(store, { categoriesLoading: true, error: null });
      try {
        const days = store.days();
        const from = fromDays(days);
        patchState(store, { categoriesFrom: from });
        const categories = await api.getCategorySlices(from);
        patchState(store, {
          categories,
          categoriesLoading: false,
          categoriesKey: `categories:${days}`,
          categoriesLoadedAt: Date.now(),
          dataVersion: refresh.version(),
        });
      } catch (err) {
        patchState(store, { categoriesLoading: false, error: errorText(err) });
      }
    }

    return {
      async load(): Promise<void> {
        await Promise.all([loadFlow(), loadCategories()]);
      },
      async loadFlow(): Promise<void> {
        await loadFlow();
      },
      async loadCategories(): Promise<void> {
        await loadCategories();
      },
      async reload(): Promise<void> {
        await Promise.all([loadFlow(true), loadCategories(true)]);
      },
      async setMonths(months: MonthRange): Promise<void> {
        if (store.months() === months) {
          return;
        }
        patchState(store, { months });
        await loadFlow();
      },
      async setPeriod(days: PeriodDays): Promise<void> {
        if (store.days() === days && store.categoriesFrom()) {
          return;
        }
        patchState(store, { days });
        await loadCategories();
      },
    };
  }),
);

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Ошибка загрузки';
}
