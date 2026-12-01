import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { hashPassword } from './password.util';
import { PrismaService } from '../prisma/prisma.service';

interface UserRow extends Pick<User, 'id' | 'email' | 'name' | 'role'> {
  passwordHash: string;
}

function makeUser(overrides?: Partial<UserRow>): UserRow {
  return {
    id: 'user-1',
    email: 'finance@finance.local',
    name: 'Ann',
    role: Role.FINANCE,
    passwordHash: hashPassword('DemoPass123!'),
    ...overrides,
  };
}

interface PrismaDouble {
  user: { findUnique: ReturnType<typeof vi.fn> };
  refreshToken: { create: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; updateMany: ReturnType<typeof vi.fn> };
}

describe('AuthService', () => {
  let prismaDouble: PrismaDouble;
  let service: AuthService;
  let storedTokens: { id: string; tokenHash: string; revokedAt: Date | null; expiresAt: Date; userId: string }[];

  beforeEach(() => {
    storedTokens = [];
    prismaDouble = {
      user: { findUnique: vi.fn() },
      refreshToken: {
        create: vi.fn(async ({ data }: { data: { tokenHash: string; expiresAt: Date; userId: string } }) => {
          const row = { id: `rt-${storedTokens.length + 1}`, ...data, revokedAt: null };
          storedTokens.push(row);
          return row;
        }),
        findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
          const row = storedTokens.find((t) => t.tokenHash === where.tokenHash);
          return row ? { ...row, user: makeUser() } : null;
        }),
        update: vi.fn(async ({ where, data }: { where: { id: string }; data: { revokedAt: Date; replacedBy: string | null } }) => {
          const row = storedTokens.find((t) => t.id === where.id);
          if (row) {
            row.revokedAt = data.revokedAt;
          }
          return row;
        }),
        updateMany: vi.fn(async ({ where, data }: { where: { tokenHash: string }; data: { revokedAt: Date } }) => {
          const row = storedTokens.find((t) => t.tokenHash === where.tokenHash);
          if (row && !row.revokedAt) {
            row.revokedAt = data.revokedAt;
          }
          return { count: row ? 1 : 0 };
        }),
      },
    };
    // Double implements only the service surface used here; unit boundary mock
    const prisma = prismaDouble as unknown as PrismaService;
    service = new AuthService(prisma, new JwtService({ secret: 'test-secret' }));
  });

  it('logs in with valid credentials and stores a hashed refresh token', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(makeUser());
    const result = await service.login('finance@finance.local', 'DemoPass123!');
    expect(result.user.email).toBe('finance@finance.local');
    expect(result.accessToken.split('.')).toHaveLength(3);
    expect(result.expiresIn).toBeGreaterThan(0);
    expect(storedTokens).toHaveLength(1);
    expect(storedTokens[0].tokenHash).not.toBe(result.refreshToken);
    expect(storedTokens[0].tokenHash.length).toBe(64);
  });

  it('rejects a wrong password without leaking which part failed', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(makeUser());
    await expect(service.login('finance@finance.local', 'wrong')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(storedTokens).toHaveLength(0);
  });

  it('rejects an unknown user', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(null);
    await expect(service.login('ghost@finance.local', 'x')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rotates refresh tokens: old one becomes revoked after refresh', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(makeUser());
    const first = await service.login('finance@finance.local', 'DemoPass123!');
    const second = await service.refresh(first.refreshToken);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(storedTokens).toHaveLength(2);
    const oldRow = storedTokens.find((t) => t.tokenHash !== storedTokens[1].tokenHash);
    expect(oldRow?.revokedAt).toBeInstanceOf(Date);
  });

  it('rejects an already revoked refresh token', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(makeUser());
    const first = await service.login('finance@finance.local', 'DemoPass123!');
    await service.logout(first.refreshToken);
    await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('issues a decodable access token with the user payload', async () => {
    prismaDouble.user.findUnique.mockResolvedValue(makeUser());
    const { accessToken } = await service.login('finance@finance.local', 'DemoPass123!');
    const payload = await new JwtService({ secret: 'test-secret' }).verifyAsync<{ sub: string; role: Role }>(accessToken);
    expect(payload.sub).toBe('user-1');
    expect(payload.role).toBe(Role.FINANCE);
  });
});
