import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformAdminRole } from '@prisma/client';
import { AdminRolesGuard } from './admin-roles.guard';
import type { AuthenticatedRequest } from '../types/authenticated-request';

function makeContext(request: AuthenticatedRequest): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;
}

describe('AdminRolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows any platform admin when no roles metadata is declared', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const guard = new AdminRolesGuard(reflector);

    expect(
      guard.canActivate(
        makeContext({
          auth: { sub: 'user_support' },
          admin: { role: PlatformAdminRole.SUPPORT, source: 'db' },
        } as AuthenticatedRequest),
      ),
    ).toBe(true);
  });

  it('allows SUPER_ADMIN through privileged routes', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue([PlatformAdminRole.SUPER_ADMIN]);
    const guard = new AdminRolesGuard(reflector);

    expect(
      guard.canActivate(
        makeContext({
          auth: { sub: 'user_super' },
          admin: { role: PlatformAdminRole.SUPER_ADMIN, source: 'env' },
        } as AuthenticatedRequest),
      ),
    ).toBe(true);
  });

  it('rejects SUPPORT when a route requires SUPER_ADMIN', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue([PlatformAdminRole.SUPER_ADMIN]);
    const guard = new AdminRolesGuard(reflector);

    expect(() =>
      guard.canActivate(
        makeContext({
          auth: { sub: 'user_support' },
          admin: { role: PlatformAdminRole.SUPPORT, source: 'db' },
        } as AuthenticatedRequest),
      ),
    ).toThrow(ForbiddenException);
  });
});
