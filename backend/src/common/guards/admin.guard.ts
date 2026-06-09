import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * Gates platform-admin-only actions (e.g. minting coupons). A caller is an
 * admin iff their Clerk user id is listed in the `ADMIN_USER_IDS` env var
 * (comma-separated). Empty/unset ⇒ nobody is an admin, so the surface is closed
 * by default.
 *
 * Must run AFTER ClerkAuthGuard (which populates `req.auth.sub`). Parsed per
 * request so the allow-list can change without a redeploy in dev.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const admins = (process.env.ADMIN_USER_IDS ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    if (!admins.includes(request.auth.sub)) {
      throw new ForbiddenException('Platform admin access required');
    }
    return true;
  }
}
