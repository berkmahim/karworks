import { Request } from 'express';
import {
  PlatformAdminRole,
  PlatformAdminStatus,
} from '@prisma/client';

/**
 * Extends the Express Request with the Clerk JWT payload attached by
 * ClerkAuthGuard. Controllers use this type to safely access `request.auth.sub`
 * (the Clerk userId) without casting to `any`.
 */
export interface AuthenticatedRequest extends Request {
  auth: {
    /** Clerk userId — the platform primary key for the authenticated user. */
    sub: string;
    /** Clerk session ID. */
    sid?: string;
    /** Token expiry epoch. */
    exp?: number;
    /**
     * Active Clerk Organization id, when the session has one selected. The
     * tenant boundary for the recruiter panel — every recruiter-side query
     * filters on it. Undefined for candidates and for recruiters who have
     * not selected an organization yet.
     */
    orgId?: string;
    /**
     * The caller's role within the active organization (e.g. "org:admin",
     * "org:member"). Surfaced for future per-org permissioning; the platform
     * RECRUITER/CANDIDATE role still lives on the User record.
     */
    orgRole?: string;
  };
  admin?: {
    /** PlatformAdmin row id. Null for env break-glass admins. */
    adminId: string | null;
    /** Operator email when known. Null for env break-glass admins. */
    email: string | null;
    /** Clerk user id linked to this admin session. */
    clerkUserId: string;
    /** Platform-admin role resolved from DB or ADMIN_USER_IDS. */
    role: PlatformAdminRole;
    /** Admin account status. Env admins are treated as ACTIVE. */
    status: PlatformAdminStatus;
    /** Whether access came from the persistent roster or env break-glass list. */
    source: 'db' | 'env';
  };
}
