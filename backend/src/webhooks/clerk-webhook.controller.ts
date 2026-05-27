import {
  Controller,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { verifyWebhook } from '@clerk/backend/webhooks';
import { UserRole } from '@prisma/client';
import { UsersService } from '../users/users.service';
import { OrgMembersService } from '../org/org-members.service';

/**
 * Inbound webhook from Clerk.
 *
 * Clerk is the source of truth for auth identities; this webhook keeps
 * the platform `User` table in sync asynchronously the moment Clerk
 * creates / updates / deletes a user — instead of relying solely on the
 * request-time `ensureUserExists` self-heal.
 *
 * `ensureUserExists` is deliberately kept as a fallback rather than
 * removed: webhooks can be delayed or dropped (network blip, our
 * downtime), and a brand-new user can hit the app in the seconds before
 * the `user.created` event lands. The webhook is the primary, reliable
 * sync path; the self-heal is the safety net for that race.
 *
 * Configuration:
 *  - `CLERK_WEBHOOK_SECRET` — the signing secret from the Clerk
 *    dashboard (Webhooks → your endpoint). Verification uses Clerk's
 *    `verifyWebhook` (Standard Webhooks / Svix under the hood). When
 *    unset, the endpoint returns 401 so prod never accepts
 *    unauthenticated traffic.
 *  - Point a Clerk webhook endpoint at `POST {API}/webhooks/clerk` and
 *    subscribe to `user.created`, `user.updated`, `user.deleted`.
 *  - Requires `NestFactory.create(AppModule, { rawBody: true })` so the
 *    exact signed bytes are available for verification (see main.ts).
 */
@ApiTags('webhooks')
@Controller('webhooks/clerk')
export class ClerkWebhookController {
  private readonly logger = new Logger(ClerkWebhookController.name);

  constructor(
    private readonly users: UsersService,
    private readonly orgMembers: OrgMembersService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Receive Clerk user lifecycle events',
    description:
      'Verifies the webhook signature, then syncs the platform User ' +
      'table for user.created / user.updated / user.deleted events. ' +
      'Other event types are accepted and ignored.',
  })
  @ApiResponse({ status: 200, description: 'Event accepted' })
  @ApiResponse({ status: 401, description: 'Missing or invalid signature' })
  async handleClerkEvent(
    @Req() req: RawBodyRequest<ExpressRequest>,
  ): Promise<{ ok: true }> {
    const secret = process.env.CLERK_WEBHOOK_SECRET;
    if (!secret) {
      throw new UnauthorizedException('CLERK_WEBHOOK_SECRET is not configured');
    }
    if (!req.rawBody) {
      // rawBody requires NestFactory.create(AppModule, { rawBody: true }).
      throw new UnauthorizedException('Raw request body unavailable');
    }

    // Clerk signs with Standard Webhooks. Rebuild a plain Request that
    // carries the exact raw bytes + svix-* headers so verifyWebhook can
    // check the signature against what Clerk actually sent.
    const webRequest = new Request('https://webhook.internal/clerk', {
      method: 'POST',
      headers: {
        'svix-id': headerValue(req, 'svix-id'),
        'svix-timestamp': headerValue(req, 'svix-timestamp'),
        'svix-signature': headerValue(req, 'svix-signature'),
      },
      body: req.rawBody.toString('utf8'),
    });

    let evt: Awaited<ReturnType<typeof verifyWebhook>>;
    try {
      evt = await verifyWebhook(webRequest, { signingSecret: secret });
    } catch (error) {
      this.logger.warn(
        `Rejected a Clerk webhook with a bad signature: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      throw new UnauthorizedException('Invalid Clerk webhook signature');
    }

    if (evt.type === 'user.created' || evt.type === 'user.updated') {
      const email = primaryEmail(evt.data);
      if (!email) {
        this.logger.warn(
          `Clerk ${evt.type} for ${evt.data.id} carried no email — skipping`,
        );
        return { ok: true };
      }
      await this.users.upsertFromClerk({
        id: evt.data.id,
        email,
        role: roleFromMetadata(evt.data.public_metadata),
      });
    } else if (evt.type === 'user.deleted') {
      if (evt.data.id) {
        await this.users.deleteFromClerk(evt.data.id);
      }
    } else if (
      evt.type === 'organizationMembership.created' ||
      evt.type === 'organizationMembership.updated'
    ) {
      const membership = orgMembershipFromPayload(evt.data);
      if (!membership) {
        this.logger.warn(
          `Clerk ${evt.type} carried incomplete membership data — skipping`,
        );
        return { ok: true };
      }
      await this.orgMembers.upsertMembership(membership);
    } else if (evt.type === 'organizationMembership.deleted') {
      const membership = orgMembershipFromPayload(evt.data);
      if (!membership) {
        this.logger.warn(
          `Clerk ${evt.type} carried incomplete membership data — skipping`,
        );
        return { ok: true };
      }
      await this.orgMembers.removeMembership(
        membership.clerkOrgId,
        membership.clerkUserId,
      );
    } else if (evt.type === 'organization.deleted') {
      if (evt.data.id) {
        await this.orgMembers.removeOrganization(evt.data.id);
      }
    } else {
      this.logger.debug(`Ignoring Clerk webhook event ${evt.type}`);
    }

    return { ok: true };
  }
}

/** Read a single header, tolerating string | string[] | undefined. */
function headerValue(req: ExpressRequest, name: string): string {
  const raw = req.headers[name];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

/** Pick the primary email address from a Clerk user payload. */
function primaryEmail(data: {
  email_addresses: { id: string; email_address: string }[];
  primary_email_address_id: string | null;
}): string | null {
  const list = data.email_addresses;
  if (list.length === 0) return null;
  const primary = list.find((e) => e.id === data.primary_email_address_id);
  return (primary ?? list[0]).email_address;
}

/** Map Clerk publicMetadata.role to a UserRole; undefined when absent. */
function roleFromMetadata(
  meta: Record<string, unknown> | undefined,
): UserRole | undefined {
  const role = meta?.role;
  if (role === UserRole.RECRUITER) return UserRole.RECRUITER;
  if (role === UserRole.CANDIDATE) return UserRole.CANDIDATE;
  return undefined;
}

/** Extract the stable org membership fields from Clerk's webhook payload. */
function orgMembershipFromPayload(data: unknown): {
  clerkOrgId: string;
  clerkUserId: string;
  role: string;
  email: string | null;
} | null {
  const payload = recordValue(data);
  if (!payload) return null;
  const organization = recordValue(payload.organization);
  const publicUserData = recordValue(payload.public_user_data);
  const clerkOrgId = stringValue(organization?.id);
  const clerkUserId = stringValue(
    payload.public_user_data ? publicUserData?.user_id : payload.user_id,
  );
  const role = stringValue(payload.role);

  if (!clerkOrgId || !clerkUserId || !role) {
    return null;
  }

  return {
    clerkOrgId,
    clerkUserId,
    role,
    email: stringValue(publicUserData?.identifier),
  };
}

function recordValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
