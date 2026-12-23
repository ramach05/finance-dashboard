import { EnvironmentProviders, Injectable, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import type {
  Account,
  AuthTokens,
  Category,
  CategorySlice,
  CashFlowPoint,
  CreateTransferInput,
  CreateTransactionInput,
  NetWorthPoint,
  Overview,
  Page,
  PublicUser,
  SavingsGoal,
  Transaction,
  TransactionQuery,
} from '@fd/domain-models';
import { ApiError } from './api-error';
import { demoResponse, isDemoMode } from './demo-api';
import { SessionStore } from './session';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => '/api',
});

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

@Injectable({
  providedIn: 'root',
  useFactory: () => new ApiClient(inject(API_BASE_URL)),
})
export class ApiClient {
  readonly baseUrl: string;

  private readonly session = new SessionStore();
  private refreshInFlight: Promise<AuthTokens | null> | null = null;

  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl;
  }

  get tokens(): { access: string | null; user: PublicUser | null } {
    return { access: this.session.access(), user: this.session.user() };
  }

  clearSession(): void {
    this.session.clear();
  }

  async login(email: string, password: string): Promise<AuthTokens> {
    const tokens = await this.rawRequest<AuthTokens>('POST', '/auth/login', { body: { email, password } });
    this.session.saveTokens(tokens);
    return tokens;
  }

  async logout(): Promise<void> {
    const refreshToken = this.session.refresh();
    if (refreshToken) {
      try {
        await this.rawRequest<void>('POST', '/auth/logout', { body: { refreshToken }, skipAuth: true });
      } catch {
        /* best-effort revocation */
      }
    }
    this.session.clear();
  }

  async restore(): Promise<PublicUser | null> {
    const access = this.session.access();
    const user = this.session.user();
    if (!access || !user) {
      return null;
    }
    try {
      return await this.request<PublicUser>('GET', '/auth/me');
    } catch {
      return null;
    }
  }

  getOverview(): Promise<Overview> {
    return this.request<Overview>('GET', '/analytics/overview');
  }

  getCashFlow(months: number): Promise<CashFlowPoint[]> {
    return this.request<CashFlowPoint[]>('GET', '/analytics/cash-flow', { query: { months } });
  }

  getCategorySlices(from?: string, to?: string): Promise<CategorySlice[]> {
    return this.request<CategorySlice[]>('GET', '/analytics/categories', { query: { from, to } });
  }

  getNetWorth(months: number): Promise<NetWorthPoint[]> {
    return this.request<NetWorthPoint[]>('GET', '/analytics/net-worth', { query: { months } });
  }

  getAccounts(): Promise<Account[]> {
    return this.request<Account[]>('GET', '/accounts');
  }

  getCategories(): Promise<Category[]> {
    return this.request<Category[]>('GET', '/categories');
  }

  getTransactions(query: TransactionQuery): Promise<Page<Transaction>> {
    return this.request<Page<Transaction>>('GET', '/transactions', { query: { ...query } });
  }

  createTransaction(input: CreateTransactionInput): Promise<Transaction> {
    return this.request<Transaction>('POST', '/transactions', { body: input });
  }

  createTransfer(input: CreateTransferInput): Promise<Transaction> {
    return this.request<Transaction>('POST', '/transfers', { body: input });
  }

  getGoals(): Promise<SavingsGoal[]> {
    return this.request<SavingsGoal[]>('GET', '/goals');
  }

  async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    try {
      return await this.rawRequest<T>(method, path, opts);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && !opts.skipRefresh && !this.isAuthPath(path)) {
        const renewed = await this.refreshOnce();
        if (renewed) {
          return this.rawRequest<T>(method, path, { ...opts, skipRefresh: true });
        }
      }
      throw err;
    }
  }

  private async refreshOnce(): Promise<AuthTokens | null> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.doRefresh().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async doRefresh(): Promise<AuthTokens | null> {
    const refreshToken = this.session.refresh();
    if (!refreshToken) {
      this.session.clear();
      return null;
    }
    try {
      const tokens = await this.rawRequest<AuthTokens>('POST', '/auth/refresh', {
        body: { refreshToken },
        skipAuth: true,
      });
      this.session.saveTokens(tokens);
      return tokens;
    } catch {
      this.session.clear();
      return null;
    }
  }

  private isAuthPath(path: string): boolean {
    return path.startsWith('/auth/');
  }

  private async rawRequest<T>(method: string, path: string, opts: RequestOptions): Promise<T> {
    if (isDemoMode()) {
      return demoResponse<T>(method, path, opts.query, opts.body);
    }

    const url = new URL(`${this.baseUrl}${path}`, this.resolveOrigin());
    if (opts.query) {
      for (const [key, value] of Object.entries(opts.query)) {
        if (value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!opts.skipAuth) {
      const access = this.session.access();
      if (access) {
        headers['Authorization'] = `Bearer ${access}`;
      }
    }
    const response = await fetch(url.toString(), {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });

    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message = extractMessage(payload) ?? `Запрос завершился с кодом ${response.status}`;
      throw new ApiError(response.status, message, payload);
    }
    return payload as T;
  }

  private resolveOrigin(): string {
    return typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  }
}

function extractMessage(payload: unknown): string | null {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message: unknown }).message;
    if (typeof message === 'string') {
      return message;
    }
    if (Array.isArray(message)) {
      return message.join('; ');
    }
  }
  return null;
}

export function provideApiClient(options?: { baseUrl?: string }): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: ApiClient,
      useFactory: () => new ApiClient(options?.baseUrl ?? inject(API_BASE_URL)),
    },
  ]);
}
