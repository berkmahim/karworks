import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * Gates org-admin-only actions (delete posting, team management). Reads the
 * org role ClerkAuthGuard normalized onto `req.auth.orgRole`.
 *
 * Clerk ships the role in two shapes depending on token template: the legacy
 * flat `org_role` ("org:admin") and the compact `o.rol` ("admin", no prefix).
 * We strip the optional `org:` prefix so either shape resolves correctly —
 * otherwise admins on the compact-token shape would be wrongly rejected.
 *
 * Must run AFTER ClerkAuthGuard (which populates req.auth).
 */
@Injectable()
export class OrgAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const role = request.auth.orgRole?.replace(/^org:/, '');
    if (role !== 'admin') {
      throw new ForbiddenException('Organization admin role required');
    }
    return true;
  }
}
