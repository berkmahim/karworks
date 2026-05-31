"use client";

import { type ReactNode } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppFooter } from "@/components/layout/app-footer";
import { TopHeader } from "@/components/layout/top-header";
import { SidebarProvider, useSidebar } from "@/components/layout/sidebar-context";

type AppShellVariant = "candidate" | "recruiter";

function ShellInner({
  children,
  variant,
}: {
  children: ReactNode;
  variant: AppShellVariant;
}) {
  const { collapsed } = useSidebar();

  return (
    <div className="relative flex min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -left-32 top-20 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-500/10" />
        <div className="absolute bottom-10 right-10 h-80 w-80 rounded-full bg-blue-500/8 blur-3xl dark:bg-blue-500/10" />
        <div className="absolute inset-0 kw-grid-bg opacity-55 dark:opacity-80" />
      </div>
      <AppSidebar variant={variant} />
      <div
        className="relative z-10 flex flex-1 flex-col transition-[padding] duration-200"
        style={{ paddingLeft: collapsed ? 68 : 240 }}
      >
        <TopHeader variant={variant} />
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-6">
            {children}
            <AppFooter variant={variant} />
          </div>
        </main>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  variant = "candidate",
}: {
  children: ReactNode;
  variant?: AppShellVariant;
}) {
  return (
    <SidebarProvider>
      <ShellInner variant={variant}>{children}</ShellInner>
    </SidebarProvider>
  );
}
