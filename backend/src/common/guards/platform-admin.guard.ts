import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AdminAuthService } from '../../admin/admin-auth.service';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * Requires any platform-admin role and attaches the resolved role to
 * `request.admin`. Must run after `ClerkAuthGuard`, which provides
 * `request.auth.sub`.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly adminAuth: AdminAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const admin = await this.adminAuth.resolve(request.auth.sub);
    if (!admin) {
      throw new ForbiddenException('Platform admin access required');
    }
    request.admin = admin;
    return true;
  }
}
