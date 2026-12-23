import type {
  Account,
  AuthTokens,
  CashFlowPoint,
  Category,
  CategorySlice,
  CreateTransactionInput,
  CreateTransferInput,
  NetWorthPoint,
  Overview,
  Page,
  PublicUser,
  SavingsGoal,
  Transaction,
  TransactionQuery,
} from '@fd/domain-models';

/** Флаг ставит index.html демо-сборки: без него приложение работает с настоящим API. */
export function isDemoMode(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    (globalThis as { __FINANCE_DEMO__?: boolean }).__FINANCE_DEMO__ === true
  );
}

const USER: PublicUser = {
  id: 'demo-user',
  email: 'demo@finance.test',
  name: 'Роман Коваленко',
  role: 'FINANCE',
};

const TOKENS: AuthTokens = {
  accessToken: 'demo-access-token',
  refreshToken: 'demo-refresh-token',
  expiresIn: 3600,
  user: USER,
};

const accounts: Account[] = [
  { id: 'acc-current', name: 'Текущий счёт', type: 'CURRENT', currency: 'RUB', balanceMinor: 486_200_00, createdAt: '2024-01-10T09:00:00.000Z' },
  { id: 'acc-savings', name: 'Накопительный', type: 'SAVINGS', currency: 'RUB', balanceMinor: 1_240_000_00, createdAt: '2024-02-02T09:00:00.000Z' },
  { id: 'acc-credit', name: 'Кредитная карта', type: 'CREDIT', currency: 'RUB', balanceMinor: -84_500_00, createdAt: '2024-03-15T09:00:00.000Z' },
  { id: 'acc-invest', name: 'Инвестиции', type: 'INVESTMENT', currency: 'RUB', balanceMinor: 756_300_00, createdAt: '2024-05-20T09:00:00.000Z' },
];

const categories: Category[] = [
  { id: 'cat-salary', code: 'salary', name: 'Зарплата', color: '#16a34a', kind: 'INCOME' },
  { id: 'cat-freelance', code: 'freelance', name: 'Фриланс', color: '#0ea5e9', kind: 'INCOME' },
  { id: 'cat-food', code: 'food', name: 'Продукты', color: '#f97316', kind: 'EXPENSE' },
  { id: 'cat-home', code: 'home', name: 'Дом и ЖКХ', color: '#8b5cf6', kind: 'EXPENSE' },
  { id: 'cat-transport', code: 'transport', name: 'Транспорт', color: '#eab308', kind: 'EXPENSE' },
  { id: 'cat-fun', code: 'fun', name: 'Развлечения', color: '#ec4899', kind: 'EXPENSE' },
  { id: 'cat-health', code: 'health', name: 'Здоровье', color: '#14b8a6', kind: 'EXPENSE' },
  { id: 'cat-transfer', code: 'transfer', name: 'Переводы', color: '#64748b', kind: 'TRANSFER' },
];

const accountRef = (id: string) => {
  const account = accounts.find((item) => item.id === id) ?? accounts[0]!;

  return { id: account.id, name: account.name, type: account.type };
};

const categoryRef = (id: string | null) => {
  if (!id) {
    return null;
  }
  const category = categories.find((item) => item.id === id);

  return category
    ? { id: category.id, code: category.code, name: category.name, color: category.color }
    : null;
};

const iso = (daysAgo: number): string => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

type TDraftTransaction = Omit<Transaction, 'account' | 'counterAccount' | 'category'> & {
  accountId: string;
  counterAccountId?: string;
  categoryId: string | null;
};

