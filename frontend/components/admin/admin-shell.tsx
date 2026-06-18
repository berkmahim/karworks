"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  FileClock,
  Flag,
  Gauge,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  UsersRound,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import type { AdminMe } from "@/lib/api";
const NAV_ITEMS = [
  { label: "Overview", href: "/admin", match: "/admin", icon: Gauge },
  {
    label: "Users",
    href: "/admin/users",
    match: "/admin/users",
    icon: UsersRound,
  },
  {
    label: "Organizations",
    href: "/admin/orgs",
    match: "/admin/orgs",
    icon: Building2,
  },
  {
    label: "Enterprise",
    href: "/admin/enterprise",
    match: "/admin/enterprise",
    icon: BriefcaseBusiness,
  },
  {
    label: "Credits & coupons",
    href: "/admin/coupons",
    match: "/admin/coupons",
    icon: Ticket,
  },
  {
    label: "Audit log",
    href: "/admin/audit",
    match: "/admin/audit",
    icon: FileClock,
  },
  {
    label: "Config",
    href: "/admin/config",
    match: "/admin/config",
    icon: Settings,
  },
  {
    label: "Moderation",
    href: "/admin/moderation",
    match: "/admin/moderation",
    icon: Flag,
  },
  {
    label: "System",
    href: "/admin/system",
    match: "/admin/system",
    icon: Activity,
  },
  {
    label: "Admins",
    href: "/admin/admins",
    match: "/admin/admins",
    icon: UsersRound,
  },
];
export function AdminShell({
  admin,
  children,
}: {
  admin: AdminMe;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="relative flex min-h-screen bg-background text-foreground">
      {" "}
      <div className="pointer-events-none fixed inset-0">
        {" "}
        <div className="absolute inset-0 kw-grid-bg opacity-45 dark:opacity-70" />{" "}
      </div>{" "}
      <aside className="fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r border-border bg-background">
        {" "}
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          {" "}
          <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-muted/20 text-destructive">
            {" "}
            <ShieldAlert className="h-5 w-5" />{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="text-sm font-semibold tracking-tight">
              karworks
            </p>{" "}
            <p className="font-mono text-[11px] uppercase text-muted-foreground">
              {" "}
              Platform Admin{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <nav className="flex-1 px-3 py-4">
          {" "}
          <ul className="flex flex-col gap-1">
            {" "}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.match);
              return (
                <li key={item.href}>
                  {" "}
                  <Link
                    href={item.href}
                    className={`flex items-center gap-3 rounded-sm border px-3 py-2.5 text-sm font-medium transition-colors ${active ? "border-destructive/35 bg-destructive/10 text-destructive" : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"}`}
                  >
                    {" "}
                    <Icon className="h-[18px] w-[18px]" />{" "}
                    <span>{item.label}</span>{" "}
                  </Link>{" "}
                </li>
              );
            })}{" "}
          </ul>{" "}
        </nav>{" "}
        <div className="border-t border-border p-4">
          {" "}
          <div className="rounded-sm border border-border bg-muted/20 p-3">
            {" "}
            <div className="flex items-center gap-2 text-sm font-semibold">
              {" "}
              <ShieldCheck className="h-4 w-4 text-destructive" />{" "}
              <span>{admin.role.replace("_", " ")}</span>{" "}
            </div>{" "}
            <p className="mt-1 text-xs text-muted-foreground">
              {" "}
              Access source:{" "}
              {admin.source === "env" ? "ADMIN_USER_IDS" : "roster"}{" "}
            </p>{" "}
          </div>{" "}
          <div className="mt-4 flex items-center justify-between">
            {" "}
            <UserButton
              appearance={{
                elements: { avatarBox: "h-8 w-8 ring-2 ring-red-500/15" },
              }}
            />{" "}
            <ThemeToggle />{" "}
          </div>{" "}
        </div>{" "}
      </aside>{" "}
      <div className="relative z-10 flex min-h-screen flex-1 flex-col pl-[252px]">
        {" "}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background px-8">
          {" "}
          <div>
            {" "}
            <p className="font-mono text-[11px] uppercase text-muted-foreground">
              {" "}
              Internal Operations{" "}
            </p>{" "}
            <p className="text-sm text-muted-foreground">
              {" "}
              English-only platform control surface{" "}
            </p>{" "}
          </div>{" "}
          <div className="rounded-sm border border-border bg-background px-3 py-1 font-mono text-[11px] uppercase text-muted-foreground">
            {" "}
            Audit every write{" "}
          </div>{" "}
        </header>{" "}
        <main className="flex-1 px-8 py-7">
          {" "}
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6">
            {" "}
            {children}{" "}
          </div>{" "}
        </main>{" "}
      </div>{" "}
    </div>
  );
}
