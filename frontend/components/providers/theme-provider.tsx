"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  SYSTEM_DARK_QUERY,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  isThemeChoice,
  type ResolvedTheme,
  type ThemeChoice,
} from "@/lib/theme";

interface ThemeContextValue {
  theme: ThemeChoice;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia(SYSTEM_DARK_QUERY).matches ? "dark" : "light";
}

function resolveTheme(theme: ThemeChoice): ResolvedTheme {
  return theme === "system" ? getSystemTheme() : theme;
}

function readStoredTheme(): ThemeChoice {
  if (typeof window === "undefined") return "system";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  const storedTheme = stored ?? undefined;
  return isThemeChoice(storedTheme) ? storedTheme : "system";
}

function readInitialThemeState(): {
  theme: ThemeChoice;
  resolvedTheme: ResolvedTheme;
} {
  const theme = readStoredTheme();
  return { theme, resolvedTheme: resolveTheme(theme) };
}

function persistTheme(theme: ThemeChoice) {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}

function applyTheme(theme: ThemeChoice, resolvedTheme: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", resolvedTheme === "dark");
  root.style.colorScheme = resolvedTheme;
  root.dataset.theme = theme;
}

/**
 * Script-free application theme provider.
 *
 * `next-themes@0.4.x` renders an inline script from its client provider, which
 * React 19/Next 16 reports as a client-rendered script tag. The pre-paint
 * bootstrap lives in the server root layout; this client provider keeps the
 * small API surface Karworks uses and never emits script tags or extra text
 * nodes.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>(
    () => readInitialThemeState().theme,
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(
    () => readInitialThemeState().resolvedTheme,
  );

  useEffect(() => {
    const { theme: storedTheme, resolvedTheme: nextResolvedTheme } =
      readInitialThemeState();

    setThemeState(storedTheme);
    setResolvedTheme(nextResolvedTheme);
    persistTheme(storedTheme);
    applyTheme(storedTheme, nextResolvedTheme);
  }, []);

  useEffect(() => {
    const media = window.matchMedia(SYSTEM_DARK_QUERY);
    const onChange = () => {
      setResolvedTheme((current) => {
        if (theme !== "system") return current;
        const nextResolvedTheme = getSystemTheme();
        applyTheme("system", nextResolvedTheme);
        return nextResolvedTheme;
      });
    };

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeChoice) => {
    persistTheme(nextTheme);
    const nextResolvedTheme = resolveTheme(nextTheme);

    setThemeState(nextTheme);
    setResolvedTheme(nextResolvedTheme);
    applyTheme(nextTheme, nextResolvedTheme);
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
