import { redirect } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppFooter } from "@/components/layout/app-footer";
import { TopNav } from "@/components/layout/top-nav";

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

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
        <AppFooter />
      </main>
    </div>
  );
}
