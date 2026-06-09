import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { CreditsProvider } from "@/components/providers/credits-provider";
import { fetchOnboarding, fetchCreditBalance } from "@/lib/api";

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
  const [onboarding, creditBalance] = token
    ? await Promise.all([fetchOnboarding(token), fetchCreditBalance(token)])
    : [{ completedAt: null, dismissedAt: null }, null];

  return (
    <OnboardingProvider role="RECRUITER" initial={onboarding}>
      <CreditsProvider initialBalance={creditBalance}>
        <AppShell variant="recruiter">{children}</AppShell>
      </CreditsProvider>
    </OnboardingProvider>
  );
}
