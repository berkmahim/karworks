import { Request } from 'express';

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
  };
}
