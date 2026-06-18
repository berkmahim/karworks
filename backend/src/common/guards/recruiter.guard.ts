import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  OrganizationAccountStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * RecruiterGuard gates the recruiter panel's write/management endpoints.
 *
 * Two conditions must both hold:
 *   1. The authenticated user has the platform RECRUITER role (read from the
 *      User record — the source of truth, synced from Clerk publicMetadata via
 *      the webhook). We deliberately do NOT trust a role claim in the JWT here.
 *   2. The session has an active Clerk Organization (`req.auth.orgId`). Job
 *      postings and candidate data are tenant-scoped, so a recruiter with no
 *      org selected has no tenant to act within.
 *
 * MUST be listed AFTER ClerkAuthGuard in `@UseGuards(...)` so `req.auth` is
 * already populated when this runs.
 */
@Injectable()
export class RecruiterGuard implements CanActivate {
  private readonly logger = new Logger(RecruiterGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = req.auth?.sub;

    if (!userId) {
      // Should never happen if ClerkAuthGuard ran first, but fail closed.
      throw new ForbiddenException('Authentication context missing');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (!user || user.role !== UserRole.RECRUITER) {
      throw new ForbiddenException('Recruiter role required');
    }

    if (!req.auth.orgId) {
      throw new ForbiddenException(
        'Select or create an organization before managing job postings',
      );
    }

    const settings = await this.prisma.recruiterOrgSettings.findUnique({
      where: { clerkOrgId: req.auth.orgId },
      select: { status: true },
    });
    if (settings?.status === OrganizationAccountStatus.SUSPENDED) {
      throw new ForbiddenException('This organization has been suspended');
    }

    return true;
  }
}