const drafts: TDraftTransaction[] = [
  { id: 'tx-1', type: 'CREDIT', amountMinor: 320_000_00, currency: 'RUB', description: 'Зарплата за декабрь', counterparty: 'ООО «Почта Тех»', occurredAt: iso(4), createdAt: iso(4), accountId: 'acc-current', categoryId: 'cat-salary' },
  { id: 'tx-2', type: 'DEBIT', amountMinor: 6_450_00, currency: 'RUB', description: 'Продукты на неделю', counterparty: 'Перекрёсток', occurredAt: iso(3), createdAt: iso(3), accountId: 'acc-current', categoryId: 'cat-food' },
  { id: 'tx-3', type: 'DEBIT', amountMinor: 12_300_00, currency: 'RUB', description: 'Коммунальные платежи', counterparty: 'Мосэнергосбыт', occurredAt: iso(6), createdAt: iso(6), accountId: 'acc-current', categoryId: 'cat-home' },
  { id: 'tx-4', type: 'TRANSFER', amountMinor: 100_000_00, currency: 'RUB', description: 'Перевод в накопительный', counterparty: null, occurredAt: iso(7), createdAt: iso(7), accountId: 'acc-current', counterAccountId: 'acc-savings', categoryId: 'cat-transfer' },
  { id: 'tx-5', type: 'DEBIT', amountMinor: 3_200_00, currency: 'RUB', description: 'Такси до офиса', counterparty: 'Яндекс Go', occurredAt: iso(8), createdAt: iso(8), accountId: 'acc-credit', categoryId: 'cat-transport' },
  { id: 'tx-6', type: 'DEBIT', amountMinor: 5_900_00, currency: 'RUB', description: 'Кино и ужин', counterparty: 'КАРО', occurredAt: iso(10), createdAt: iso(10), accountId: 'acc-current', categoryId: 'cat-fun' },
  { id: 'tx-7', type: 'CREDIT', amountMinor: 85_000_00, currency: 'RUB', description: 'Оплата за консультацию', counterparty: 'ИП Смирнов', occurredAt: iso(12), createdAt: iso(12), accountId: 'acc-current', categoryId: 'cat-freelance' },
  { id: 'tx-8', type: 'DEBIT', amountMinor: 7_800_00, currency: 'RUB', description: 'Аптека', counterparty: 'Горздрав', occurredAt: iso(14), createdAt: iso(14), accountId: 'acc-current', categoryId: 'cat-health' },
  { id: 'tx-9', type: 'DEBIT', amountMinor: 4_100_00, currency: 'RUB', description: 'Продукты', counterparty: 'ВкусВилл', occurredAt: iso(17), createdAt: iso(17), accountId: 'acc-current', categoryId: 'cat-food' },
  { id: 'tx-10', type: 'TRANSFER', amountMinor: 50_000_00, currency: 'RUB', description: 'Перевод на инвестиции', counterparty: null, occurredAt: iso(20), createdAt: iso(20), accountId: 'acc-savings', counterAccountId: 'acc-invest', categoryId: 'cat-transfer' },
  { id: 'tx-11', type: 'CREDIT', amountMinor: 310_000_00, currency: 'RUB', description: 'Зарплата за ноябрь', counterparty: 'ООО «Почта Тех»', occurredAt: iso(34), createdAt: iso(34), accountId: 'acc-current', categoryId: 'cat-salary' },
  { id: 'tx-12', type: 'DEBIT', amountMinor: 28_900_00, currency: 'RUB', description: 'Аренда парковки', counterparty: 'Городская парковка', occurredAt: iso(36), createdAt: iso(36), accountId: 'acc-current', categoryId: 'cat-transport' },
  { id: 'tx-13', type: 'DEBIT', amountMinor: 15_400_00, currency: 'RUB', description: 'Подписки и сервисы', counterparty: 'App Store', occurredAt: iso(41), createdAt: iso(41), accountId: 'acc-credit', categoryId: 'cat-fun' },
  { id: 'tx-14', type: 'CREDIT', amountMinor: 305_000_00, currency: 'RUB', description: 'Зарплата за октябрь', counterparty: 'ООО «Почта Тех»', occurredAt: iso(64), createdAt: iso(64), accountId: 'acc-current', categoryId: 'cat-salary' },
  { id: 'tx-15', type: 'DEBIT', amountMinor: 41_000_00, currency: 'RUB', description: 'Ремонт квартиры', counterparty: 'Строймастер', occurredAt: iso(70), createdAt: iso(70), accountId: 'acc-current', categoryId: 'cat-home' },
];

