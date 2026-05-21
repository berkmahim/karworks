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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-zinc-950/72 px-6 backdrop-blur-xl">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />}
            {i === crumbs.length - 1 ? (
              <span className="font-medium text-zinc-100">{crumb.label}</span>
            ) : (
              <Link
                href={crumb.href}
                className="text-zinc-500 transition-colors hover:text-zinc-200"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      {/* Credits pill */}
      <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 shadow-[0_0_18px_-8px] shadow-emerald-300">
        <Zap className="h-3.5 w-3.5" />
        <span>{credits} Credits</span>
      </div>
    </header>
  );
}
