import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { JwtAuthGuard } from './jwt-auth.guard';

function contextFor(headers: Record<string, string>) {
  const request: { headers: Record<string, string>; user?: unknown } = { headers };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const guard = new JwtAuthGuard(jwt);

  it('rejects a missing authorization header', async () => {
    await expect(guard.canActivate(contextFor({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a non-bearer header', async () => {
    await expect(guard.canActivate(contextFor({ authorization: 'Basic abc' }))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a forged token', async () => {
    const other = new JwtService({ secret: 'another-secret' });
    const token = await other.signAsync({ sub: '1', email: 'a@b.c', name: 'A', role: Role.VIEWER });
    await expect(guard.canActivate(contextFor({ authorization: `Bearer ${token}` }))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts a valid token and attaches the user', async () => {
    const token = await jwt.signAsync({ sub: 'uid-1', email: 'a@b.c', name: 'Ann', role: Role.FINANCE });
    const ctx = contextFor({ authorization: `Bearer ${token}` });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(ctx.switchToHttp().getRequest().user).toEqual({ id: 'uid-1', email: 'a@b.c', name: 'Ann', role: Role.FINANCE });
  });
});
