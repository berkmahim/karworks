import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { fetchOnboarding } from "@/lib/api";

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
  const onboarding = token
    ? await fetchOnboarding(token)
    : { completedAt: null, dismissedAt: null };

  return (
    <OnboardingProvider role="CANDIDATE" initial={onboarding}>
      <AppShell>{children}</AppShell>
    </OnboardingProvider>
  );
}
