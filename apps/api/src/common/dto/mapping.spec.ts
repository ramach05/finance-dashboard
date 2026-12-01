import { TransactionType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { deltaForAccount } from './mapping';

describe('deltaForAccount', () => {
  it('credits increase the balance', () => {
    expect(deltaForAccount({ type: TransactionType.CREDIT, amountMinor: 100, accountId: 'a', counterAccountId: null }, 'a')).toBe(100);
  });

  it('debits decrease the balance', () => {
    expect(deltaForAccount({ type: TransactionType.DEBIT, amountMinor: 100, accountId: 'a', counterAccountId: null }, 'a')).toBe(-100);
  });

  it('a transfer decreases the sending account', () => {
    expect(deltaForAccount({ type: TransactionType.TRANSFER, amountMinor: 100, accountId: 'from', counterAccountId: 'to' }, 'from')).toBe(-100);
  });

  it('a transfer increases the receiving account', () => {
    expect(deltaForAccount({ type: TransactionType.TRANSFER, amountMinor: 100, accountId: 'from', counterAccountId: 'to' }, 'to')).toBe(100);
  });
});
