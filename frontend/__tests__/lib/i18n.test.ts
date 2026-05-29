import { getFallbackLocale, translate } from "@/lib/i18n";
import { LEGACY_TR_PHRASES } from "@/lib/i18n-phrases";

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

  it("translates candidate-growth and notification surfaces in both locales", () => {
    expect(translate("en", "nav.growth")).toBe("Growth");
    expect(translate("tr", "nav.growth")).toBe("Gelişim");
    expect(translate("en", "growth.title")).toBe("Your Growth");
    expect(translate("tr", "growth.title")).toBe("Gelişiminiz");
    expect(translate("en", "notifications.title")).toBe("Notifications");
    expect(translate("tr", "notifications.title")).toBe("Bildirimler");
  });

  it("contains Turkish legacy translations for high-traffic hardcoded screens", () => {
    expect(LEGACY_TR_PHRASES["Start Interview"]).toBe("Mülakata Başla");
    expect(LEGACY_TR_PHRASES["Interview History"]).toBe("Mülakat Geçmişi");
    expect(LEGACY_TR_PHRASES["Upload new CV"]).toBe("Yeni CV yükle");
  });
});
