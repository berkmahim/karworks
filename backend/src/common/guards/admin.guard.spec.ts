import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AdminGuard } from './admin.guard';

function ctx(sub: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ auth: { sub } }) }),
  } as unknown as ExecutionContext;
}

describe('AdminGuard', () => {
  const guard = new AdminGuard();
  const original = process.env.ADMIN_USER_IDS;

  afterEach(() => {
    process.env.ADMIN_USER_IDS = original;
  });

  it('allows a listed admin (tolerating whitespace)', () => {
    process.env.ADMIN_USER_IDS = 'user_a, user_admin ,user_b';
    expect(guard.canActivate(ctx('user_admin'))).toBe(true);
  });

  it('rejects a caller not on the list', () => {
    process.env.ADMIN_USER_IDS = 'user_a';
    expect(() => guard.canActivate(ctx('user_x'))).toThrow(ForbiddenException);
  });

  it('rejects everyone when ADMIN_USER_IDS is unset', () => {
    delete process.env.ADMIN_USER_IDS;
    expect(() => guard.canActivate(ctx('user_a'))).toThrow(ForbiddenException);
  });
});
