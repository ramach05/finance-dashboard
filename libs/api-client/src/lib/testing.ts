import { ApiClient } from './api-client';
import type { Account, Category, Overview, Page, Transaction } from '@fd/domain-models';

export const fakeUser = { id: 'u1', email: 'finance@finance.local', name: 'Фин', role: 'FINANCE' as const };

export const fakeAccounts: Account[] = [
  { id: 'a1', name: 'Основной', type: 'CURRENT', currency: 'RUB', balanceMinor: 150_000_00, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'a2', name: 'Копилка', type: 'SAVINGS', currency: 'RUB', balanceMinor: 40_000_00, createdAt: '2026-01-01T00:00:00.000Z' },
];

export const fakeCategories: Category[] = [
  { id: 'c1', code: 'FOOD', name: 'Продукты', color: '#f97316', kind: 'EXPENSE' },
  { id: 'c2', code: 'SALARY', name: 'Зарплата', color: '#22c55e', kind: 'INCOME' },
];

export function fakeTransaction(id: string, type: Transaction['type'], amountMinor: number): Transaction {
  return {
    id,
    type,
    amountMinor,
    currency: 'RUB',
    description: `Операция ${id}`,
    counterparty: null,
    occurredAt: '2026-11-10T10:00:00.000Z',
    createdAt: '2026-11-10T10:00:00.000Z',
    account: { id: 'a1', name: 'Основной', type: 'CURRENT' },
    counterAccount: null,
    category: { id: 'c1', code: 'FOOD', name: 'Продукты', color: '#f97316' },
  };
}

export const fakeOverview: Overview = {
  balanceMinor: 190_000_00,
  byCurrency: [{ currency: 'RUB', balanceMinor: 190_000_00 }],
  monthIncomeMinor: 20_000_00,
  monthExpenseMinor: 12_000_00,
  monthDeltaMinor: 8_000_00,
  categories: [{ categoryId: 'c1', code: 'FOOD', name: 'Продукты', color: '#f97316', totalMinor: 12_000_00, count: 5, share: 100 }],
};

export function fakePage(items: Transaction[]): Page<Transaction> {
  return { items, meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 } };
}

export function createFakeApiClient(stubs: Partial<ApiClient> = {}): ApiClient {
  const client = new ApiClient('/api');
  for (const [name, impl] of Object.entries(stubs)) {
    Object.defineProperty(client, name, { value: impl, configurable: true });
  }
  return client;
}