const transactions: Transaction[] = drafts.map((draft) => {
  const { accountId, counterAccountId, categoryId, ...rest } = draft;

  return {
    ...rest,
    account: accountRef(accountId),
    counterAccount: counterAccountId ? accountRef(counterAccountId) : null,
    category: categoryRef(categoryId),
  };
});

const goals: SavingsGoal[] = [
  { id: 'goal-1', name: 'Резерв на 6 месяцев', targetMinor: 900_000_00, savedMinor: 640_000_00, color: '#16a34a', deadline: null },
  { id: 'goal-2', name: 'Отпуск в Японии', targetMinor: 350_000_00, savedMinor: 128_000_00, color: '#0ea5e9', deadline: iso(-210) },
  { id: 'goal-3', name: 'Новый ноутбук', targetMinor: 220_000_00, savedMinor: 205_000_00, color: '#8b5cf6', deadline: iso(-45) },
];

const monthKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const cashFlow = (months: number): CashFlowPoint[] => {
  const points: CashFlowPoint[] = [];
  for (let index = months - 1; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - index);
    const key = monthKey(date);
    const inMonth = transactions.filter((tx) => tx.occurredAt.startsWith(key));
    points.push({
      month: key,
      incomeMinor: inMonth.filter((tx) => tx.type === 'CREDIT').reduce((sum, tx) => sum + tx.amountMinor, 0),
      expenseMinor: inMonth.filter((tx) => tx.type === 'DEBIT').reduce((sum, tx) => sum + tx.amountMinor, 0),
    });
  }

  return points;
};

const categorySlices = (from?: string, to?: string): CategorySlice[] => {
  const inRange = transactions.filter((tx) => {
    if (tx.type !== 'DEBIT') {
      return false;
    }
    if (from && tx.occurredAt < from) {
      return false;
    }
    if (to && tx.occurredAt > to) {
      return false;
    }

    return true;
  });
  const total = inRange.reduce((sum, tx) => sum + tx.amountMinor, 0);
  const byCategory = new Map<string, { totalMinor: number; count: number }>();
  inRange.forEach((tx) => {
    if (!tx.category) {
      return;
    }
    const current = byCategory.get(tx.category.id) ?? { totalMinor: 0, count: 0 };
    byCategory.set(tx.category.id, {
      totalMinor: current.totalMinor + tx.amountMinor,
      count: current.count + 1,
    });
  });

  return [...byCategory.entries()]
    .map(([categoryId, value]) => {
      const category = categories.find((item) => item.id === categoryId)!;

      return {
        categoryId,
        code: category.code,
        name: category.name,
        color: category.color,
        totalMinor: value.totalMinor,
        count: value.count,
        share: total === 0 ? 0 : Number((value.totalMinor / total).toFixed(4)),
      };
    })
    .sort((a, b) => b.totalMinor - a.totalMinor);
};

const overview = (): Overview => {
  const currentMonth = monthKey(new Date());
  const inMonth = transactions.filter((tx) => tx.occurredAt.startsWith(currentMonth));
  const income = inMonth.filter((tx) => tx.type === 'CREDIT').reduce((sum, tx) => sum + tx.amountMinor, 0);
  const expense = inMonth.filter((tx) => tx.type === 'DEBIT').reduce((sum, tx) => sum + tx.amountMinor, 0);

  return {
    balanceMinor: accounts.reduce((sum, account) => sum + account.balanceMinor, 0),
    byCurrency: [{ currency: 'RUB', balanceMinor: accounts.reduce((sum, account) => sum + account.balanceMinor, 0) }],
    monthIncomeMinor: income,
    monthExpenseMinor: expense,
    monthDeltaMinor: income - expense,
    categories: categorySlices(),
  };
};

