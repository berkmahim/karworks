import {
  SYSTEM_DARK_QUERY,
  THEME_BOOTSTRAP_SCRIPT,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  isThemeChoice,
} from "@/lib/theme";

describe("theme helpers", () => {
  it("accepts only supported theme choices", () => {
    expect(isThemeChoice("light")).toBe(true);
    expect(isThemeChoice("dark")).toBe(true);
    expect(isThemeChoice("system")).toBe(true);
    expect(isThemeChoice("sepia")).toBe(false);
    expect(isThemeChoice(undefined)).toBe(false);
  });

  it("keeps the pre-paint bootstrap wired to the shared theme contract", () => {
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(THEME_COOKIE_NAME);
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(SYSTEM_DARK_QUERY);
    expect(THEME_BOOTSTRAP_SCRIPT).toContain('root.classList.toggle("dark"');
  });
});
