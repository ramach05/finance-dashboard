import { describe, expect, it } from 'vitest';
import { signedAmountMinor, type Transaction } from './models';

function tx(type: Transaction['type'], amountMinor: number): Transaction {
  return {
    id: '1',
    type,
    amountMinor,
    currency: 'RUB',
    description: 't',
    counterparty: null,
    occurredAt: '',
    createdAt: '',
    account: { id: 'a', name: 'a', type: 'CURRENT' },
    counterAccount: null,
    category: null,
  };
}

describe('signedAmountMinor', () => {
  it('credits are positive', () => {
    expect(signedAmountMinor(tx('CREDIT', 100))).toBe(100);
  });

  it('debits are negative', () => {
    expect(signedAmountMinor(tx('DEBIT', 100))).toBe(-100);
  });

  it('transfers do not change net worth', () => {
    expect(signedAmountMinor(tx('TRANSFER', 100))).toBe(0);
  });
});
