"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser, useAuth } from "@clerk/nextjs";
import { BrainCircuit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getUserRole } from "@/lib/user";

/**
 * TopNav renders the persistent top navigation bar.
 *
 * Signed-out  → logo + "Sign In" + "Sign Up" buttons
 * Signed-in   → logo + role-appropriate dashboard link + UserButton
 *
 * The role is read from Clerk's publicMetadata via `useUser()` so it always
 * reflects the current session without an extra API call.
 */
export function TopNav() {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const role = getUserRole(user ?? null);

  const dashboardHref = role === "RECRUITER" ? "/recruiter" : "/dashboard";
  const dashboardLabel = role === "RECRUITER" ? "Recruiter Panel" : "My Interviews";

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo — links home when signed out, to dashboard when signed in */}
        <Link
          href={isSignedIn ? dashboardHref : "/"}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground"
        >
          <BrainCircuit className="h-5 w-5 text-primary" />
          <span>AI Interview</span>
        </Link>

        {isSignedIn ? (
          <>
            {/* Signed-in: role-based dashboard link + UserButton */}
            <nav className="hidden items-center gap-1 sm:flex">
              <Link
                href={dashboardHref}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                  isActive(dashboardHref)
                    ? "bg-muted text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                {dashboardLabel}
              </Link>
              {role !== "RECRUITER" && (
                <Link
                  href="/profile/setup"
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                    isActive("/profile")
                      ? "bg-muted text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  Profile
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-3">
              <UserButton
                appearance={{
                  elements: { avatarBox: "h-8 w-8" },
                }}
              />
            </div>
          </>
        ) : (
          /* Signed-out: Sign In + Sign Up */
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/sign-up">Sign Up</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
