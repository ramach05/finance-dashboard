import type {
  Account,
  AccountType,
  AuthTokens,
  CashFlowPoint,
  Category,
  CategoryKind,
  CategorySlice,
  CreateTransactionInput,
  CreateTransferInput,
  NetWorthPoint,
  Overview,
  Page,
  PublicUser,
  Role,
  SavingsGoal,
  Transaction,
  TransactionQuery,
  TransactionType,
} from '@fd/domain-models';
import { ApiError } from './api-error';

/** Флаг ставит index.html демо-сборки: без него приложение работает с настоящим API. */
export function isDemoMode(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    (globalThis as { __FINANCE_DEMO__?: boolean }).__FINANCE_DEMO__ === true
  );
}

const demoStorage = {
  read(key: string): string | null {
    try {
      return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  write(key: string, value: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(key, value);
      }
    } catch {
      /* storage unavailable */
    }
  },
  readUser(): PublicUser | null {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_KEY) : null;
      return raw ? (JSON.parse(raw) as PublicUser) : null;
    } catch {
      return null;
    }
  },
  writeUser(user: PublicUser | null): void {
    try {
      if (typeof localStorage === 'undefined') {
        return;
      }
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      /* storage unavailable */
    }
  },
};

const USER_KEY = 'fd.demo.user';
const ADDED_KEY = 'fd.demo.added.v1';

const financeUser: PublicUser = {
  id: 'demo-finance',
  email: 'finance@finance.local',
  name: 'Роман Коваленко',
  role: 'FINANCE',
};

const viewerUser: PublicUser = {
  id: 'demo-viewer',
  email: 'viewer@finance.local',
  name: 'Анна Петрова',
  role: 'VIEWER',
};

interface AccountSeed {
  id: string;
  name: string;
  type: AccountType;
  openingMinor: number;
  createdAt: string;
}

const accountSeeds: AccountSeed[] = [
  {
    id: 'acc-current',
    name: 'Текущий счёт',
    type: 'CURRENT',
    openingMinor: 120_000_00,
    createdAt: '2024-01-10T09:00:00.000Z',
  },
  {
    id: 'acc-savings',
    name: 'Накопительный',
    type: 'SAVINGS',
    openingMinor: 620_000_00,
    createdAt: '2024-02-02T09:00:00.000Z',
  },
  {
    id: 'acc-credit',
    name: 'Кредитная карта',
    type: 'CREDIT',
    openingMinor: -38_000_00,
    createdAt: '2024-03-15T09:00:00.000Z',
  },
  {
    id: 'acc-invest',
    name: 'Инвестиции',
    type: 'INVESTMENT',
    openingMinor: 410_000_00,
    createdAt: '2024-05-20T09:00:00.000Z',
  },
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

const accounts: Account[] = accountSeeds.map((seed) => ({
  id: seed.id,
  name: seed.name,
  type: seed.type,
  currency: 'RUB',
  balanceMinor: seed.openingMinor,
  createdAt: seed.createdAt,
}));

interface TransactionDraft {
  id: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  description: string;
  counterparty: string | null;
  occurredAt: string;
  createdAt: string;
  accountId: string;
  counterAccountId?: string;
  categoryId: string | null;
}

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20260101);

function amountMinor(base: number, spread: number): number {
  return Math.round((base + random() * spread) / 100) * 100;
}

function isoOn(monthOffset: number, day: number, hour = 9): string | null {
  const now = new Date();
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthOffset, day, hour, 0, 0),
  );
  if (date.getTime() > now.getTime()) {
    return null;
  }
  return date.toISOString();
}

function futureIso(monthsAhead: number, day: number): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthsAhead, day, 12, 0, 0),
  ).toISOString();
}

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

let sequence = 0;

function draft(input: {
  type: TransactionType;
  amountMinor: number;
  description: string;
  counterparty?: string;
  occurredAt: string;
  accountId: string;
  categoryId: string | null;
  counterAccountId?: string;
}): TransactionDraft {
  sequence += 1;
  return {
    id: `tx-f${String(sequence).padStart(3, '0')}`,
    type: input.type,
    amountMinor: input.amountMinor,
    currency: 'RUB',
    description: input.description,
    counterparty: input.counterparty ?? null,
    occurredAt: input.occurredAt,
    createdAt: input.occurredAt,
    accountId: input.accountId,
    counterAccountId: input.counterAccountId,
    categoryId: input.categoryId,
  };
}

