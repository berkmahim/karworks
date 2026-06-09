import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { CreditsProvider } from "@/components/providers/credits-provider";
import { fetchOnboarding, fetchCreditBalance } from "@/lib/api";

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const role = getUserRole(user);

  if (role === "RECRUITER") {
    redirect("/recruiter");
  }

  const token = await getToken();
  const [onboarding, creditBalance] = token
    ? await Promise.all([fetchOnboarding(token), fetchCreditBalance(token)])
    : [{ completedAt: null, dismissedAt: null }, null];

  return (
    <OnboardingProvider role="CANDIDATE" initial={onboarding}>
      <CreditsProvider initialBalance={creditBalance}>
        <AppShell>{children}</AppShell>
      </CreditsProvider>
    </OnboardingProvider>
  );
}
