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
  Sparkles,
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
  /** Stable anchor for the onboarding spotlight tour, when this item is a step. */
  tourId?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const CANDIDATE_GROUPS: NavGroup[] = [
  {
    label: "Main",
    items: [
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
    ],
  },
  {
    label: "Practice",
    items: [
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
    ],
  },
  {
    label: "Account",
    items: [
      {
        labelKey: "nav.profile",
        href: "/profile/setup",
        icon: <UserCog className="h-[18px] w-[18px]" />,
        matchPrefix: "/profile",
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
    ],
  },
];

const RECRUITER_GROUPS: NavGroup[] = [
  {
    label: "Main",
    items: [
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
    ],
  },
  {
    label: "Manage",
    items: [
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
    ],
  },
  {
    label: "Account",
    items: [
      {
        labelKey: "nav.settings",
        href: "/recruiter/settings",
        icon: <Settings className="h-[18px] w-[18px]" />,
        matchPrefix: "/recruiter/settings",
      },
    ],
  },
];

/** Flat list kept for backward-compat callers that still import NAV_ITEMS. */
const NAV_ITEMS: NavItem[] = CANDIDATE_GROUPS.flatMap((g) => g.items);
const RECRUITER_NAV_ITEMS: NavItem[] = RECRUITER_GROUPS.flatMap((g) => g.items);

export { NAV_ITEMS, RECRUITER_NAV_ITEMS };

export function AppSidebar({
  variant = "candidate",
}: {
  variant?: AppSidebarVariant;
}) {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();
  const { t } = useLanguage();
  const groups = variant === "recruiter" ? RECRUITER_GROUPS : CANDIDATE_GROUPS;
  const homeHref = variant === "recruiter" ? "/recruiter" : "/dashboard";

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ${collapsed ? "w-[68px]" : "w-[248px]"}`}
    >
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-4">
        <Link href={homeHref} className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-border">
            <div className="h-4 w-4 rounded-[3px] bg-gradient-to-br from-foreground to-foreground/60" />
          </div>
          {!collapsed && (
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-sidebar-foreground">
              karworks
            </span>
          )}
        </Link>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="flex flex-col gap-5">
          {groups.map((group, gi) => (
            <div key={group.label} className="flex flex-col gap-1">
              {!collapsed && (
                <p className="px-3 pb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/60">
                  {group.label}
                </p>
              )}
              {collapsed && gi > 0 && (
                <div className="mx-2 my-1 h-px bg-border" />
              )}
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === homeHref
                      ? pathname === item.href
                      : pathname.startsWith(item.matchPrefix);
                  const label = t(item.labelKey);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        data-tour={item.tourId}
                        className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
                        title={collapsed ? label : undefined}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                        )}
                        <span className="flex-shrink-0">{item.icon}</span>
                        {!collapsed && <span>{label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Bottom controls */}
      <div className="flex flex-col gap-2 border-t border-border p-3">
        {!collapsed && (
          <Link
            href={variant === "recruiter" ? "/recruiter/analytics" : "/start"}
            className="group flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground transition-all hover:border-primary/30 hover:bg-primary/5"
          >
            <span
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md"
              style={{
                background:
                  "color-mix(in oklch, var(--primary) 10%, transparent)",
              }}
            >
              <Sparkles className="h-4 w-4 text-primary" />
            </span>
            <span className="flex-1">
              {variant === "recruiter" ? "View analytics" : "Start interview"}
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
        <div
          className={`flex items-center ${collapsed ? "justify-center" : "justify-between"}`}
        >
          <UserButton
            appearance={{
              elements: { avatarBox: "h-8 w-8 ring-2 ring-border" },
            }}
          />
          {!collapsed && <ThemeToggle />}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className="w-full justify-center rounded-lg text-muted-foreground hover:text-foreground"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
          {!collapsed && (
            <span className="ml-2 text-xs">{t("nav.collapse")}</span>
          )}
        </Button>
      </div>
    </aside>
  );
}