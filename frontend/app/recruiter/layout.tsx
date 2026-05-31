import { redirect } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";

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
  const user = await currentUser();
  const role = getUserRole(user);

  if (role === "CANDIDATE") {
    redirect("/dashboard");
  }

  return <AppShell variant="recruiter">{children}</AppShell>;
}
