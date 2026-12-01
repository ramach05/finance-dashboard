export type Role = 'VIEWER' | 'FINANCE';
export type AccountType = 'CURRENT' | 'SAVINGS' | 'CREDIT' | 'INVESTMENT';
export type TransactionType = 'DEBIT' | 'CREDIT' | 'TRANSFER';
export type CategoryKind = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  CURRENT: 'Текущий',
  SAVINGS: 'Накопительный',
  CREDIT: 'Кредитный',
  INVESTMENT: 'Инвестиционный',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  DEBIT: 'Расход',
  CREDIT: 'Доход',
  TRANSFER: 'Перевод',
};

export const ROLE_LABELS: Record<Role, string> = {
  VIEWER: 'Наблюдатель',
  FINANCE: 'Финансист',
};

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: PublicUser;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  balanceMinor: number;
  createdAt: string;
}

export interface AccountRef {
  id: string;
  name: string;
  type: AccountType;
}

export interface CategoryRef {
  id: string;
  code: string;
  name: string;
  color: string;
}

export interface Category extends CategoryRef {
  kind: CategoryKind;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  description: string;
  counterparty: string | null;
  occurredAt: string;
  createdAt: string;
  account: AccountRef;
  counterAccount: AccountRef | null;
  category: CategoryRef | null;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export interface TransactionQuery {
  page?: number;
  size?: number;
  search?: string;
  type?: TransactionType;
  accountId?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  sortBy?: 'occurredAt' | 'amount';
  sortDir?: 'asc' | 'desc';
}

export interface CreateTransactionInput {
  accountId: string;
  categoryId: string;
  type: Extract<TransactionType, 'DEBIT' | 'CREDIT'>;
  amountMinor: number;
  description: string;
  counterparty?: string;
  occurredAt?: string;
}

export interface CreateTransferInput {
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  description: string;
  occurredAt?: string;
}

export interface CashFlowPoint {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
}

export interface CategorySlice {
  categoryId: string;
  code: string;
  name: string;
  color: string;
  totalMinor: number;
  count: number;
  share: number;
}

export interface NetWorthPoint {
  month: string;
  balanceMinor: number;
}

export interface Overview {
  balanceMinor: number;
  byCurrency: { currency: string; balanceMinor: number }[];
  monthIncomeMinor: number;
  monthExpenseMinor: number;
  monthDeltaMinor: number;
  categories: CategorySlice[];
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetMinor: number;
  savedMinor: number;
  color: string;
  deadline: string | null;
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export function signedAmountMinor(tx: Transaction): number {
  switch (tx.type) {
    case 'CREDIT':
      return tx.amountMinor;
    case 'DEBIT':
      return -tx.amountMinor;
    default:
      return 0;
  }
}
