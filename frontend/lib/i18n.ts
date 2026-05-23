export const LOCALE_COOKIE_NAME = "karworks_locale";
export const LOCALE_STORAGE_KEY = "karworks.locale";

export const SUPPORTED_LOCALES = ["en", "tr"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  tr: "Türkçe",
};

export const dictionaries = {
  en: {
    "common.appName": "karworks",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.loading": "Loading",
    "common.enabled": "Enabled",
    "common.disabled": "Disabled",
    "common.system": "System",
    "common.light": "Light",
    "common.dark": "Dark",
    "common.english": "English",
    "common.turkish": "Turkish",
    "nav.overview": "Overview",
    "nav.startInterview": "Start Interview",
    "nav.profile": "Profile",
    "nav.cvAnalysis": "View CV Analysis",
    "nav.interviewHistory": "Interview History",
    "nav.careerCoach": "AI Career Coach",
    "nav.billing": "Billing",
    "nav.settings": "Settings",
    "nav.collapse": "Collapse",
    "nav.recruiterPanel": "Recruiter Panel",
    "nav.dashboard": "Dashboard",
    "nav.jobs": "Jobs",
    "nav.signIn": "Sign In",
    "nav.getStarted": "Get Started",
    "breadcrumb.editProfile": "Edit Profile",
    "breadcrumb.careerAnalysis": "Career Analysis",
    "header.credits": "Credits",
    "theme.toggle": "Toggle theme",
    "footer.description":
      "Evidence-led AI interview practice, profile calibration, and career reporting in one secure workspace.",
    "footer.secureWorkspace": "Secure candidate workspace",
    "settings.title": "Settings",
    "settings.subtitle":
      "Control language, appearance, and workspace preferences from one place.",
    "settings.language.title": "Language",
    "settings.language.description":
      "Choose the interface language used across navigation, shared surfaces, and new localized screens.",
    "settings.language.current": "Current language",
    "settings.language.englishInterface": "English interface",
    "settings.language.turkishInterface": "Turkish interface",
    "settings.appearance.title": "Appearance",
    "settings.appearance.description":
      "Match the interface to your environment or lock it to a preferred theme.",
    "settings.appearance.theme": "Theme",
    "settings.accessibility.title": "Accessibility",
    "settings.accessibility.description":
      "Tune motion and density for longer interview review sessions.",
    "settings.accessibility.reduceMotion": "Reduce motion",
    "settings.accessibility.reduceMotionHelp":
      "Minimizes non-essential transitions and animated effects.",
    "settings.accessibility.compactMode": "Compact data density",
    "settings.accessibility.compactModeHelp":
      "Uses tighter spacing for tables, scorecards, and repeated data surfaces.",
    "settings.interview.title": "Interview Preferences",
    "settings.interview.description":
      "Set local defaults used when preparing practice sessions.",
    "settings.interview.defaultLanguage": "Default interview language",
    "settings.interview.defaultLanguageHelp":
      "Keeps new interview setup screens aligned with your preferred spoken language.",
    "settings.account.title": "Account Shortcuts",
    "settings.account.description":
      "Jump to the places users most often need after changing preferences.",
    "settings.account.profile": "Edit profile",
    "settings.account.billing": "Manage billing",
    "settings.account.resume": "Review CV analysis",
    "settings.saved": "Settings saved on this device.",
  },
  tr: {
    "common.appName": "karworks",
    "common.save": "Kaydet",
    "common.cancel": "Vazgeç",
    "common.loading": "Yükleniyor",
    "common.enabled": "Açık",
    "common.disabled": "Kapalı",
    "common.system": "Sistem",
    "common.light": "Aydınlık",
    "common.dark": "Karanlık",
    "common.english": "İngilizce",
    "common.turkish": "Türkçe",
    "nav.overview": "Genel Bakış",
    "nav.startInterview": "Mülakata Başla",
    "nav.profile": "Profil",
    "nav.cvAnalysis": "CV Analizini Gör",
    "nav.interviewHistory": "Mülakat Geçmişi",
    "nav.careerCoach": "AI Kariyer Koçu",
    "nav.billing": "Faturalandırma",
    "nav.settings": "Ayarlar",
    "nav.collapse": "Daralt",
    "nav.recruiterPanel": "Recruiter Paneli",
    "nav.dashboard": "Panel",
    "nav.jobs": "İlanlar",
    "nav.signIn": "Giriş Yap",
    "nav.getStarted": "Başla",
    "breadcrumb.editProfile": "Profili Düzenle",
    "breadcrumb.careerAnalysis": "Kariyer Analizi",
    "header.credits": "Kredi",
    "theme.toggle": "Temayı değiştir",
    "footer.description":
      "Kanıta dayalı AI mülakat pratiği, profil kalibrasyonu ve kariyer raporlaması tek güvenli çalışma alanında.",
    "footer.secureWorkspace": "Güvenli aday çalışma alanı",
    "settings.title": "Ayarlar",
    "settings.subtitle":
      "Dil, görünüm ve çalışma alanı tercihlerini tek yerden yönetin.",
    "settings.language.title": "Dil",
    "settings.language.description":
      "Gezinme, ortak yüzeyler ve yeni yerelleştirilmiş ekranlarda kullanılacak arayüz dilini seçin.",
    "settings.language.current": "Mevcut dil",
    "settings.language.englishInterface": "İngilizce arayüz",
    "settings.language.turkishInterface": "Türkçe arayüz",
    "settings.appearance.title": "Görünüm",
    "settings.appearance.description":
      "Arayüzü ortamınıza uyarlayın veya tercih ettiğiniz temaya sabitleyin.",
    "settings.appearance.theme": "Tema",
    "settings.accessibility.title": "Erişilebilirlik",
    "settings.accessibility.description":
      "Uzun mülakat inceleme oturumları için hareket ve yoğunluk ayarlarını düzenleyin.",
    "settings.accessibility.reduceMotion": "Hareketi azalt",
    "settings.accessibility.reduceMotionHelp":
      "Zorunlu olmayan geçişleri ve animasyon efektlerini en aza indirir.",
    "settings.accessibility.compactMode": "Kompakt veri yoğunluğu",
    "settings.accessibility.compactModeHelp":
      "Tablolar, skor kartları ve tekrarlı veri alanları için daha sıkı boşluk kullanır.",
    "settings.interview.title": "Mülakat Tercihleri",
    "settings.interview.description":
      "Pratik oturumları hazırlanırken kullanılacak yerel varsayılanları ayarlayın.",
    "settings.interview.defaultLanguage": "Varsayılan mülakat dili",
    "settings.interview.defaultLanguageHelp":
      "Yeni mülakat kurulum ekranlarının tercih ettiğiniz konuşma diliyle uyumlu kalmasını sağlar.",
    "settings.account.title": "Hesap Kısayolları",
    "settings.account.description":
      "Tercihleri değiştirdikten sonra kullanıcıların en çok ihtiyaç duyduğu alanlara geçin.",
    "settings.account.profile": "Profili düzenle",
    "settings.account.billing": "Faturalandırmayı yönet",
    "settings.account.resume": "CV analizini incele",
    "settings.saved": "Ayarlar bu cihazda kaydedildi.",
  },
} as const;

export type MessageKey = keyof (typeof dictionaries)["en"];

export function isLocale(value: string | undefined | null): value is Locale {
  return SUPPORTED_LOCALES.some((locale) => locale === value);
}

export function getFallbackLocale(value: string | undefined | null): Locale {
  if (isLocale(value)) {
    return value;
  }

  if (value?.toLowerCase().startsWith("tr")) {
    return "tr";
  }

  return "en";
}

export function translate(locale: Locale, key: MessageKey): string {
  return dictionaries[locale][key] ?? dictionaries.en[key];
}
