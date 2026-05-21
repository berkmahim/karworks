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
  Sparkles,
  UserCog,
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
    label: "Start Interview",
    href: "/start",
    icon: <Sparkles className="h-[18px] w-[18px]" />,
    matchPrefix: "/start",
  },
  {
    label: "Profile",
    href: "/profile/setup",
    icon: <UserCog className="h-[18px] w-[18px]" />,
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
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-zinc-950/92 shadow-2xl shadow-black/40 backdrop-blur-xl transition-[width] duration-200 ${
        collapsed ? "w-[68px]" : "w-[240px]"
      }`}
    >
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] text-emerald-300 shadow-[0_0_24px_-12px] shadow-emerald-300">
            <BrainCircuit className="h-[18px] w-[18px]" />
          </div>
          {!collapsed && (
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-white">
              karworks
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
                      ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
                      : "border border-transparent text-zinc-500 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-100"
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
      <div className="flex flex-col gap-2 border-t border-white/10 p-3">
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
          <UserButton
            appearance={{
              elements: { avatarBox: "h-8 w-8 ring-2 ring-white/10" },
            }}
          />
          {!collapsed && <ThemeToggle />}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className="w-full justify-center text-zinc-500 hover:text-zinc-100"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && <span className="ml-2 text-xs">Collapse</span>}
        </Button>
      </div>
    </aside>
  );
}
