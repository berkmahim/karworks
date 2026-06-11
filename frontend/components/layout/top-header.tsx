"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { OrganizationSwitcher } from "@clerk/nextjs";
import { Building2, ChevronRight, Compass, CreditCard } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { NotificationBell } from "@/components/layout/notification-bell";
import { useOnboardingTour } from "@/components/onboarding/onboarding-provider";
import { useCredits } from "@/components/providers/credits-provider";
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
  "/recruiter": "nav.recruiterPanel",
  "/recruiter/jobs": "nav.jobs",
  "/recruiter/candidates": "nav.candidates",
  "/recruiter/templates": "nav.templates",
  "/recruiter/team": "nav.team",
  "/recruiter/audit": "nav.audit",
  "/recruiter/settings": "nav.settings",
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
    crumbs.push(
      pathname.startsWith("/recruiter")
        ? { label: t("nav.recruiterPanel"), href: "/recruiter" }
        : { label: t("nav.dashboard"), href: "/dashboard" },
    );
  }
  return crumbs;
}
export function TopHeader({
  variant = "candidate",
}: {
  variant?: "candidate" | "recruiter";
}) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { start: startTour } = useOnboardingTour();
  const { balance } = useCredits();
  const crumbs = buildBreadcrumbs(pathname, t);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background px-6">
      {" "}
      {/* Breadcrumbs */}{" "}
      <nav className="flex items-center gap-1.5 text-sm">
        {" "}
        {crumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {" "}
            {i > 0 && (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            )}{" "}
            {i === crumbs.length - 1 ? (
              <span className="font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link
                href={crumb.href}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                {" "}
                {crumb.label}{" "}
              </Link>
            )}{" "}
          </span>
        ))}{" "}
      </nav>{" "}
      {/* Right cluster: tour launcher + notifications + credits */}{" "}
      <div className="flex items-center gap-3">
        {" "}
        <button
          type="button"
          onClick={startTour}
          aria-label={t("onboarding.launch")}
          title={t("onboarding.launch")}
          className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors hover:text-foreground"
        >
          {" "}
          <Compass className="h-[18px] w-[18px]" />{" "}
        </button>{" "}
        <Link
          href={variant === "recruiter" ? "/recruiter/settings" : "/billing"}
          title={t("header.credits")}
          className="flex h-9 items-center gap-2 rounded-sm border border-border bg-background px-3.5 font-mono text-[11px] uppercase text-muted-foreground transition-colors hover:text-foreground"
        >
          {" "}
          <CreditCard className="h-3.5 w-3.5" />{" "}
          <span>
            {" "}
            {balance ?? "—"} {t("header.credits")}{" "}
          </span>{" "}
        </Link>{" "}
        {variant === "recruiter" ? (
          <>
            {" "}
            <div className="hidden h-9 items-center gap-2 rounded-sm border border-border bg-background px-3.5 font-mono text-[11px] uppercase text-muted-foreground sm:flex">
              {" "}
              <Building2 className="h-3.5 w-3.5" />{" "}
              <span>{t("nav.team")}</span>{" "}
            </div>{" "}
            <div data-tour="org-switcher" className="flex items-center">
              {" "}
              <OrganizationSwitcher
                hidePersonal
                afterCreateOrganizationUrl="/recruiter"
                afterSelectOrganizationUrl="/recruiter"
                appearance={{
                  elements: {
                    rootBox: "flex items-center",
                    organizationSwitcherTrigger:
                      "rounded-sm border border-border bg-background px-2.5 py-1.5 text-foreground hover:bg-muted",
                    organizationPreviewMainIdentifier: "text-foreground",
                  },
                }}
              />{" "}
            </div>{" "}
          </>
        ) : (
          <NotificationBell />
        )}{" "}
      </div>{" "}
    </header>
  );
}
