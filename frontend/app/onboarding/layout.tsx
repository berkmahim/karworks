import { redirect } from "next/navigation";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { fetchUserProfile } from "@/lib/api";
import { getUserRole, normalizeUserRole } from "@/lib/user";

/**
 * OnboardingLayout guards the onboarding route so users who already have a
 * role never see the role-selection screen twice.
 *
 * - No role set  → render children (show the selection page)
 * - CANDIDATE    → redirect to /dashboard
 * - RECRUITER    → redirect to /recruiter
 */
export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  let role = getUserRole(user);

  if (!role && user) {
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

  if (role === "CANDIDATE") redirect("/dashboard");
  if (role === "RECRUITER") redirect("/recruiter");

  return <>{children}</>;
}
