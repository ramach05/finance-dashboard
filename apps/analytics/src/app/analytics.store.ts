import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import type { CashFlowPoint, CategorySlice, NetWorthPoint } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';

export type MonthRange = 3 | 6 | 12;

interface AnalyticsState {
  months: MonthRange;
  categoriesFrom: string | null;
  cashFlow: CashFlowPoint[];
  netWorth: NetWorthPoint[];
  categories: CategorySlice[];
  loading: boolean;
  error: string | null;
}

const initialState: AnalyticsState = {
  months: 12,
  categoriesFrom: null,
  cashFlow: [],
  netWorth: [],
  categories: [],
  loading: false,
  error: null,
};

export const AnalyticsStore = signalStore(
  { providedIn: 'root' },
  withState<AnalyticsState>(initialState),
  withMethods((store) => {
    const api = inject(ApiClient);

    async function load(): Promise<void> {
      patchState(store, { loading: true, error: null });
      try {
        const months = store.months();
        const [cashFlow, netWorth, categories] = await Promise.all([
          api.getCashFlow(months),
          api.getNetWorth(months),
          api.getCategorySlices(store.categoriesFrom() ?? undefined),
        ]);
        patchState(store, { cashFlow, netWorth, categories, loading: false });
      } catch (err) {
        patchState(store, { loading: false, error: err instanceof Error ? err.message : 'Ошибка загрузки' });
      }
    }

    return {
      load,
      async setMonths(months: MonthRange): Promise<void> {
        patchState(store, { months });
        await load();
      },
      async setPeriod(days: number): Promise<void> {
        const from = new Date();
        from.setUTCDate(from.getUTCDate() - days);
        patchState(store, { categoriesFrom: from.toISOString() });
        await load();
      },
    };
  }),
);
