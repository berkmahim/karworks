import { redirect } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { TopNav } from "@/components/layout/top-nav";

/**
 * DashboardLayout — wraps all candidate-facing pages.
 *
 * RBAC rule: if the authenticated user has the RECRUITER role they are
 * redirected to /recruiter. Users with no role yet (new sign-ups who
 * haven't completed onboarding) are allowed through.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  const role = getUserRole(user);

  if (role === "RECRUITER") {
    redirect("/recruiter");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
