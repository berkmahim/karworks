import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { fetchOnboarding } from "@/lib/api";

/**
 * RecruiterLayout — wraps all company/recruiter-facing pages.
 *
 * RBAC rule: if the authenticated user has the CANDIDATE role they are
 * redirected to /dashboard. Users with no role yet (new sign-ups who
 * haven't completed onboarding) are allowed through.
 */
export default async function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const role = getUserRole(user);

  if (role === "CANDIDATE") {
    redirect("/dashboard");
  }

  const token = await getToken();
  const onboarding = token
    ? await fetchOnboarding(token)
    : { completedAt: null, dismissedAt: null };

  return (
    <OnboardingProvider role="RECRUITER" initial={onboarding}>
      <AppShell variant="recruiter">{children}</AppShell>
    </OnboardingProvider>
  );
}
