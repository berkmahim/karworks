/**
 * Minimal structural type that works for both the server-side Clerk `User`
 * and the client-side `UserResource` returned by `useUser()`.
 */
export interface ClerkUserLike {
  firstName?: string | null;
  emailAddresses?: Array<{ emailAddress: string }>;
  publicMetadata?: Record<string, unknown>;
}

/**
 * Returns the best available display name for a Clerk user.
 *
 * Priority:
 * 1. firstName (set during sign-up or in Clerk dashboard)
 * 2. Capitalized prefix of their primary email (e.g. "john.doe@..." → "John.doe")
 * 3. "User" as a final fallback
 */
export function getDisplayName(user: ClerkUserLike | null): string {
  if (user?.firstName) return user.firstName;

  const email = user?.emailAddresses?.[0]?.emailAddress;
  if (email) {
    const prefix = email.split("@")[0];
    return prefix.charAt(0).toUpperCase() + prefix.slice(1);
  }

  return "User";
}

/**
 * Reads the platform role from Clerk's publicMetadata.
 * Returns null if no role has been set (e.g. brand-new user who hasn't
 * completed the registration flow yet).
 */
export function getUserRole(
  user: ClerkUserLike | null,
): "CANDIDATE" | "RECRUITER" | null {
  return normalizeUserRole(user?.publicMetadata?.role);
}

/**
 * Normalizes untrusted role values from Clerk metadata or the platform API.
 * This keeps routing code strict while letting older backend-synced users
 * recover even when Clerk publicMetadata was not backfilled.
 */
export function normalizeUserRole(
  role: unknown,
): "CANDIDATE" | "RECRUITER" | null {
  if (role === "CANDIDATE" || role === "RECRUITER") return role;
  return null;
}
