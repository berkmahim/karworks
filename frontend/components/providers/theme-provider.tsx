"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Application theme provider — wraps `next-themes` and defers attribute
 * injection until after mount.
 *
 * Why the `mounted` gate? On the very first client render, `next-themes`
 * cannot know the user's preferred colour scheme until it reads localStorage,
 * which is unavailable during SSR. Without the gate, the server emits a
 * bare `<html>` while the client immediately swaps in `class="dark"`, causing
 * React to discard the hydrated DOM. In some flows (e.g. Clerk's
 * `afterSignUpUrl` → /onboarding redirect) this manifests as a black screen
 * because the hydration error unmounts the entire tree.
 *
 * By rendering children transparently until mount, hydration matches the
 * server output exactly and `next-themes` applies the theme on the next
 * client-only render cycle.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      {mounted ? children : <div style={{ visibility: "hidden" }}>{children}</div>}
    </NextThemesProvider>
  );
}
