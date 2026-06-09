import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformAdminRole } from '@prisma/client';
import type { AuthenticatedRequest } from '../types/authenticated-request';
import { ADMIN_ROLES_KEY } from './admin-roles.decorator';

/**
 * Enforces method/class-level platform-admin role metadata. Routes without
 * `@AdminRoles(...)` allow any platform admin that passed PlatformAdminGuard.
 */
@Injectable()
export class AdminRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<PlatformAdminRole[]>(
      ADMIN_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const role = request.admin?.role;
    if (!role) {
      throw new ForbiddenException('Platform admin access required');
    }
    if (role === PlatformAdminRole.SUPER_ADMIN || required.includes(role)) {
      return true;
    }
    throw new ForbiddenException('Insufficient platform admin role');
  }
}
