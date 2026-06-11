"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  OrganizationSwitcher,
  UserButton,
  useUser,
  useAuth,
} from "@clerk/nextjs";
import { BrainCircuit, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useLanguage } from "@/components/providers/language-provider";
import { getUserRole } from "@/lib/user";
export function TopNav() {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const role = getUserRole(user ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useLanguage();
  const dashboardHref = role === "RECRUITER" ? "/recruiter" : "/dashboard";
  const dashboardLabel =
    role === "RECRUITER" ? t("nav.recruiterPanel") : t("nav.dashboard");
  const settingsHref =
    role === "RECRUITER" ? "/recruiter/settings" : "/settings";
  const isActive = (href: string) => {
    if (href === "/recruiter" || href === "/dashboard") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const navLinkCls = (href: string) =>
    `relative rounded-sm px-3 py-1.5 text-sm font-medium transition-colors ${isActive(href) ? "border border-primary/25 bg-primary/10 text-primary" : "border border-transparent text-muted-foreground hover:border-border hover:bg-muted/60 hover:text-foreground"}`;
  const navLinks = (
    <>
      {" "}
      <Link
        href={dashboardHref}
        className={navLinkCls(dashboardHref)}
        onClick={() => setMobileOpen(false)}
      >
        {" "}
        {dashboardLabel}{" "}
      </Link>{" "}
      {role === "RECRUITER" ? (
        <>
          {" "}
          <Link
            href="/recruiter/jobs"
            className={navLinkCls("/recruiter/jobs")}
            onClick={() => setMobileOpen(false)}
          >
            {" "}
            {t("nav.jobs")}{" "}
          </Link>{" "}
          <Link
            href="/recruiter/candidates"
            className={navLinkCls("/recruiter/candidates")}
            onClick={() => setMobileOpen(false)}
          >
            {" "}
            Candidates{" "}
          </Link>{" "}
          <Link
            href="/recruiter/templates"
            className={navLinkCls("/recruiter/templates")}
            onClick={() => setMobileOpen(false)}
          >
            {" "}
            Templates{" "}
          </Link>{" "}
          <Link
            href="/recruiter/team"
            className={navLinkCls("/recruiter/team")}
            onClick={() => setMobileOpen(false)}
          >
            {" "}
            Team{" "}
          </Link>{" "}
          <Link
            href="/recruiter/audit"
            className={navLinkCls("/recruiter/audit")}
            onClick={() => setMobileOpen(false)}
          >
            {" "}
            Audit{" "}
          </Link>{" "}
        </>
      ) : (
        <Link
          href="/profile/setup"
          className={navLinkCls("/profile")}
          onClick={() => setMobileOpen(false)}
        >
          {" "}
          {t("nav.profile")}{" "}
        </Link>
      )}{" "}
      <Link
        href={settingsHref}
        className={navLinkCls(settingsHref)}
        onClick={() => setMobileOpen(false)}
      >
        {" "}
        {t("nav.settings")}{" "}
      </Link>{" "}
    </>
  );
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/78 glass">
      {" "}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {" "}
        {/* Logo */}{" "}
        <Link
          href={isSignedIn ? dashboardHref : "/"}
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
        >
          {" "}
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-muted/70 text-primary ">
            {" "}
            <BrainCircuit className="h-4.5 w-4.5" />{" "}
          </div>{" "}
          <span>karworks</span>{" "}
        </Link>{" "}
        {isSignedIn ? (
          <>
            {" "}
            {/* Desktop nav */}{" "}
            <nav className="hidden items-center gap-1 sm:flex">
              {" "}
              {navLinks}{" "}
            </nav>{" "}
            {/* Right side */}{" "}
            <div className="flex items-center gap-2">
              {" "}
              {role === "RECRUITER" && (
                <div className="hidden sm:block">
                  {" "}
                  <OrganizationSwitcher
                    hidePersonal
                    afterCreateOrganizationUrl="/recruiter"
                    afterSelectOrganizationUrl="/recruiter"
                    appearance={{
                      elements: {
                        rootBox: "flex items-center",
                        organizationSwitcherTrigger:
                          "rounded-sm border border-border bg-muted/60 px-2.5 py-1.5 text-foreground hover:bg-muted",
                        organizationPreviewMainIdentifier: "text-foreground",
                      },
                    }}
                  />{" "}
                </div>
              )}{" "}
              <ThemeToggle />{" "}
              <UserButton
                appearance={{
                  elements: { avatarBox: "h-8 w-8 ring-2 ring-white/10" },
                }}
              />{" "}
              {/* Mobile hamburger */}{" "}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 sm:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Toggle menu"
              >
                {" "}
                {mobileOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </Button>{" "}
            </div>{" "}
            {/* Mobile drawer */}{" "}
            {mobileOpen && (
              <div className="absolute inset-x-0 top-14 z-40 border-b border-border bg-background/95 p-4 glass sm:hidden">
                {" "}
                <nav className="flex flex-col gap-2"> {navLinks} </nav>{" "}
              </div>
            )}{" "}
          </>
        ) : (
          /* Signed-out */ <div className="flex items-center gap-2">
            {" "}
            <ThemeToggle />{" "}
            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in">{t("nav.signIn")}</Link>
            </Button>{" "}
            <Button size="sm" asChild>
              <Link href="/sign-up">{t("nav.getStarted")}</Link>
            </Button>{" "}
          </div>
        )}{" "}
      </div>{" "}
    </header>
  );
}
