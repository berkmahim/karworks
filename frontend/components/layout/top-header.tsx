"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Zap } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { MessageKey } from "@/lib/i18n";

const BREADCRUMB_MAP: Record<string, MessageKey> = {
  "/dashboard": "nav.overview",
  "/profile": "nav.profile",
  "/profile/setup": "breadcrumb.editProfile",
  "/interviews": "nav.interviewHistory",
  "/reports": "nav.careerCoach",
  "/reports/global": "breadcrumb.careerAnalysis",
  "/growth": "nav.growth",
  "/billing": "nav.billing",
  "/settings": "nav.settings",
};

function buildBreadcrumbs(
  pathname: string,
  t: (key: MessageKey) => string,
): { label: string; href: string }[] {
  const crumbs: { label: string; href: string }[] = [];

  const segments = pathname.split("/").filter(Boolean);
  let accumulated = "";

  for (const seg of segments) {
    accumulated += `/${seg}`;
    const labelKey = BREADCRUMB_MAP[accumulated];
    if (labelKey) {
      crumbs.push({ label: t(labelKey), href: accumulated });
    }
  }

  if (crumbs.length === 0) {
    crumbs.push({ label: t("nav.dashboard"), href: "/dashboard" });
  }

  return crumbs;
}

export function TopHeader({ credits = 5 }: { credits?: number }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const crumbs = buildBreadcrumbs(pathname, t);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/72 px-6 backdrop-blur-xl">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />}
            {i === crumbs.length - 1 ? (
              <span className="font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link
                href={crumb.href}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      {/* Right cluster: notifications + credits */}
      <div className="flex items-center gap-3">
        <NotificationBell />
        <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200 shadow-[0_0_18px_-8px] shadow-emerald-300">
          <Zap className="h-3.5 w-3.5" />
          <span>
            {credits} {t("header.credits")}
          </span>
        </div>
      </div>
    </header>
  );
}
