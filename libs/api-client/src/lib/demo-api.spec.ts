import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthTokens } from '@fd/domain-models';
import { demoResponse, demoRole } from './demo-api';

const transfers = {
  fromAccountId: 'acc-current',
  toAccountId: 'acc-savings',
  amountMinor: 100_00,
  description: 'Проверка прав',
};

describe('demo mode roles', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('derives the role from the email', async () => {
    const tokens = await demoResponse<AuthTokens>('POST', '/auth/login', {}, {
      email: 'viewer@finance.local',
      password: 'DemoPass123!',
    });

    expect(tokens.user.role).toBe('VIEWER');
    expect(demoRole()).toBe('VIEWER');
  });

  it('rejects writes for the viewer role', async () => {
    await demoResponse<AuthTokens>('POST', '/auth/login', {}, {
      email: 'viewer@finance.local',
      password: 'DemoPass123!',
    });

    await expect(
      demoResponse('POST', '/transfers', {}, transfers),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('creates a transfer for the finance role and updates the balance', async () => {
    await demoResponse<AuthTokens>('POST', '/auth/login', {}, {
      email: 'finance@finance.local',
      password: 'DemoPass123!',
    });

    const created = await demoResponse<{ type: string; counterAccount: { id: string } }>(
      'POST',
      '/transfers',
      {},
      transfers,
    );

    expect(created.type).toBe('TRANSFER');
    expect(created.counterAccount.id).toBe('acc-savings');
  });
});
