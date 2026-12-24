import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type { CashFlowPoint, NetWorthPoint, Overview, Transaction } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';
import { DataRefreshService } from '@fd/ui';

const CACHE_TTL_MS = 60_000;

interface DashboardState {
  overview: Overview | null;
  recent: Transaction[];
  netWorth: NetWorthPoint[];
  cashFlow: CashFlowPoint[];
  loading: boolean;
  error: string | null;
  loadedAt: number | null;
  dataVersion: number;
}

const initialState: DashboardState = {
  overview: null,
  recent: [],
  netWorth: [],
  cashFlow: [],
  loading: false,
  error: null,
  loadedAt: null,
  dataVersion: -1,
};

export const DashboardStore = signalStore(
  { providedIn: 'root' },
  withState<DashboardState>(initialState),
  withComputed(({ cashFlow }) => ({
    lastMonth: computed(() => cashFlow()[cashFlow().length - 1] ?? null),
  })),
  withMethods((store) => {
    const api = inject(ApiClient);
    const refresh = inject(DataRefreshService);

    return {
      async load(force = false): Promise<void> {
        const fresh =
          !force &&
          store.overview() !== null &&
          store.dataVersion() === refresh.version() &&
          store.loadedAt() !== null &&
          Date.now() - (store.loadedAt() ?? 0) < CACHE_TTL_MS;
        if (fresh) {
          return;
        }
        patchState(store, { loading: true, error: null });
        try {
          const [overview, page, netWorth, cashFlow] = await Promise.all([
            api.getOverview(),
            api.getTransactions({ page: 1, size: 8, sortDir: 'desc' }),
            api.getNetWorth(12),
            api.getCashFlow(12),
          ]);
          patchState(store, {
            overview,
            recent: page.items,
            netWorth,
            cashFlow,
            loading: false,
            loadedAt: Date.now(),
            dataVersion: refresh.version(),
          });
        } catch (err) {
          patchState(store, {
            loading: false,
            error: err instanceof Error ? err.message : 'Ошибка загрузки',
          });
        }
      },
    };
  }),
);
