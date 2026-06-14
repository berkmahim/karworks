export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
export const THEME_COOKIE_NAME = "karworks_theme";
export const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

export function isThemeChoice(value: string | undefined): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

export const THEME_BOOTSTRAP_SCRIPT = `(() => {
  const storageKey = ${JSON.stringify(THEME_STORAGE_KEY)};
  const cookieName = ${JSON.stringify(THEME_COOKIE_NAME)};
  const systemQuery = ${JSON.stringify(SYSTEM_DARK_QUERY)};
  const root = document.documentElement;

  function isTheme(value) {
    return value === "light" || value === "dark" || value === "system";
  }

  function readCookieTheme() {
    const match = document.cookie.match(new RegExp("(?:^|; )" + cookieName + "=([^;]*)"));
    if (!match) return null;
    try {
      const value = decodeURIComponent(match[1]);
      return isTheme(value) ? value : null;
    } catch {
      return null;
    }
  }

  try {
    const storedTheme = localStorage.getItem(storageKey);
    const theme = isTheme(storedTheme) ? storedTheme : readCookieTheme() || "system";
    const resolvedTheme =
      theme === "system" && window.matchMedia(systemQuery).matches ? "dark" : theme === "dark" ? "dark" : "light";

    root.classList.toggle("dark", resolvedTheme === "dark");
    root.style.colorScheme = resolvedTheme;
    root.dataset.theme = theme;
  } catch {
    const theme = readCookieTheme() || "system";
    root.dataset.theme = theme;
  }
})();`;
