"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { OrganizationSwitcher, UserButton, useUser, useAuth } from "@clerk/nextjs";
import { BrainCircuit, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getUserRole } from "@/lib/user";

export function TopNav() {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const role = getUserRole(user ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref = role === "RECRUITER" ? "/recruiter" : "/dashboard";
  const dashboardLabel = role === "RECRUITER" ? "Recruiter Panel" : "Dashboard";

  const isActive = (href: string) => pathname.startsWith(href);

  const navLinkCls = (href: string) =>
    `relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive(href)
        ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
        : "border border-transparent text-zinc-500 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-100"
    }`;

  const navLinks = (
    <>
      <Link href={dashboardHref} className={navLinkCls(dashboardHref)} onClick={() => setMobileOpen(false)}>
        {dashboardLabel}
      </Link>
      {role === "RECRUITER" ? (
        <Link href="/recruiter/jobs" className={navLinkCls("/recruiter/jobs")} onClick={() => setMobileOpen(false)}>
          Jobs
        </Link>
      ) : (
        <Link href="/profile/setup" className={navLinkCls("/profile")} onClick={() => setMobileOpen(false)}>
          Profile
        </Link>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-zinc-950/78 glass">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href={isSignedIn ? dashboardHref : "/"}
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-white"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] text-emerald-300 shadow-[0_0_24px_-12px] shadow-emerald-300">
            <BrainCircuit className="h-4.5 w-4.5" />
          </div>
          <span>karworks</span>
        </Link>

        {isSignedIn ? (
          <>
            {/* Desktop nav */}
            <nav className="hidden items-center gap-1 sm:flex">
              {navLinks}
            </nav>

            {/* Right side */}
            <div className="flex items-center gap-2">
              {role === "RECRUITER" && (
                <div className="hidden sm:block">
                  <OrganizationSwitcher
                    hidePersonal
                    afterCreateOrganizationUrl="/recruiter"
                    afterSelectOrganizationUrl="/recruiter"
                    appearance={{
                      elements: {
                        rootBox: "flex items-center",
                        organizationSwitcherTrigger:
                          "rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-zinc-100 hover:bg-white/[0.08]",
                        organizationPreviewMainIdentifier: "text-zinc-100",
                      },
                    }}
                  />
                </div>
              )}
              <ThemeToggle />
              <UserButton
                appearance={{
                  elements: { avatarBox: "h-8 w-8 ring-2 ring-white/10" },
                }}
              />
              {/* Mobile hamburger */}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 sm:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </Button>
            </div>

            {/* Mobile drawer */}
            {mobileOpen && (
              <div className="absolute inset-x-0 top-14 z-40 border-b border-white/10 bg-zinc-950/95 p-4 glass sm:hidden">
                <nav className="flex flex-col gap-2">
                  {navLinks}
                </nav>
              </div>
            )}
          </>
        ) : (
          /* Signed-out */
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/sign-up">Get Started</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
