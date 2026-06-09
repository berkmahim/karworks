import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PlatformAdminRole } from '@prisma/client';
import { PlatformAdminGuard } from './platform-admin.guard';
import { AdminAuthService } from '../../admin/admin-auth.service';
import type { AuthenticatedRequest } from '../types/authenticated-request';

function makeContext(request: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;
}

describe('PlatformAdminGuard', () => {
  const adminAuth = {
    resolve: jest.fn(),
  } as unknown as AdminAuthService;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows platform admins and attaches req.admin', async () => {
    jest.spyOn(adminAuth, 'resolve').mockResolvedValue({
      role: PlatformAdminRole.SUPPORT,
      source: 'db',
    });
    const request = {
      auth: { sub: 'user_support' },
    } as AuthenticatedRequest;

    const guard = new PlatformAdminGuard(adminAuth);

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(request.admin).toEqual({
      role: PlatformAdminRole.SUPPORT,
      source: 'db',
    });
  });

  it('rejects callers without a platform-admin grant', async () => {
    jest.spyOn(adminAuth, 'resolve').mockResolvedValue(null);
    const request = {
      auth: { sub: 'user_candidate' },
    } as AuthenticatedRequest;

    const guard = new PlatformAdminGuard(adminAuth);

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
