"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  LayoutDashboard,
  History,
  BrainCircuit,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Settings,
  UserCog,
  TrendingUp,
  BriefcaseBusiness,
  UsersRound,
  LibraryBig,
  Building2,
  BarChart3,
  ShieldCheck,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSidebar } from "@/components/layout/sidebar-context";
import { useLanguage } from "@/components/providers/language-provider";
import type { MessageKey } from "@/lib/i18n";
type AppSidebarVariant = "candidate" | "recruiter";
interface NavItem {
  labelKey: MessageKey;
  href: string;
  icon: React.ReactNode;
  matchPrefix: string;
  /** Stable anchor for the onboarding spotlight tour, when this item is a step. */ tourId?: string;
}
const NAV_ITEMS: NavItem[] = [
  {
    labelKey: "nav.overview",
    href: "/dashboard",
    icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
    matchPrefix: "/dashboard",
  },
  {
    labelKey: "nav.startInterview",
    href: "/start",
    icon: <BrainCircuit className="h-[18px] w-[18px]" />,
    matchPrefix: "/start",
    tourId: "start-interview",
  },
  {
    labelKey: "nav.browseJobs",
    href: "/jobs",
    icon: <BriefcaseBusiness className="h-[18px] w-[18px]" />,
    matchPrefix: "/jobs",
  },
  {
    labelKey: "nav.applications",
    href: "/applications",
    icon: <ClipboardList className="h-[18px] w-[18px]" />,
    matchPrefix: "/applications",
  },
  {
    labelKey: "nav.profile",
    href: "/profile/setup",
    icon: <UserCog className="h-[18px] w-[18px]" />,
    matchPrefix: "/profile",
  },
  {
    labelKey: "nav.cvAnalysis",
    href: "/resume-analysis",
    icon: <FileSearch className="h-[18px] w-[18px]" />,
    matchPrefix: "/resume-analysis",
    tourId: "nav-cv",
  },
  {
    labelKey: "nav.interviewHistory",
    href: "/interviews",
    icon: <History className="h-[18px] w-[18px]" />,
    matchPrefix: "/interviews",
    tourId: "nav-history",
  },
  {
    labelKey: "nav.careerCoach",
    href: "/reports/global",
    icon: <BrainCircuit className="h-[18px] w-[18px]" />,
    matchPrefix: "/reports",
  },
  {
    labelKey: "nav.growth",
    href: "/growth",
    icon: <TrendingUp className="h-[18px] w-[18px]" />,
    matchPrefix: "/growth",
    tourId: "nav-growth",
  },
  {
    labelKey: "nav.billing",
    href: "/billing",
    icon: <CreditCard className="h-[18px] w-[18px]" />,
    matchPrefix: "/billing",
  },
  {
    labelKey: "nav.settings",
    href: "/settings",
    icon: <Settings className="h-[18px] w-[18px]" />,
    matchPrefix: "/settings",
    tourId: "nav-settings",
  },
];
const RECRUITER_NAV_ITEMS: NavItem[] = [
  {
    labelKey: "nav.recruiterPanel",
    href: "/recruiter",
    icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter",
  },
  {
    labelKey: "nav.jobs",
    href: "/recruiter/jobs",
    icon: <BriefcaseBusiness className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/jobs",
    tourId: "nav-jobs",
  },
  {
    labelKey: "nav.candidates",
    href: "/recruiter/candidates",
    icon: <UsersRound className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/candidates",
    tourId: "nav-candidates",
  },
  {
    labelKey: "nav.applications",
    href: "/recruiter/applications",
    icon: <ClipboardList className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/applications",
  },
  {
    labelKey: "nav.templates",
    href: "/recruiter/templates",
    icon: <LibraryBig className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/templates",
    tourId: "nav-templates",
  },
  {
    labelKey: "nav.team",
    href: "/recruiter/team",
    icon: <Building2 className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/team",
    tourId: "nav-team",
  },
  {
    labelKey: "nav.analytics",
    href: "/recruiter/analytics",
    icon: <BarChart3 className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/analytics",
  },
  {
    labelKey: "nav.audit",
    href: "/recruiter/audit",
    icon: <ShieldCheck className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/audit",
  },
  {
    labelKey: "nav.settings",
    href: "/recruiter/settings",
    icon: <Settings className="h-[18px] w-[18px]" />,
    matchPrefix: "/recruiter/settings",
  },
];
export function AppSidebar({
  variant = "candidate",
}: {
  variant?: AppSidebarVariant;
}) {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();
  const { t } = useLanguage();
  const navItems = variant === "recruiter" ? RECRUITER_NAV_ITEMS : NAV_ITEMS;
  const homeHref = variant === "recruiter" ? "/recruiter" : "/dashboard";
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ${collapsed ? "w-[68px]" : "w-[240px]"}`}
    >
      {" "}
      {/* Logo */}{" "}
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4">
        {" "}
        <Link href={homeHref} className="flex items-center gap-2.5">
          {" "}
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-sm border border-sidebar-border bg-sidebar-accent text-primary">
            {" "}
            <BrainCircuit className="h-[18px] w-[18px]" />{" "}
          </div>{" "}
          {!collapsed && (
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-sidebar-foreground">
              {" "}
              karworks{" "}
            </span>
          )}{" "}
        </Link>{" "}
      </div>{" "}
      {/* Nav links */}{" "}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {" "}
        <ul className="flex flex-col gap-1">
          {" "}
          {navItems.map((item) => {
            const active =
              item.href === homeHref
                ? pathname === item.href
                : pathname.startsWith(item.matchPrefix);
            const label = t(item.labelKey);
            return (
              <li key={item.href}>
                {" "}
                <Link
                  href={item.href}
                  data-tour={item.tourId}
                  className={`group flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors ${active ? "border border-primary/25 bg-primary/10 text-primary" : "border border-transparent text-muted-foreground hover:border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
                  title={collapsed ? label : undefined}
                >
                  {" "}
                  <span className="flex-shrink-0">{item.icon}</span>{" "}
                  {!collapsed && <span>{label}</span>}{" "}
                </Link>{" "}
              </li>
            );
          })}{" "}
        </ul>{" "}
      </nav>{" "}
      {/* Bottom controls */}{" "}
      <div className="flex flex-col gap-2 border-t border-sidebar-border p-3">
        {" "}
        <div
          className={`flex items-center ${collapsed ? "justify-center" : "justify-between"}`}
        >
          {" "}
          <UserButton
            appearance={{
              elements: { avatarBox: "h-8 w-8 ring-2 ring-white/10" },
            }}
          />{" "}
          {!collapsed && <ThemeToggle />}{" "}
        </div>{" "}
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className="w-full justify-center text-muted-foreground hover:text-foreground"
        >
          {" "}
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}{" "}
          {!collapsed && (
            <span className="ml-2 text-xs">{t("nav.collapse")}</span>
          )}
        </Button>{" "}
      </div>{" "}
    </aside>
  );
}
