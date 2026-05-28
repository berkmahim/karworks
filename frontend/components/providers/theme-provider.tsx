"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Application theme provider — thin wrapper around `next-themes`.
 *
 * The root layout sets `suppressHydrationWarning` on `<html>` so the
 * theme-attribute mismatch between the server (no theme known) and the
 * client (theme read from localStorage / system) is silenced. That's the
 * pattern next-themes documents.
 *
 * We deliberately do NOT gate `children` behind a `mounted` flag. The
 * previous implementation wrapped children in a hidden `<div>` until
 * mount, which changed the DOM hierarchy on the next render and forced
 * the entire client subtree (including `useTransition` state on the
 * onboarding page) to unmount + remount — surfacing as an apparently
 * stuck page after `afterSignInUrl` / `afterSignUpUrl` redirect.
 *
 * If you need a "theme-aware" UI bit that only renders after mount
 * (e.g. a current-theme indicator that calls `useTheme()`), gate THAT
 * component, not the whole tree.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
