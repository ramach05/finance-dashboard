import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type { CashFlowPoint, NetWorthPoint, Overview, Transaction } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';

interface DashboardState {
  overview: Overview | null;
  recent: Transaction[];
  netWorth: NetWorthPoint[];
  cashFlow: CashFlowPoint[];
  loading: boolean;
  error: string | null;
}

const initialState: DashboardState = {
  overview: null,
  recent: [],
  netWorth: [],
  cashFlow: [],
  loading: false,
  error: null,
};

export const DashboardStore = signalStore(
  { providedIn: 'root' },
  withState<DashboardState>(initialState),
  withComputed(({ cashFlow }) => ({
    lastMonth: computed(() => cashFlow()[cashFlow().length - 1] ?? null),
  })),
  withMethods((store) => {
    const api = inject(ApiClient);
    return {
      async load(): Promise<void> {
        patchState(store, { loading: true, error: null });
        try {
          const [overview, page, netWorth, cashFlow] = await Promise.all([
            api.getOverview(),
            api.getTransactions({ page: 1, size: 8, sortDir: 'desc' }),
            api.getNetWorth(12),
            api.getCashFlow(12),
          ]);
          patchState(store, { overview, recent: page.items, netWorth, cashFlow, loading: false });
        } catch (err) {
          patchState(store, { loading: false, error: err instanceof Error ? err.message : 'Ошибка загрузки' });
        }
      },
    };
  }),
);
