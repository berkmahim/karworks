import { Injectable } from '@nestjs/common';
import { PlatformAdminRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ResolvedPlatformAdmin {
  role: PlatformAdminRole;
  source: 'db' | 'env';
}

/**
 * Resolves platform-admin access independently from product roles.
 *
 * `ADMIN_USER_IDS` remains a break-glass SUPER_ADMIN allow-list so the first
 * operator can access `/admin` before the database roster is populated.
 */
@Injectable()
export class AdminAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(clerkUserId: string): Promise<ResolvedPlatformAdmin | null> {
    if (this.envAdminIds().includes(clerkUserId)) {
      return { role: PlatformAdminRole.SUPER_ADMIN, source: 'env' };
    }

    const row = await this.prisma.platformAdmin.findUnique({
      where: { clerkUserId },
      select: { role: true },
    });
    if (!row) return null;
    return { role: row.role, source: 'db' };
  }

  /** The break-glass SUPER_ADMIN allow-list from `ADMIN_USER_IDS`. */
  envAdminIds(): string[] {
    return (process.env.ADMIN_USER_IDS ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  isEnvAdmin(clerkUserId: string): boolean {
    return this.envAdminIds().includes(clerkUserId);
  }
}