function buildFixtures(): TransactionDraft[] {
  const result: TransactionDraft[] = [];
  const now = new Date();

  for (let offset = 11; offset >= 0; offset -= 1) {
    const monthDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const monthName = MONTHS[monthDate.getUTCMonth()]!;
    const push = (item: TransactionDraft | null): void => {
      if (item) {
        result.push(item);
      }
    };

    const salaryAt = isoOn(offset, 5);
    if (salaryAt) {
      push(
        draft({
          type: 'CREDIT',
          amountMinor: amountMinor(305_000_00, 20_000_00),
          description: `Зарплата за ${monthName}`,
          counterparty: 'ООО «Почта Тех»',
          occurredAt: salaryAt,
          accountId: 'acc-current',
          categoryId: 'cat-salary',
        }),
      );
    }

    const rentAt = isoOn(offset, 10);
    if (rentAt) {
      push(
        draft({
          type: 'DEBIT',
          amountMinor: 35_000_00,
          description: 'Аренда квартиры',
          counterparty: 'Собственник',
          occurredAt: rentAt,
          accountId: 'acc-current',
          categoryId: 'cat-home',
        }),
      );
    }

    const groceryRuns: Array<[number, number, number, string, string]> = [
      [3, 4_200_00, 2_400_00, 'Продукты на неделю', 'ВкусВилл'],
      [12, 3_600_00, 2_200_00, 'Продукты', 'Перекрёсток'],
      [21, 4_800_00, 2_600_00, 'Продукты', 'Магнит'],
    ];
    for (const [day, base, spread, title, shop] of groceryRuns) {
      const at = isoOn(offset, day, 19);
      if (at) {
        push(
          draft({
            type: 'DEBIT',
            amountMinor: amountMinor(base, spread),
            description: title,
            counterparty: shop,
            occurredAt: at,
            accountId: 'acc-current',
            categoryId: 'cat-food',
          }),
        );
      }
    }

    const taxiAt = isoOn(offset, 16, 20);
    if (taxiAt) {
      push(
        draft({
          type: 'DEBIT',
          amountMinor: amountMinor(2_400_00, 1_600_00),
          description: 'Такси до офиса',
          counterparty: 'Яндекс Go',
          occurredAt: taxiAt,
          accountId: 'acc-credit',
          categoryId: 'cat-transport',
        }),
      );
    }

    const funAt = isoOn(offset, 23, 21);
    if (funAt) {
      push(
        draft({
          type: 'DEBIT',
          amountMinor: amountMinor(3_900_00, 6_000_00),
          description: 'Кино и ужин',
          counterparty: 'КАРО',
          occurredAt: funAt,
          accountId: 'acc-current',
          categoryId: 'cat-fun',
        }),
      );
    }

    if (offset % 2 === 0) {
      const healthAt = isoOn(offset, 18, 12);
      if (healthAt) {
        push(
          draft({
            type: 'DEBIT',
            amountMinor: amountMinor(2_200_00, 5_500_00),
            description: 'Аптека',
            counterparty: 'Горздрав',
            occurredAt: healthAt,
            accountId: 'acc-current',
            categoryId: 'cat-health',
          }),
        );
      }
    }

    if (offset % 3 === 1) {
      const freelanceAt = isoOn(offset, 25, 15);
      if (freelanceAt) {
        push(
          draft({
            type: 'CREDIT',
            amountMinor: amountMinor(45_000_00, 40_000_00),
            description: 'Оплата за консультацию',
            counterparty: 'ИП Смирнов',
            occurredAt: freelanceAt,
            accountId: 'acc-current',
            categoryId: 'cat-freelance',
          }),
        );
      }
    }

    const transferAt = isoOn(offset, 15, 10);
    if (transferAt) {
      push(
        draft({
          type: 'TRANSFER',
          amountMinor: 60_000_00,
          description: 'Перевод в накопительный',
          occurredAt: transferAt,
          accountId: 'acc-current',
          counterAccountId: 'acc-savings',
          categoryId: 'cat-transfer',
        }),
      );
    }

    if (offset % 4 === 2) {
      const investAt = isoOn(offset, 26, 11);
      if (investAt) {
        push(
          draft({
            type: 'TRANSFER',
            amountMinor: 40_000_00,
            description: 'Пополнение инвестиций',
            occurredAt: investAt,
            accountId: 'acc-savings',
            counterAccountId: 'acc-invest',
            categoryId: 'cat-transfer',
          }),
        );
      }
    }
  }

  return result;
}

