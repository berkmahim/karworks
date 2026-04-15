/**
 * Lightweight server-side API client for calling the Nest.js backend from
 * Next.js Server Components or Server Actions.
 *
 * Always pass the Clerk session token so ClerkAuthGuard can verify the request.
 */

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  bio?: string | null;
  targetRole?: string | null;
  techStack?: string[];
  experienceLevel?: string | null;
  githubUrl?: string | null;
  resumeUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

/**
 * Fetches the platform user record for a given Clerk userId.
 * Returns null if the request fails (e.g. user not yet synced to DB).
 */
export async function fetchUserProfile(
  userId: string,
  token: string,
): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/users/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
      // No-store so the dashboard always shows the latest profile state
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as UserProfile;
  } catch {
    return null;
  }
}
