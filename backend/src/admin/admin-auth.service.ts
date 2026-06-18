import { Injectable } from '@nestjs/common';
import { PlatformAdminRole, PlatformAdminStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdminClerkService } from './admin-clerk.service';

export interface ResolvedPlatformAdmin {
  adminId: string | null;
  email: string | null;
  clerkUserId: string;
  role: PlatformAdminRole;
  status: PlatformAdminStatus;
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly clerk: AdminClerkService,
  ) {}

  async resolve(clerkUserId: string): Promise<ResolvedPlatformAdmin | null> {
    if (this.envAdminIds().includes(clerkUserId)) {
      return {
        adminId: null,
        email: null,
        clerkUserId,
        role: PlatformAdminRole.SUPER_ADMIN,
        status: PlatformAdminStatus.ACTIVE,
        source: 'env',
      };
    }

    const row = await this.prisma.platformAdmin.findUnique({
      where: { clerkUserId },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
        role: true,
        status: true,
      },
    });
    if (row) {
      return this.toResolved(row);
    }

    const email = await this.clerk.primaryVerifiedEmail(clerkUserId);
    if (!email) return null;

    const invited = await this.prisma.platformAdmin.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
        role: true,
        status: true,
      },
    });
    if (!invited || invited.status === PlatformAdminStatus.SUSPENDED) {
      return null;
    }

    const linked = await this.prisma.platformAdmin.update({
      where: { id: invited.id },
      data: {
        clerkUserId,
        status: PlatformAdminStatus.ACTIVE,
        invitationAcceptedAt:
          invited.status === PlatformAdminStatus.INVITED
            ? new Date()
            : undefined,
      },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
        role: true,
        status: true,
      },
    });
    return this.toResolved(linked);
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

  private toResolved(row: {
    id: string;
    email: string | null;
    clerkUserId: string | null;
    role: PlatformAdminRole;
    status: PlatformAdminStatus;
  }): ResolvedPlatformAdmin | null {
    if (row.status === PlatformAdminStatus.SUSPENDED || !row.clerkUserId) {
      return null;
    }
    return {
      adminId: row.id,
      email: row.email,
      clerkUserId: row.clerkUserId,
      role: row.role,
      status: row.status,
      source: 'db',
    };
  }
}
