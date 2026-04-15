import { redirect } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";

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
  const role = getUserRole(user);

  if (role === "CANDIDATE") redirect("/dashboard");
  if (role === "RECRUITER") redirect("/recruiter");

  return <>{children}</>;
}
