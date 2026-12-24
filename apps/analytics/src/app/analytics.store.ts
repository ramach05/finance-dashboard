import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import type { CashFlowPoint, CategorySlice, NetWorthPoint } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';

export type MonthRange = 3 | 6 | 12;
export type PeriodDays = 30 | 90 | 365;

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
};

function fromDays(days: number): string {
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - days);
  return from.toISOString();
}

export const AnalyticsStore = signalStore(
  { providedIn: 'root' },
  withState<AnalyticsState>(initialState),
  withMethods((store) => {
    const api = inject(ApiClient);

    async function loadFlow(): Promise<void> {
      patchState(store, { loading: true, error: null });
      try {
        const months = store.months();
        const [cashFlow, netWorth] = await Promise.all([
          api.getCashFlow(months),
          api.getNetWorth(months),
        ]);
        patchState(store, { cashFlow, netWorth, loading: false });
      } catch (err) {
        patchState(store, { loading: false, error: errorText(err) });
      }
    }

    async function loadCategories(): Promise<void> {
      patchState(store, { categoriesLoading: true, error: null });
      try {
        const from = fromDays(store.days());
        patchState(store, { categoriesFrom: from });
        const categories = await api.getCategorySlices(from);
        patchState(store, { categories, categoriesLoading: false });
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
        await Promise.all([loadFlow(), loadCategories()]);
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
