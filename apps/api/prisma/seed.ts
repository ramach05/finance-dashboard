import { CategoryKind, AccountType, PrismaClient, Role, TransactionType } from '@prisma/client';
import { hashPassword } from '../src/auth/password.util';

const prisma = new PrismaClient();

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261201);

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)];
}

function between(min: number, max: number): number {
  return Math.floor(min + rand() * (max - min));
}

const expenseCategories = [
  { code: 'groceries', name: 'Продукты', color: '#10b981' },
  { code: 'restaurants', name: 'Кафе и рестораны', color: '#f59e0b' },
  { code: 'transport', name: 'Транспорт', color: '#3b82f6' },
  { code: 'housing', name: 'Жилье и ЖКХ', color: '#8b5cf6' },
  { code: 'mobile', name: 'Связь и интернет', color: '#06b6d4' },
  { code: 'health', name: 'Здоровье', color: '#ef4444' },
  { code: 'entertainment', name: 'Развлечения', color: '#ec4899' },
  { code: 'shopping', name: 'Покупки', color: '#f97316' },
  { code: 'education', name: 'Образование', color: '#6366f1' },
  { code: 'travel', name: 'Путешествия', color: '#14b8a6' },
  { code: 'subscriptions', name: 'Подписки', color: '#64748b' },
] as const;

const incomeCategories = [
  { code: 'salary', name: 'Зарплата', color: '#22c55e' },
  { code: 'freelance', name: 'Фриланс', color: '#84cc16' },
  { code: 'interest', name: 'Проценты по вкладу', color: '#0ea5e9' },
  { code: 'cashback', name: 'Кэшбэк и возвраты', color: '#a3a3a3' },
] as const;

const transferCategory = { code: 'transfer', name: 'Переводы', color: '#94a3b8' };

const merchants: Record<string, { names: string[]; min: number; max: number; weight: number }> = {
  groceries: {
    names: ['Пятерочка', 'Перекресток', 'ВкусВилл', 'Лента', 'Ашан', 'Магнит', 'Самокат'],
    min: 350,
    max: 4200,
    weight: 26,
  },
  restaurants: {
    names: ['Вкусно - и точка', 'Додо Пицца', 'Кофемания', 'Теремок', 'Stars Coffee', 'Шоколадница'],
    min: 400,
    max: 3600,
    weight: 14,
  },
  transport: {
    names: ['Яндекс Такси', 'Метро «Тройка»', 'Мострансавто', 'Делимобиль', 'Аэроэкспресс'],
    min: 60,
    max: 2100,
    weight: 16,
  },
  housing: { names: ['Управляющая компания «ЖилСервис»'], min: 6900, max: 9400, weight: 1 },
  mobile: { names: ['МТС', 'Билайн', 'Ростелеком'], min: 550, max: 1100, weight: 2 },
  health: { names: ['Инвитро', 'Аптека Ригла', 'Клиника «Медси»', 'Дентал Плюс'], min: 300, max: 7400, weight: 5 },
  entertainment: {
    names: ['Кинотеатр «Октябрь»', 'Steam', 'Ozon (книги)', 'Театр наций', 'Лужники'],
    min: 250,
    max: 5200,
    weight: 7,
  },
  shopping: {
    names: ['Ozon', 'Wildberries', 'М.Видео', 'Золотое Яблоко', 'Детский мир', 'Спортмастер'],
    min: 600,
    max: 14800,
    weight: 11,
  },
  education: { names: ['Skyeng', 'Stepik', 'Нетология'], min: 1200, max: 8900, weight: 2 },
  travel: { names: ['Аэрофлот', 'РЖД', 'Островок', 'Поездка в Сочи'], min: 3900, max: 42000, weight: 3 },
  subscriptions: { names: ['Яндекс Плюс', 'МТС Premium', 'Spotify', 'ChatGPT Plus'], min: 299, max: 1990, weight: 4 },
};