const fixtures = buildFixtures();

function readAdded(): TransactionDraft[] {
  const raw = demoStorage.read(ADDED_KEY);
  if (!raw) {
    return [];
  }
  try {
    return JSON.parse(raw) as TransactionDraft[];
  } catch {
    return [];
  }
}

const added: TransactionDraft[] = readAdded();
let drafts: TransactionDraft[] = [...added, ...fixtures];

function persistAdded(): void {
  demoStorage.write(ADDED_KEY, JSON.stringify(added));
}

function recomputeBalances(): void {
  for (const account of accounts) {
    const seed = accountSeeds.find((item) => item.id === account.id)!;
    account.balanceMinor = seed.openingMinor;
  }
  const byId = new Map(accounts.map((account) => [account.id, account]));
  for (const item of drafts) {
    const source = byId.get(item.accountId);
    const target = item.counterAccountId ? byId.get(item.counterAccountId) : undefined;
    if (!source) {
      continue;
    }
    if (item.type === 'CREDIT') {
      source.balanceMinor += item.amountMinor;
    } else if (item.type === 'DEBIT') {
      source.balanceMinor -= item.amountMinor;
    } else {
      source.balanceMinor -= item.amountMinor;
      if (target) {
        target.balanceMinor += item.amountMinor;
      }
    }
  }
}

recomputeBalances();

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

function toTransaction(item: TransactionDraft): Transaction {
  return {
    id: item.id,
    type: item.type,
    amountMinor: item.amountMinor,
    currency: item.currency,
    description: item.description,
    counterparty: item.counterparty,
    occurredAt: item.occurredAt,
    createdAt: item.createdAt,
    account: accountRef(item.accountId),
    counterAccount: item.counterAccountId ? accountRef(item.counterAccountId) : null,
    category: categoryRef(item.categoryId),
  };
}

const goals: SavingsGoal[] = [
  {
    id: 'goal-1',
    name: 'Резерв на 6 месяцев',
    targetMinor: 1_200_000_00,
    savedMinor: 840_000_00,
    color: '#16a34a',
    deadline: null,
  },
  {
    id: 'goal-2',
    name: 'Отпуск в Японии',
    targetMinor: 350_000_00,
    savedMinor: 168_000_00,
    color: '#0ea5e9',
    deadline: futureIso(7, 1),
  },
  {
    id: 'goal-3',
    name: 'Новый ноутбук',
    targetMinor: 220_000_00,
    savedMinor: 205_000_00,
    color: '#8b5cf6',
    deadline: futureIso(2, 1),
  },
  {
    id: 'goal-4',
    name: 'Первоначальный взнос',
    targetMinor: 3_000_000_00,
    savedMinor: 620_000_00,
    color: '#f97316',
    deadline: null,
  },
];

const monthKey = (date: Date): string =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

function monthKeys(months: number): string[] {
  const now = new Date();
  return Array.from({ length: months }, (_value, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - index), 1));
    return monthKey(date);
  });
}

function monthlyMovements(): Map<string, number> {
  const movements = new Map<string, number>();
  for (const item of drafts) {
    if (item.type === 'TRANSFER') {
      continue;
    }
    const key = item.occurredAt.slice(0, 7);
    const delta = item.type === 'CREDIT' ? item.amountMinor : -item.amountMinor;
    movements.set(key, (movements.get(key) ?? 0) + delta);
  }
  return movements;
}

function cashFlow(months: number): CashFlowPoint[] {
  const keys = monthKeys(months);
  const totals = new Map<string, { income: number; expense: number }>();
  for (const item of drafts) {
    if (item.type === 'TRANSFER') {
      continue;
    }
    const key = item.occurredAt.slice(0, 7);
    const current = totals.get(key) ?? { income: 0, expense: 0 };
    if (item.type === 'CREDIT') {
      current.income += item.amountMinor;
    } else {
      current.expense += item.amountMinor;
    }
    totals.set(key, current);
  }
  return keys.map((month) => ({
    month,
    incomeMinor: totals.get(month)?.income ?? 0,
    expenseMinor: totals.get(month)?.expense ?? 0,
  }));
}

