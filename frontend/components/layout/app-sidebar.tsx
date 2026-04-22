"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  LayoutDashboard,
  FileText,
  History,
  BrainCircuit,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  FileSearch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSidebar } from "@/components/layout/sidebar-context";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  matchPrefix: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
    matchPrefix: "/dashboard",
  },
  {
    label: "My Resumes",
    href: "/profile/setup",
    icon: <FileText className="h-[18px] w-[18px]" />,
    matchPrefix: "/profile",
  },
  {
    label: "View CV Analysis",
    href: "/resume-analysis",
    icon: <FileSearch className="h-[18px] w-[18px]" />,
    matchPrefix: "/resume-analysis",
  },
  {
    label: "Interview History",
    href: "/interviews",
    icon: <History className="h-[18px] w-[18px]" />,
    matchPrefix: "/interviews",
  },
  {
    label: "AI Career Coach",
    href: "/reports/global",
    icon: <BrainCircuit className="h-[18px] w-[18px]" />,
    matchPrefix: "/reports",
  },
  {
    label: "Billing",
    href: "/billing",
    icon: <CreditCard className="h-[18px] w-[18px]" />,
    matchPrefix: "/billing",
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-card transition-[width] duration-200 ${
        collapsed ? "w-[68px]" : "w-[240px]"
      }`}
    >
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BrainCircuit className="h-[18px] w-[18px]" />
          </div>
          {!collapsed && (
            <span className="text-sm font-bold tracking-tight text-foreground whitespace-nowrap">
              AI Interview
            </span>
          )}
        </Link>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.matchPrefix);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="flex-shrink-0">{item.icon}</span>
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom controls */}
      <div className="border-t border-border p-3 flex flex-col gap-2">
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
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
          className="w-full justify-center text-muted-foreground hover:text-foreground"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && <span className="ml-2 text-xs">Collapse</span>}
        </Button>
      </div>
    </aside>
  );
}