async function seedUser(params: {
  email: string;
  name: string;
  role: Role;
  months: number;
  salaryMinor: number;
  freelanceChancePerMonth: number;
  categories: Map<string, string>;
}) {
  const { email, name, role, months, salaryMinor, freelanceChancePerMonth, categories } = params;
  const user = await prisma.user.create({
    data: { email, name, role, passwordHash: hashPassword('DemoPass123!') },
  });

  const now = new Date();
  const openedAt = new Date(Date.UTC(now.getUTCFullYear() - 2, 3, 12));

  const checking = await prisma.account.create({
    data: { userId: user.id, name: 'Расчетный счет', type: AccountType.CURRENT, balanceMinor: 0, createdAt: openedAt },
  });
  const savings = await prisma.account.create({
    data: { userId: user.id, name: 'Накопительный счет', type: AccountType.SAVINGS, balanceMinor: 0, createdAt: openedAt },
  });
  const credit = await prisma.account.create({
    data: { userId: user.id, name: 'Кредитная карта', type: AccountType.CREDIT, balanceMinor: 0, createdAt: openedAt },
  });
  const invest = await prisma.account.create({
    data: { userId: user.id, name: 'Брокерский счет', type: AccountType.INVESTMENT, balanceMinor: 0, createdAt: openedAt },
  });

  const transactions: {
    accountId: string;
    counterAccountId?: string;
    categoryId?: string;
    type: TransactionType;
    amountMinor: number;
    description: string;
    counterparty?: string;
    occurredAt: Date;
    groupId?: string;
  }[] = [];

  const monthStart = (offset: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));

  const weightedMerchants = Object.entries(expenseCategories).flatMap(([, meta]) => {
    const merchantsOf = merchants[meta.code];
    return Array.from({ length: merchantsOf.weight }, () => ({ code: meta.code, ...merchantsOf }));
  });

  for (let m = months - 1; m >= 0; m--) {
    const start = monthStart(m);
    const isCurrentMonth = m === 0;
    const lastDay = isCurrentMonth ? now.getUTCDate() : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();

    transactions.push({
      accountId: checking.id,
      categoryId: categories.get('salary'),
      type: TransactionType.CREDIT,
      amountMinor: salaryMinor + between(-8000, 8000),
      description: 'Ежемесячная заработная плата',
      counterparty: 'АО «Финансовые технологии»',
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 5, 9)),
    });

    if (rand() < freelanceChancePerMonth) {
      transactions.push({
        accountId: checking.id,
        categoryId: categories.get('freelance'),
        type: TransactionType.CREDIT,
        amountMinor: between(30000, 180000),
        description: pick(['Консультация по архитектуре', 'Код-ревью проекта', 'Внеурочная доработка']),
        counterparty: pick(['ООО «Диджитал Лаб»', 'ИП Соколов А. В.', 'Frontend Collective']),
        occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), between(10, 24), between(10, 18))),
      });
    }

    transactions.push({
      accountId: checking.id,
      categoryId: categories.get('interest'),
      type: TransactionType.CREDIT,
      amountMinor: between(4200, 9800),
      description: 'Начисление процентов по накопительному счету',
      counterparty: 'Банк «Северный»',
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), lastDay, 12)),
    });

    transactions.push({
      accountId: checking.id,
      categoryId: categories.get('housing'),
      type: TransactionType.DEBIT,
      amountMinor: between(6900, 9400),
      description: 'Квартплата',
      counterparty: 'Управляющая компания «ЖилСервис»',
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 3, 11)),
    });

    transactions.push({
      accountId: checking.id,
      categoryId: categories.get('mobile'),
      type: TransactionType.DEBIT,
      amountMinor: between(550, 1100),
      description: 'Мобильная связь и интернет',
      counterparty: pick(merchants.mobile.names),
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 8, 10)),
    });

    transactions.push({
      accountId: pick([checking.id, credit.id]),
      categoryId: categories.get('subscriptions'),
      type: TransactionType.DEBIT,
      amountMinor: between(299, 1190),
      description: 'Онлайн-подписка',
      counterparty: pick(merchants.subscriptions.names),
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 15, 8)),
    });

    transactions.push({
      accountId: checking.id,
      counterAccountId: savings.id,
      categoryId: categories.get('transfer'),
      type: TransactionType.TRANSFER,
      amountMinor: between(20000, 60000),
      description: 'Перевод в копилку',
      counterparty: 'Накопительный счет',
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 6, 14)),
      groupId: crypto.randomUUID(),
    });

    const dailyCount = Math.round(26 + rand() * 8);
    for (let d = 0; d < dailyCount; d++) {
      const day = Math.min(lastDay, Math.max(1, Math.floor(rand() * lastDay) + 1));
      const merchant = pick(weightedMerchants);
      const useCredit = merchant.code === 'travel' || merchant.code === 'shopping' ? rand() < 0.45 : rand() < 0.2;
      transactions.push({
        accountId: useCredit ? credit.id : checking.id,
        categoryId: categories.get(merchant.code),
        type: TransactionType.DEBIT,
        amountMinor: between(merchant.min, merchant.max),
        description: pick(['Оплата картой', 'Покупка', 'Онлайн-заказ', 'Оплата через СБП']),
        counterparty: pick(merchant.names),
        occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day, between(8, 22), between(0, 59))),
      });
    }

    if (rand() < 0.75) {
      transactions.push({
        accountId: credit.id,
        categoryId: undefined,
        type: TransactionType.CREDIT,
        amountMinor: between(12000, 45000),
        description: 'Погашение задолженности по кредитной карте',
        counterparty: 'Банк «Северный»',
        occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 22, 13)),
      });
    }

    if (rand() < 0.5) {
      transactions.push({
        accountId: savings.id,
        counterAccountId: invest.id,
        categoryId: categories.get('transfer'),
        type: TransactionType.TRANSFER,
        amountMinor: between(15000, 70000),
        description: 'Пополнение брокерского счета',
        counterparty: 'Брокер «Открытие Брокер»',
        occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), between(12, 26), 16)),
        groupId: crypto.randomUUID(),
      });
    }

    transactions.push({
      accountId: checking.id,
      categoryId: categories.get('cashback'),
      type: TransactionType.CREDIT,
      amountMinor: between(180, 2400),
      description: 'Кэшбэк по карте',
      counterparty: 'Банк «Северный»',
      occurredAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), lastDay, 18)),
    });
  }

  const cleaned = transactions.filter((t) => t.amountMinor > 0);
  const transferPairs = cleaned.filter((t) => t.type === TransactionType.TRANSFER);
  for (const pair of transferPairs) {
    if (!pair.groupId) {
      pair.groupId = crypto.randomUUID();
    }
  }
  for (const tx of cleaned) {
    await prisma.transaction.create({
      data: { userId: user.id, currency: 'RUB', createdAt: tx.occurredAt, ...tx },
    });
  }

  const openingBalances: Record<string, number> = {
    [checking.id]: 120000,
    [savings.id]: 480000,
    [credit.id]: -180000,
    [invest.id]: 940000,
  };

  for (const account of [checking, savings, credit, invest]) {
    const rows = await prisma.transaction.findMany({ where: { OR: [{ accountId: account.id }, { counterAccountId: account.id }] } });
    let balance = openingBalances[account.id];
    for (const row of rows) {
      const incoming =
        row.type === TransactionType.CREDIT
          ? row.amountMinor
          : row.type === TransactionType.TRANSFER
            ? row.counterAccountId === account.id
              ? row.amountMinor
              : -row.amountMinor
            : -row.amountMinor;
      balance += incoming;
    }
    await prisma.account.update({ where: { id: account.id }, data: { balanceMinor: balance } });
  }

  if (role === Role.FINANCE) {
    await prisma.savingsGoal.createMany({
      data: [
        { userId: user.id, name: 'Подушка безопасности', targetMinor: 1200000, savedMinor: 862000, color: '#10b981', deadline: new Date(Date.UTC(now.getUTCFullYear() + 1, 5, 1)) },
        { userId: user.id, name: 'Путешествие в Японию', targetMinor: 450000, savedMinor: 214500, color: '#f59e0b', deadline: new Date(Date.UTC(now.getUTCFullYear() + 1, 10, 1)) },
        { userId: user.id, name: 'Первоначальный взнос', targetMinor: 3500000, savedMinor: 1180000, color: '#6366f1', deadline: new Date(Date.UTC(now.getUTCFullYear() + 3, 0, 1)) },
        { userId: user.id, name: 'Новый ноутбук', targetMinor: 220000, savedMinor: 205000, color: '#06b6d4', deadline: new Date(Date.UTC(now.getUTCFullYear(), 11, 20)) },
      ],
    });
  }

  return user;
}

async function main() {
  await prisma.category.createMany({
    data: [
      ...expenseCategories.map((c) => ({ ...c, kind: CategoryKind.EXPENSE })),
      ...incomeCategories.map((c) => ({ ...c, kind: CategoryKind.INCOME })),
      { ...transferCategory, kind: CategoryKind.TRANSFER },
    ],
  });

  const categories = new Map(
    (await prisma.category.findMany()).map((c) => [c.code, c.id]),
  );

  const finance = await seedUser({
    email: 'finance@finance.local',
    name: 'Анна Петрова',
    role: Role.FINANCE,
    months: 12,
    salaryMinor: 285000,
    freelanceChancePerMonth: 0.7,
    categories,
  });

  await seedUser({
    email: 'viewer@finance.local',
    name: 'Иван Смирнов',
    role: Role.VIEWER,
    months: 12,
    salaryMinor: 165000,
    freelanceChancePerMonth: 0.25,
    categories,
  });

  const txCount = await prisma.transaction.count();
  console.log(`Seeded user ${finance.email} with ${txCount} transactions total across users`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
