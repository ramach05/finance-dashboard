import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Account, AccountType, Category, CategoryKind, Transaction, TransactionType } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionsService, buildTransactionOrderBy, buildTransactionWhere } from './transactions.service';
import { TransactionQueryDto } from './dto/transaction-query.dto';

interface TxAntiCorruptionDouble {
  account: { findFirst: ReturnType<typeof vi.fn> };
  category: { findUnique: ReturnType<typeof vi.fn> };
  transaction: { findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
}

function makeAccount(id: string, overrides?: Partial<Account>): Account {
  return {
    id,
    userId: 'user-1',
    name: 'Расчетный',
    type: AccountType.CURRENT,
    currency: 'RUB',
    balanceMinor: 100000,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeCategory(id: string, kind: CategoryKind): Category {
  return { id, code: `c-${id}`, name: 'Категория', kind, color: '#fff' };
}

function makeTxRow(id: string): Transaction {
  return {
    id,
    userId: 'user-1',
    accountId: 'acc-1',
    counterAccountId: null,
    categoryId: 'cat-1',
    type: TransactionType.DEBIT,
    amountMinor: 12345,
    currency: 'RUB',
    description: 'Покупка',
    counterparty: 'Пятерочка',
    groupId: null,
    occurredAt: new Date('2026-11-01T10:00:00Z'),
    createdAt: new Date('2026-11-01T10:00:00Z'),
  };
}

describe('buildTransactionWhere', () => {
  const base = new TransactionQueryDto();

  it('always scopes by user', () => {
    expect(buildTransactionWhere('user-1', base)).toEqual({ userId: 'user-1' });
  });

  it('maps type, account and category filters', () => {
    const q = { ...base, type: TransactionType.TRANSFER, accountId: 'acc-9', categoryId: 'cat-9' };
    const where = buildTransactionWhere('user-1', q);
    expect(where.type).toBe(TransactionType.TRANSFER);
    expect(where.OR).toEqual([{ accountId: 'acc-9' }, { counterAccountId: 'acc-9' }]);
    expect(where.categoryId).toBe('cat-9');
  });

  it('builds an occurredAt range', () => {
    const q = { ...base, from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z' };
    const where = buildTransactionWhere('user-1', q);
    expect(where.occurredAt).toEqual({ gte: new Date('2026-01-01T00:00:00Z'), lte: new Date('2026-02-01T00:00:00Z') });
  });

  it('keeps search separate from account filters via AND', () => {
    const q = { ...base, accountId: 'acc-1', search: 'ПЯТЕР' };
    const where = buildTransactionWhere('user-1', q);
    expect(where.AND).toEqual([{ OR: [{ description: { contains: 'ПЯТЕР', mode: 'insensitive' } }, { counterparty: { contains: 'ПЯТЕР', mode: 'insensitive' } }] }]);
    expect(where.OR).toEqual([{ accountId: 'acc-1' }, { counterAccountId: 'acc-1' }]);
  });
});

describe('buildTransactionOrderBy', () => {
  it('defaults to newest first', () => {
    expect(buildTransactionOrderBy(new TransactionQueryDto())).toEqual([{ occurredAt: 'desc' }, { createdAt: 'desc' }]);
  });

  it('honors amount asc', () => {
    expect(buildTransactionOrderBy({ ...new TransactionQueryDto(), sortBy: 'amount', sortDir: 'asc' })).toEqual([
      { amount: 'asc' },
      { createdAt: 'asc' },
    ]);
  });
});

describe('TransactionsService', () => {
  let double: TxAntiCorruptionDouble;
  let service: TransactionsService;
  let updatedAccounts: { id: string; delta: number }[];
  let createdRows: Record<string, unknown>[];

  beforeEach(() => {
    updatedAccounts = [];
    createdRows = [];
    double = {
      account: { findFirst: vi.fn().mockResolvedValue(makeAccount('acc-1')) },
      category: { findUnique: vi.fn().mockResolvedValue(makeCategory('cat-1', CategoryKind.EXPENSE)) },
      transaction: { findMany: vi.fn(), count: vi.fn() },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          account: {
            update: vi.fn(async ({ where, data }: { where: { id: string }; data: { balanceMinor: { increment?: number; decrement?: number } } }) => {
              const delta = data.balanceMinor.increment ?? -(data.balanceMinor.decrement ?? 0);
              updatedAccounts.push({ id: where.id, delta });
              return makeAccount(where.id);
            }),
          },
          transaction: {
            create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
              createdRows.push(data);
              const row = { ...makeTxRow('new-tx'), ...data, occurredAt: new Date(), createdAt: new Date() } as unknown as Transaction;
              return {
                ...row,
                account: makeAccount(String(data.accountId)),
                counterAccount: data.counterAccountId ? makeAccount(String(data.counterAccountId)) : null,
                category: makeCategory('cat-1', CategoryKind.EXPENSE),
              };
            }),
          },
        }),
      ),
    };
    // Double implements only the service surface used here; unit boundary mock
    service = new TransactionsService(double as unknown as PrismaService);
  });

