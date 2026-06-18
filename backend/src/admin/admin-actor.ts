import { PlatformAdminRole, PlatformAdminStatus } from '@prisma/client';

export interface PlatformAdminActor {
  adminId: string | null;
  email: string | null;
  clerkUserId: string;
  role: PlatformAdminRole;
  status: PlatformAdminStatus;
  source: 'db' | 'env';
}

export function adminAuditActor(actor: PlatformAdminActor): {
  actorUserId: string;
  actorAdminId?: string;
  actorEmail?: string;
} {
  return {
    actorUserId: actor.adminId
      ? `admin:${actor.adminId}`
      : `env:${actor.clerkUserId}`,
    ...(actor.adminId ? { actorAdminId: actor.adminId } : {}),
    ...(actor.email ? { actorEmail: actor.email } : {}),
  };
}

export function adminReferenceId(actor: PlatformAdminActor): string {
  return actor.adminId ?? `env:${actor.clerkUserId}`;
}