function netWorth(months: number): NetWorthPoint[] {
  const total = accounts.reduce((sum, account) => sum + account.balanceMinor, 0);
  const movements = monthlyMovements();
  const keys = monthKeys(months);
  const points: NetWorthPoint[] = [];
  let future = 0;
  for (let index = keys.length - 1; index >= 0; index -= 1) {
    const month = keys[index]!;
    points.unshift({ month, balanceMinor: total - future });
    future += movements.get(month) ?? 0;
  }
  return points;
}

function categorySlices(from?: string, to?: string): CategorySlice[] {
  const inRange = drafts.filter((item) => {
    if (item.type !== 'DEBIT') {
      return false;
    }
    if (from && item.occurredAt < from) {
      return false;
    }
    if (to && item.occurredAt > to) {
      return false;
    }
    return true;
  });
  const total = inRange.reduce((sum, item) => sum + item.amountMinor, 0);
  const byCategory = new Map<string, { totalMinor: number; count: number }>();
  for (const item of inRange) {
    if (!item.categoryId) {
      continue;
    }
    const current = byCategory.get(item.categoryId) ?? { totalMinor: 0, count: 0 };
    current.totalMinor += item.amountMinor;
    current.count += 1;
    byCategory.set(item.categoryId, current);
  }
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
        share: total === 0 ? 0 : Math.round((value.totalMinor / total) * 1000) / 10,
      };
    })
    .sort((left, right) => right.totalMinor - left.totalMinor);
}

function monthRange(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59)).toISOString();
  return { from, to };
}

const overview = (): Overview => {
  const { from, to } = monthRange();
  const inMonth = drafts.filter((item) => item.occurredAt >= from && item.occurredAt <= to);
  const income = inMonth
    .filter((item) => item.type === 'CREDIT')
    .reduce((sum, item) => sum + item.amountMinor, 0);
  const expense = inMonth
    .filter((item) => item.type === 'DEBIT')
    .reduce((sum, item) => sum + item.amountMinor, 0);
  const balanceMinor = accounts.reduce((sum, account) => sum + account.balanceMinor, 0);
  return {
    balanceMinor,
    byCurrency: [{ currency: 'RUB', balanceMinor }],
    monthIncomeMinor: income,
    monthExpenseMinor: expense,
    monthDeltaMinor: income - expense,
    categories: categorySlices(from, to),
  };
};

const pagedTransactions = (query: TransactionQuery): Page<Transaction> => {
  const page = Math.max(1, Number(query.page ?? 1));
  const size = Math.max(1, Number(query.size ?? 20));
  const search = String(query.search ?? '').trim().toLowerCase();
  const filtered = drafts.filter((item) => {
    if (query.type && item.type !== query.type) return false;
    if (query.accountId && item.accountId !== query.accountId && item.counterAccountId !== query.accountId)
      return false;
    if (query.categoryId && item.categoryId !== query.categoryId) return false;
    if (query.from && item.occurredAt < query.from) return false;
    if (query.to && item.occurredAt > query.to) return false;
    if (search && !`${item.description} ${item.counterparty ?? ''}`.toLowerCase().includes(search))
      return false;
    return true;
  });
  const sorted = [...filtered].sort((left, right) => {
    if (query.sortBy === 'amount') {
      return query.sortDir === 'asc'
        ? left.amountMinor - right.amountMinor
        : right.amountMinor - left.amountMinor;
    }
    const comparison = left.occurredAt.localeCompare(right.occurredAt);
    return query.sortDir === 'asc' ? comparison : -comparison;
  });
  const start = (page - 1) * size;
  return {
    items: sorted.slice(start, start + size).map(toTransaction),
    meta: {
      page,
      pageSize: size,
      total: sorted.length,
      totalPages: Math.max(1, Math.ceil(sorted.length / size)),
    },
  };
};

function currentUser(): PublicUser {
  return demoStorage.readUser() ?? financeUser;
}

function ensureFinance(): void {
  if (currentUser().role !== 'FINANCE') {
    throw new ApiError(403, 'Роль наблюдателя: изменения недоступны');
  }
}

