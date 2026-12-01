import { Account, AccountType, Category, Transaction } from '@prisma/client';
import { AccountDto } from '../../accounts/dto/account.dto';
import { AccountRefDto, CategoryRefDto, TransactionDto } from '../../transactions/dto/transaction.dto';

type TransactionDeltaRow = Pick<Transaction, 'type' | 'amountMinor' | 'accountId' | 'counterAccountId'>;

export function deltaForAccount(row: TransactionDeltaRow, accountId: string): number {
  switch (row.type) {
    case 'CREDIT':
      return row.amountMinor;
    case 'DEBIT':
      return -row.amountMinor;
    default:
      return row.counterAccountId === accountId ? row.amountMinor : -row.amountMinor;
  }
}

export function mapAccount(account: Account): AccountDto {
  const dto = new AccountDto();
  dto.id = account.id;
  dto.name = account.name;
  dto.type = account.type;
  dto.currency = account.currency;
  dto.balanceMinor = account.balanceMinor;
  dto.createdAt = account.createdAt.toISOString();
  return dto;
}

export type TransactionWithRelations = Transaction & {
  account: Account;
  counterAccount: Account | null;
  category: Category | null;
};

function toRef(account: Account): AccountRefDto {
  const ref = new AccountRefDto();
  ref.id = account.id;
  ref.name = account.name;
  ref.type = account.type as AccountType;
  return ref;
}

export function mapTransaction(tx: TransactionWithRelations): TransactionDto {
  const dto = new TransactionDto();
  dto.id = tx.id;
  dto.type = tx.type;
  dto.amountMinor = tx.amountMinor;
  dto.currency = tx.currency;
  dto.description = tx.description;
  dto.counterparty = tx.counterparty;
  dto.occurredAt = tx.occurredAt.toISOString();
  dto.createdAt = tx.createdAt.toISOString();
  dto.account = toRef(tx.account);
  dto.counterAccount = tx.counterAccount ? toRef(tx.counterAccount) : null;
  dto.category = tx.category
    ? Object.assign(new CategoryRefDto(), {
        id: tx.category.id,
        code: tx.category.code,
        name: tx.category.name,
        color: tx.category.color,
      })
    : null;
  return dto;
}
