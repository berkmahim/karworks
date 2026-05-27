import { UnauthorizedException } from '@nestjs/common';
import { verifyWebhook } from '@clerk/backend/webhooks';
import { ClerkWebhookController } from './clerk-webhook.controller';
import { UsersService } from '../users/users.service';
import { OrgMembersService } from '../org/org-members.service';

jest.mock('@clerk/backend/webhooks', () => ({
  verifyWebhook: jest.fn(),
}));

const users = {
  upsertFromClerk: jest.fn(),
  deleteFromClerk: jest.fn(),
} as unknown as UsersService;

const orgMembers = {
  upsertMembership: jest.fn(),
  removeMembership: jest.fn(),
  removeOrganization: jest.fn(),
} as unknown as OrgMembersService;

function request() {
  return {
    rawBody: Buffer.from('{}'),
    headers: {
      'svix-id': 'evt_1',
      'svix-timestamp': '1',
      'svix-signature': 'sig',
    },
  };
}

describe('ClerkWebhookController', () => {
  let controller: ClerkWebhookController;

  beforeEach(() => {
    process.env.CLERK_WEBHOOK_SECRET = 'secret';
    controller = new ClerkWebhookController(users, orgMembers);
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete process.env.CLERK_WEBHOOK_SECRET;
  });

  it('rejects unsigned webhook handling when the secret is missing', async () => {
    delete process.env.CLERK_WEBHOOK_SECRET;

    await expect(
      controller.handleClerkEvent(request() as never),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('upserts organization memberships from Clerk membership events', async () => {
    jest.mocked(verifyWebhook).mockResolvedValue({
      type: 'organizationMembership.created',
      data: {
        role: 'org:admin',
        organization: { id: 'org_1' },
        public_user_data: {
          user_id: 'user_1',
          identifier: 'admin@example.com',
        },
      },
    } as never);

    await controller.handleClerkEvent(request() as never);

    expect(orgMembers.upsertMembership).toHaveBeenCalledWith({
      clerkOrgId: 'org_1',
      clerkUserId: 'user_1',
      role: 'org:admin',
      email: 'admin@example.com',
    });
  });

  it('removes organization memberships from Clerk delete events', async () => {
    jest.mocked(verifyWebhook).mockResolvedValue({
      type: 'organizationMembership.deleted',
      data: {
        role: 'org:member',
        organization: { id: 'org_1' },
        public_user_data: {
          user_id: 'user_1',
          identifier: 'member@example.com',
        },
      },
    } as never);

    await controller.handleClerkEvent(request() as never);

    expect(orgMembers.removeMembership).toHaveBeenCalledWith('org_1', 'user_1');
  });
});
