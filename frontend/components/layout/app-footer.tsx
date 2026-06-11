"use client";
import Link from "next/link";
import { BrainCircuit, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import type { MessageKey } from "@/lib/i18n";
const footerLinks = [
  { labelKey: "nav.profile", href: "/profile/setup" },
  { labelKey: "nav.interviewHistory", href: "/interviews" },
  { labelKey: "breadcrumb.careerAnalysis", href: "/reports/global" },
] as const;
const recruiterFooterLinks = [
  { labelKey: "nav.jobs", href: "/recruiter/jobs" },
  { labelKey: "nav.candidates", href: "/recruiter/candidates" },
  { labelKey: "nav.settings", href: "/recruiter/settings" },
] as const;
export function AppFooter({
  variant = "candidate",
}: {
  variant?: "candidate" | "recruiter";
}) {
  const { t } = useLanguage();
  const links = variant === "recruiter" ? recruiterFooterLinks : footerLinks;
  return (
    <footer className="mt-10 border-t border-border pt-6">
      {" "}
      <div className="flex flex-col gap-5 border border-border bg-card px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        {" "}
        <div className="flex items-start gap-3">
          {" "}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-border bg-muted/20 text-primary">
            {" "}
            <BrainCircuit className="h-4 w-4" />{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="text-sm font-semibold tracking-tight text-foreground">
              {" "}
              karworks{" "}
            </p>{" "}
            <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
              {" "}
              {t("footer.description")}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex flex-col gap-3 sm:items-end">
          {" "}
          <nav className="flex flex-wrap gap-3 text-xs font-medium text-muted-foreground">
            {" "}
            {links.map((link: { labelKey: MessageKey; href: string }) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {" "}
                {t(link.labelKey)}{" "}
              </Link>
            ))}{" "}
          </nav>{" "}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {" "}
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />{" "}
            <span>
              © 2026 Karworks Labs · {t("footer.secureWorkspace")}
            </span>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </footer>
  );
}
