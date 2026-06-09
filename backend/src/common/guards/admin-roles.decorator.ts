import { SetMetadata } from '@nestjs/common';
import { PlatformAdminRole } from '@prisma/client';

export const ADMIN_ROLES_KEY = 'platformAdminRoles';

/**
 * Declares which platform-admin roles can call a route. SUPER_ADMIN always
 * passes; SUPPORT must be explicitly included.
 */
export const AdminRoles = (...roles: PlatformAdminRole[]) =>
  SetMetadata(ADMIN_ROLES_KEY, roles);
