import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';

export interface UpsertOrgMembershipInput {
  clerkOrgId: string;
  clerkUserId: string;
  role: string;
  email?: string | null;
}

/**
 * Stores a lightweight local snapshot of Clerk organization memberships.
 * Clerk remains the source of truth for auth and invites; this service gives
 * the product queryable seat counts and an audit-friendly revocation trail.
 */
@Injectable()
export class OrgMembersService {
  private readonly logger = new Logger(OrgMembersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Upsert one organization membership from a signed Clerk webhook event.
   */
  async upsertMembership(input: UpsertOrgMembershipInput): Promise<void> {
    await retryOnUniqueConflict(() =>
      this.prisma.orgMember.upsert({
        where: {
          clerkOrgId_clerkUserId: {
            clerkOrgId: input.clerkOrgId,
            clerkUserId: input.clerkUserId,
          },
        },
        create: {
          clerkOrgId: input.clerkOrgId,
          clerkUserId: input.clerkUserId,
          role: input.role,
          email: input.email ?? null,
        },
        update: {
          role: input.role,
          email: input.email ?? null,
        },
      }),
    );
  }

  /**
   * Remove a local membership snapshot when Clerk tells us the member left or
   * was removed. Missing rows are harmless because webhook delivery is at
   * least once and may arrive out of order.
   */
  async removeMembership(
    clerkOrgId: string,
    clerkUserId: string,
  ): Promise<void> {
    await this.prisma.orgMember.deleteMany({
      where: { clerkOrgId, clerkUserId },
    });
  }

  /**
   * Remove every local membership row for an organization deleted in Clerk.
   */
  async removeOrganization(clerkOrgId: string): Promise<void> {
    const result = await this.prisma.orgMember.deleteMany({
      where: { clerkOrgId },
    });
    this.logger.log(
      `Removed ${result.count} organization membership snapshots for ${clerkOrgId}`,
    );
  }

  /**
   * Count currently known members for soft seat tracking.
   */
  countForOrg(clerkOrgId: string): Promise<number> {
    return this.prisma.orgMember.count({ where: { clerkOrgId } });
  }
}