function createTransaction(input: CreateTransactionInput): Transaction {
  ensureFinance();
  const account = accounts.find((item) => item.id === input.accountId);
  if (!account) {
    throw new ApiError(404, 'Счет не найден');
  }
  const category = categories.find((item) => item.id === input.categoryId);
  const expectedKind: CategoryKind = input.type === 'DEBIT' ? 'EXPENSE' : 'INCOME';
  if (!category || category.kind !== expectedKind) {
    throw new ApiError(400, 'Категория не соответствует типу операции');
  }
  if (input.amountMinor <= 0) {
    throw new ApiError(400, 'Сумма должна быть больше нуля');
  }
  const item: TransactionDraft = {
    id: `tx-u${Date.now()}`,
    type: input.type,
    amountMinor: input.amountMinor,
    currency: account.currency,
    description: input.description,
    counterparty: input.counterparty ?? null,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
    accountId: account.id,
    categoryId: category.id,
  };
  drafts = [item, ...drafts];
  added.unshift(item);
  persistAdded();
  recomputeBalances();
  return toTransaction(item);
}

function createTransfer(input: CreateTransferInput): Transaction {
  ensureFinance();
  if (input.fromAccountId === input.toAccountId) {
    throw new ApiError(400, 'Счета отправителя и получателя должны различаться');
  }
  const from = accounts.find((item) => item.id === input.fromAccountId);
  const to = accounts.find((item) => item.id === input.toAccountId);
  if (!from || !to) {
    throw new ApiError(404, 'Счет не найден');
  }
  if (from.currency !== to.currency) {
    throw new ApiError(400, 'Переводы между счетами в разных валютах недоступны');
  }
  if (input.amountMinor <= 0) {
    throw new ApiError(400, 'Сумма должна быть больше нуля');
  }
  const item: TransactionDraft = {
    id: `tx-u${Date.now()}`,
    type: 'TRANSFER',
    amountMinor: input.amountMinor,
    currency: from.currency,
    description: input.description,
    counterparty: to.name,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
    accountId: from.id,
    counterAccountId: to.id,
    categoryId: 'cat-transfer',
  };
  drafts = [item, ...drafts];
  added.unshift(item);
  persistAdded();
  recomputeBalances();
  return toTransaction(item);
}

function userForEmail(email: string): PublicUser {
  return /viewer/i.test(email) ? viewerUser : financeUser;
}

function tokensFor(user: PublicUser): AuthTokens {
  return {
    accessToken: `demo-access-${user.role.toLowerCase()}`,
    refreshToken: `demo-refresh-${user.role.toLowerCase()}`,
    expiresIn: 3600,
    user,
  };
}

function login(email: string): AuthTokens {
  const user = userForEmail(email);
  demoStorage.writeUser(user);
  return tokensFor(user);
}

/** Отвечает на запросы вместо Nest API: те же пути, что у настоящего клиента. */
export async function demoResponse<T>(
  method: string,
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
  body: unknown = undefined,
): Promise<T> {
  await Promise.resolve();

  if (path === '/auth/login' && method === 'POST') {
    const email = String((body as { email?: string } | undefined)?.email ?? '');
    return login(email) as T;
  }
  if (path === '/auth/refresh' && method === 'POST') return tokensFor(currentUser()) as T;
  if (path === '/auth/logout') {
    demoStorage.writeUser(null);
    return undefined as T;
  }
  if (path === '/auth/me') return currentUser() as T;

  if (path === '/analytics/overview') return overview() as T;
  if (path === '/analytics/cash-flow') return cashFlow(Number(query['months'] ?? 12)) as T;
  if (path === '/analytics/categories') {
    return categorySlices(
      query['from'] as string | undefined,
      query['to'] as string | undefined,
    ) as T;
  }
  if (path === '/analytics/net-worth') return netWorth(Number(query['months'] ?? 12)) as T;

  if (path === '/accounts') return accounts as T;
  if (path === '/categories') return categories as T;
  if (path === '/goals') return goals as T;
  if (path === '/transactions' && method === 'GET') {
    return pagedTransactions(query as TransactionQuery) as T;
  }
  if (path === '/transactions' && method === 'POST') {
    return createTransaction(body as CreateTransactionInput) as T;
  }
  if (path === '/transfers' && method === 'POST') {
    return createTransfer(body as CreateTransferInput) as T;
  }

  throw new Error(`Демо не знает про ${method} ${path}`);
}

/** Роль текущего демо-пользователя: нужна тестам и отладочным проверкам. */
export function demoRole(): Role {
  return currentUser().role;
}
