import { redirect } from "next/navigation";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { fetchUserProfile } from "@/lib/api";
import { getUserRole, normalizeUserRole } from "@/lib/user";

/**
 * PostAuthRedirectPage resolves the correct landing page after sign-in.
 *
 * Clerk's SignIn component cannot reliably distinguish new users from
 * existing users when we render it as a generic auth surface. This page keeps
 * that decision server-side: Clerk metadata wins, the backend User row is the
 * compatibility fallback for older accounts, and only accounts with no role in
 * either system are sent to onboarding.
 */
export default async function PostAuthRedirectPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  let role = getUserRole(user);

  if (!role) {
    const { getToken } = await auth();
    const token = await getToken();
    const profile = token ? await fetchUserProfile(user.id, token) : null;
    role = normalizeUserRole(profile?.role);

    if (role) {
      const client = await clerkClient();
      await client.users.updateUserMetadata(user.id, {
        publicMetadata: { role },
      });
    }
  }

  if (role === "RECRUITER") redirect("/recruiter");
  if (role === "CANDIDATE") redirect("/dashboard");

  redirect("/onboarding");
}
