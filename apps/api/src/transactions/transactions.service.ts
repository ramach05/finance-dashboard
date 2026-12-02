import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CategoryKind, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { buildPage, PageMetaDto } from '../common/dto/page.dto';
import { mapAccount, mapTransaction, TransactionWithRelations } from '../common/dto/mapping';
import { AccountDto } from '../accounts/dto/account.dto';
import { TransactionDto } from './dto/transaction.dto';
import { CreateTransferDto, CreateTransactionDto, TransactionQueryDto } from './dto/transaction-query.dto';

export interface Page<T> {
  items: T[];
  meta: PageMetaDto;
}

export function buildTransactionWhere(userId: string, q: TransactionQueryDto): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { userId };
  if (q.type) {
    where.type = q.type;
  }
  if (q.accountId) {
    where.OR = [{ accountId: q.accountId }, { counterAccountId: q.accountId }];
  }
  if (q.categoryId) {
    where.categoryId = q.categoryId;
  }
  if (q.from || q.to) {
    where.occurredAt = {
      ...(q.from ? { gte: new Date(q.from) } : {}),
      ...(q.to ? { lte: new Date(q.to) } : {}),
    };
  }
  if (q.search) {
    const contains = { contains: q.search, mode: 'insensitive' as const };
    where.AND = [{ OR: [{ description: contains }, { counterparty: contains }] }];
  }
  return where;
}

/** Сортировка списка: выборка по дате нестабильна в пределах одного дня, поэтому добавлен
 * второй ключ, иначе строки переставляются между страницами. */
export function buildTransactionOrderBy(q: TransactionQueryDto): Prisma.TransactionOrderByWithRelationInput[] {
  const field = q.sortBy ?? 'occurredAt';
  const dir = q.sortDir ?? 'desc';
  return [{ [field]: dir }, { createdAt: dir }];
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, q: TransactionQueryDto): Promise<Page<TransactionDto>> {
    const where = buildTransactionWhere(userId, q);
    const [items, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy: buildTransactionOrderBy(q),
        skip: (q.page - 1) * q.size,
        take: q.size,
        include: { account: true, counterAccount: true, category: true },
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return buildPage(items.map(mapTransaction), total, q.page, q.size);
  }

  async recent(userId: string, take: number): Promise<TransactionDto[]> {
    const rows: TransactionWithRelations[] = await this.prisma.transaction.findMany({
      where: { userId },
      orderBy: { occurredAt: 'desc' },
      take,
      include: { account: true, counterAccount: true, category: true },
    });
    return rows.map(mapTransaction);
  }

  async create(userId: string, dto: CreateTransactionDto): Promise<TransactionDto> {
    const account = await this.prisma.account.findFirst({ where: { id: dto.accountId, userId } });
    if (!account) {
      throw new NotFoundException('Счет не найден');
    }
    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
    const expectedKind = dto.type === TransactionType.DEBIT ? CategoryKind.EXPENSE : CategoryKind.INCOME;
    if (!category || category.kind !== expectedKind) {
      throw new BadRequestException('Категория не соответствует типу операции');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.account.update({
        where: { id: account.id },
        data: { balanceMinor: { increment: dto.type === TransactionType.CREDIT ? dto.amountMinor : -dto.amountMinor } },
      });
      const row = await tx.transaction.create({
        data: {
          userId,
          accountId: account.id,
          categoryId: category.id,
          type: dto.type,
          amountMinor: dto.amountMinor,
          currency: account.currency,
          description: dto.description,
          counterparty: dto.counterparty ?? null,
          occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
        },
        include: { account: true, counterAccount: true, category: true },
      });
      return row;
    });
    return mapTransaction(created);
  }

  async transfer(userId: string, dto: CreateTransferDto): Promise<TransactionDto> {
    if (dto.fromAccountId === dto.toAccountId) {
      throw new BadRequestException('Счета отправителя и получателя должны различаться');
    }
    const [from, to] = await Promise.all([
      this.prisma.account.findFirst({ where: { id: dto.fromAccountId, userId } }),
      this.prisma.account.findFirst({ where: { id: dto.toAccountId, userId } }),
    ]);
    if (!from || !to) {
      throw new NotFoundException('Счет не найден');
    }
    if (from.currency !== to.currency) {
      throw new BadRequestException('Переводы между счетами в разных валютах недоступны');
    }
    const transferCategory = await this.prisma.category.findUnique({ where: { code: 'transfer' } });

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.account.update({ where: { id: from.id }, data: { balanceMinor: { decrement: dto.amountMinor } } });
      await tx.account.update({ where: { id: to.id }, data: { balanceMinor: { increment: dto.amountMinor } } });
      return tx.transaction.create({
        data: {
          userId,
          accountId: from.id,
          counterAccountId: to.id,
          categoryId: transferCategory?.id ?? null,
          type: TransactionType.TRANSFER,
          amountMinor: dto.amountMinor,
          currency: from.currency,
          description: dto.description,
          counterparty: to.name,
          groupId: crypto.randomUUID(),
          occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
        },
        include: { account: true, counterAccount: true, category: true },
      });
    });
    return mapTransaction(created);
  }

  async accountsOf(userId: string): Promise<AccountDto[]> {
    const accounts = await this.prisma.account.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    return accounts.map(mapAccount);
  }
}
