import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RolesGuard } from './roles.guard';

function contextWithUser(role?: Role) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => (role ? { user: { id: '1', email: 'e', name: 'n', role } } : {}) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows requests without required roles', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextWithUser(Role.VIEWER))).toBe(true);
  });

  it('allows a finance user for the FINANCE role', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.FINANCE]);
    expect(guard.canActivate(contextWithUser(Role.FINANCE))).toBe(true);
  });

  it('forbids a viewer for the FINANCE role', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.FINANCE]);
    expect(() => guard.canActivate(contextWithUser(Role.VIEWER))).toThrow(ForbiddenException);
  });

  it('forbids an unauthenticated request', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.FINANCE]);
    expect(() => guard.canActivate(contextWithUser())).toThrow(ForbiddenException);
  });
});
