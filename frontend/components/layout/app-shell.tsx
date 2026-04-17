"use client";

import { type ReactNode } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { SidebarProvider, useSidebar } from "@/components/layout/sidebar-context";

function ShellInner({ children }: { children: ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar />
      <div
        className="flex flex-1 flex-col transition-[padding] duration-200"
        style={{ paddingLeft: collapsed ? 68 : 240 }}
      >
        <TopHeader />
        <main className="flex-1 px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <ShellInner>{children}</ShellInner>
    </SidebarProvider>
  );
}
