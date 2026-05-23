import { getFallbackLocale, translate } from "@/lib/i18n";

describe("i18n helpers", () => {
  it("resolves explicit supported locales", () => {
    expect(getFallbackLocale("en")).toBe("en");
    expect(getFallbackLocale("tr")).toBe("tr");
  });

  it("falls back Turkish browser locale variants to Turkish", () => {
    expect(getFallbackLocale("tr-TR")).toBe("tr");
  });

  it("uses English for unsupported or empty locales", () => {
    expect(getFallbackLocale("de-DE")).toBe("en");
    expect(getFallbackLocale(undefined)).toBe("en");
  });

  it("translates shared navigation labels", () => {
    expect(translate("en", "nav.settings")).toBe("Settings");
    expect(translate("tr", "nav.settings")).toBe("Ayarlar");
  });
});
