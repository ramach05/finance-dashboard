import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import type { SavingsGoal } from '@fd/domain-models';
import { ApiClient } from '@fd/api-client';

interface GoalsState {
  goals: SavingsGoal[];
  loading: boolean;
  error: string | null;
}

export const GoalsStore = signalStore(
  { providedIn: 'root' },
  withState<GoalsState>({ goals: [], loading: false, error: null }),
  withMethods((store) => {
    const api = inject(ApiClient);
    return {
      async load(): Promise<void> {
        patchState(store, { loading: true, error: null });
        try {
          patchState(store, { goals: await api.getGoals(), loading: false });
        } catch (err) {
          patchState(store, { loading: false, error: err instanceof Error ? err.message : 'Ошибка загрузки' });
        }
      },
    };
  }),
);