  it('lists a page with meta', async () => {
    double.transaction.findMany.mockResolvedValue([
      { ...makeTxRow('t1'), account: makeAccount('acc-1'), counterAccount: null, category: makeCategory('cat-1', CategoryKind.EXPENSE) },
    ]);
    double.transaction.count.mockResolvedValue(41);
    const q = new TransactionQueryDto();
    q.page = 2;
    q.size = 20;
    const page = await service.list('user-1', q);
    expect(page.meta).toEqual({ page: 2, pageSize: 20, total: 41, totalPages: 3 });
    expect(double.transaction.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20 }));
    expect(page.items[0]?.amountMinor).toBe(12345);
  });

  it('creates a debit: decrements balance and stores the row', async () => {
    const dto = {
      accountId: 'acc-1',
      categoryId: 'cat-1',
      type: TransactionType.DEBIT,
      amountMinor: 5000,
      description: 'Такси домой',
    };
    const result = await service.create('user-1', dto);
    expect(updatedAccounts).toEqual([{ id: 'acc-1', delta: -5000 }]);
    expect(createdRows[0]).toMatchObject({ type: TransactionType.DEBIT, amountMinor: 5000, userId: 'user-1' });
    expect(result.amountMinor).toBe(5000);
  });

  it('rejects a category with the wrong kind', async () => {
    double.category.findUnique.mockResolvedValue(makeCategory('cat-2', CategoryKind.INCOME));
    await expect(
      service.create('user-1', {
        accountId: 'acc-1',
        categoryId: 'cat-2',
        type: TransactionType.DEBIT,
        amountMinor: 100,
        description: 'Невалид',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a foreign account', async () => {
    double.account.findFirst.mockResolvedValue(null);
    await expect(
      service.create('user-1', {
        accountId: 'acc-hacker',
        categoryId: 'cat-1',
        type: TransactionType.DEBIT,
        amountMinor: 100,
        description: 'Чужой счет',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('transfers atomically: two balance updates and one row with both accounts', async () => {
    double.account.findFirst
      .mockResolvedValueOnce(makeAccount('acc-from'))
      .mockResolvedValueOnce(makeAccount('acc-to'));
    const result = await service.transfer('user-1', {
      fromAccountId: 'acc-from',
      toAccountId: 'acc-to',
      amountMinor: 25000,
      description: 'В копилку',
    });
    expect(updatedAccounts).toEqual([
      { id: 'acc-from', delta: -25000 },
      { id: 'acc-to', delta: 25000 },
    ]);
    expect(createdRows[0]).toMatchObject({ type: TransactionType.TRANSFER, accountId: 'acc-from', counterAccountId: 'acc-to' });
    expect(createdRows[0]?.groupId).toBeTruthy();
    expect(result.counterAccount?.id).toBe('acc-to');
  });

  it('rejects transferring to the same account', async () => {
    await expect(
      service.transfer('user-1', { fromAccountId: 'acc-1', toAccountId: 'acc-1', amountMinor: 100, description: 'В никуда' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a transfer to a foreign account', async () => {
    double.account.findFirst
      .mockResolvedValueOnce(makeAccount('acc-own'))
      .mockResolvedValueOnce(null);
    await expect(
      service.transfer('user-1', { fromAccountId: 'acc-own', toAccountId: 'acc-victim', amountMinor: 100, description: 'Перевод' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
