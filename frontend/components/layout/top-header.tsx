"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Zap } from "lucide-react";

const BREADCRUMB_MAP: Record<string, string> = {
  "/dashboard": "Overview",
  "/profile": "My Resumes",
  "/profile/setup": "Edit Profile",
  "/interviews": "Interview History",
  "/reports": "AI Career Coach",
  "/reports/global": "Career Analysis",
  "/billing": "Billing",
};

function buildBreadcrumbs(pathname: string): { label: string; href: string }[] {
  const crumbs: { label: string; href: string }[] = [];

  const segments = pathname.split("/").filter(Boolean);
  let accumulated = "";

  for (const seg of segments) {
    accumulated += `/${seg}`;
    const label = BREADCRUMB_MAP[accumulated];
    if (label) {
      crumbs.push({ label, href: accumulated });
    }
  }

  if (crumbs.length === 0) {
    crumbs.push({ label: "Dashboard", href: "/dashboard" });
  }

  return crumbs;
}

export function TopHeader({ credits = 5 }: { credits?: number }) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumbs(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/80 backdrop-blur-sm px-6">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />}
            {i === crumbs.length - 1 ? (
              <span className="font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link
                href={crumb.href}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      {/* Credits pill */}
      <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-yellow-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 shadow-[0_0_12px_-3px] shadow-amber-500/20">
        <Zap className="h-3.5 w-3.5" />
        <span>{credits} Credits</span>
      </div>
    </header>
  );
}
