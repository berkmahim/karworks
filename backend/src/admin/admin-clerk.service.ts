import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createClerkClient } from '@clerk/backend';
import type { User } from '@clerk/backend';
import { PlatformAdminRole } from '@prisma/client';

export interface ClerkInvitationResult {
  id: string | null;
}

/**
 * Thin boundary around Clerk's backend API for platform-admin invitations and
 * account linking. Keeping this wrapper small makes admin services testable
 * without mocking the full Clerk SDK.
 */
@Injectable()
export class AdminClerkService {
  private readonly logger = new Logger(AdminClerkService.name);

  async createApplicationInvitation(input: {
    email: string;
    role: PlatformAdminRole;
    notify: boolean;
  }): Promise<ClerkInvitationResult> {
    const client = this.client();
    const invitation = await client.invitations.createInvitation({
      emailAddress: input.email,
      notify: input.notify,
      ignoreExisting: true,
      publicMetadata: {
        platformAdminRole: input.role,
        platform: 'karworks-admin',
      },
      redirectUrl: this.adminRedirectUrl(),
      templateSlug: 'invitation',
    });
    return { id: invitation.id ?? null };
  }

  async primaryVerifiedEmail(clerkUserId: string): Promise<string | null> {
    try {
      const user = await this.client().users.getUser(clerkUserId);
      const email = this.primaryEmail(user);
      return email ? this.normalizeEmail(email) : null;
    } catch (error) {
      this.logger.warn(
        `Could not resolve Clerk email for admin link ${clerkUserId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private client() {
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
      throw new BadRequestException('CLERK_SECRET_KEY is not configured');
    }
    return createClerkClient({ secretKey });
  }

  private primaryEmail(user: User): string | null {
    const primary = user.emailAddresses.find(
      (email) => email.id === user.primaryEmailAddressId,
    );
    return primary?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? null;
  }

  private adminRedirectUrl(): string | undefined {
    const explicit = process.env.ADMIN_INVITE_REDIRECT_URL?.trim();
    if (explicit) return explicit;
    const frontend = process.env.FRONTEND_URL?.split(',')[0]?.trim();
    return frontend ? `${frontend.replace(/\/$/, '')}/admin` : undefined;
  }
}