const netWorth = (months: number): NetWorthPoint[] => {
  const total = accounts.reduce((sum, account) => sum + account.balanceMinor, 0);

  return Array.from({ length: months }, (_value, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (months - 1 - index));

    return {
      month: monthKey(date),
      balanceMinor: total - (months - 1 - index) * 24_000_00,
    };
  });
};

const pagedTransactions = (query: TransactionQuery): Page<Transaction> => {
  const page = Number(query.page ?? 1);
  const size = Number(query.size ?? 10);
  const search = String(query.search ?? '').trim().toLowerCase();
  const filtered = transactions.filter((tx) => {
    if (query.type && tx.type !== query.type) return false;
    if (query.accountId && tx.account.id !== query.accountId) return false;
    if (query.categoryId && tx.category?.id !== query.categoryId) return false;
    if (query.from && tx.occurredAt < query.from) return false;
    if (query.to && tx.occurredAt > query.to) return false;
    if (search && !`${tx.description} ${tx.counterparty ?? ''}`.toLowerCase().includes(search)) return false;

    return true;
  });
  const sorted = [...filtered].sort((a, b) => {
    if (query.sortBy === 'amount') {
      return query.sortDir === 'asc' ? a.amountMinor - b.amountMinor : b.amountMinor - a.amountMinor;
    }

    return query.sortDir === 'asc'
      ? a.occurredAt.localeCompare(b.occurredAt)
      : b.occurredAt.localeCompare(a.occurredAt);
  });
  const start = (page - 1) * size;

  return {
    items: sorted.slice(start, start + size),
    meta: {
      page,
      pageSize: size,
      total: sorted.length,
      totalPages: Math.max(1, Math.ceil(sorted.length / size)),
    },
  };
};

const createTransaction = (input: CreateTransactionInput): Transaction => {
  const transaction: Transaction = {
    id: `tx-${transactions.length + 1}`,
    type: input.type,
    amountMinor: input.amountMinor,
    currency: 'RUB',
    description: input.description,
    counterparty: input.counterparty ?? null,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
    account: accountRef(input.accountId),
    counterAccount: null,
    category: categoryRef(input.categoryId),
  };
  transactions.unshift(transaction);

  return transaction;
};

const createTransfer = (input: CreateTransferInput): Transaction => {
  const transaction: Transaction = {
    id: `tx-${transactions.length + 1}`,
    type: 'TRANSFER',
    amountMinor: input.amountMinor,
    currency: 'RUB',
    description: input.description,
    counterparty: null,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
    account: accountRef(input.fromAccountId),
    counterAccount: accountRef(input.toAccountId),
    category: categoryRef('cat-transfer'),
  };
  transactions.unshift(transaction);

  return transaction;
};

/** Отвечает на запросы вместо Nest API: те же пути, что у настоящего клиента. */
export async function demoResponse<T>(
  method: string,
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
  body: unknown = undefined,
): Promise<T> {
  await Promise.resolve();

  if (path === '/auth/login' && method === 'POST') return TOKENS as T;
  if (path === '/auth/refresh' && method === 'POST') return TOKENS as T;
  if (path === '/auth/logout') return undefined as T;
  if (path === '/auth/me') return USER as T;

  if (path === '/analytics/overview') return overview() as T;
  if (path === '/analytics/cash-flow') return cashFlow(Number(query['months'] ?? 6)) as T;
  if (path === '/analytics/categories') {
    return categorySlices(
      query['from'] as string | undefined,
      query['to'] as string | undefined,
    ) as T;
  }
  if (path === '/analytics/net-worth') return netWorth(Number(query['months'] ?? 6)) as T;

  if (path === '/accounts') return accounts as T;
  if (path === '/categories') return categories as T;
  if (path === '/transactions' && method === 'GET') {
    return pagedTransactions(query as TransactionQuery) as T;
  }
  if (path === '/transactions' && method === 'POST') return createTransaction(body as CreateTransactionInput) as T;
  if (path === '/transfers' && method === 'POST') return createTransfer(body as CreateTransferInput) as T;
  if (path === '/goals') return goals as T;

  throw new Error(`Демо не знает про ${method} ${path}`);
}
