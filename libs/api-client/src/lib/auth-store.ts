import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type { PublicUser } from '@fd/domain-models';
import { ApiClient } from './api-client';

export type AuthStatus = 'anon' | 'loading' | 'authed';

export interface AuthState {
  status: AuthStatus;
  user: PublicUser | null;
  error: string | null;
}

const initialState: AuthState = { status: 'anon', user: null, error: null };

export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState<AuthState>(initialState),
  withComputed(({ status, user }) => ({
    isAuthed: computed(() => status() === 'authed'),
    isFinance: computed(() => user()?.role === 'FINANCE'),
  })),
  withMethods((store) => {
    const api = inject(ApiClient);
    return {
      async login(email: string, password: string): Promise<boolean> {
        patchState(store, { status: 'loading', error: null });
        try {
          const tokens = await api.login(email, password);
          patchState(store, { status: 'authed', user: tokens.user, error: null });
          return true;
        } catch (err) {
          patchState(store, { status: 'anon', user: null, error: errorMessage(err) });
          return false;
        }
      },
      async restore(): Promise<void> {
        const user = await api.restore();
        patchState(store, user ? { status: 'authed', user } : { ...initialState });
      },
      async logout(): Promise<void> {
        await api.logout();
        patchState(store, { ...initialState });
      },
    };
  }),
);

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return 'Не удалось войти';
}
