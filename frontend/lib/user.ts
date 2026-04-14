import type { User } from "@clerk/nextjs/server";

/**
 * Returns the best available display name for a Clerk user.
 *
 * Priority:
 * 1. firstName (set during sign-up or in Clerk dashboard)
 * 2. Capitalized prefix of their primary email (e.g. "john.doe@..." → "John.doe")
 * 3. "User" as a final fallback
 */
export function getDisplayName(user: User | null): string {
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
export function getUserRole(user: User | null): "CANDIDATE" | "RECRUITER" | null {
  const role = user?.publicMetadata?.role;
  if (role === "CANDIDATE" || role === "RECRUITER") return role;
  return null;
}
