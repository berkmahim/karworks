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
    "nav.growth": "Growth",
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
    "settings.privacy.title": "Privacy & data",
    "settings.privacy.description":
      "Export everything we hold about you, or close your account. These are your data-protection rights (GDPR Articles 15, 17 & 20).",
    "settings.privacy.export": "Download my data",
    "settings.privacy.exporting": "Preparing…",
    "settings.privacy.exportHelp":
      "Downloads a complete JSON copy of your profile, interviews, scorecards, and reports.",
    "settings.privacy.delete": "Delete my account",
    "settings.privacy.deleting": "Deleting…",
    "settings.privacy.deleteHelp":
      "Permanently scrubs your personal data. Anonymized records may be retained for analytics and audit.",
    "settings.privacy.deleteConfirmTitle": "Delete your account?",
    "settings.privacy.deleteConfirmBody":
      "This anonymizes your profile, CV, interviews, and reports. It cannot be undone. Type DELETE to confirm.",
    "settings.privacy.deleteConfirmPlaceholder": "Type DELETE",
    "settings.privacy.deleteConfirmAction": "Permanently delete",
    "settings.privacy.deleted":
      "Your account data has been anonymized. Sign out to finish.",
    "settings.privacy.signOut": "Sign out",
    "settings.saved": "Settings saved on this device.",
    "notifications.title": "Notifications",
    "notifications.empty": "You're all caught up.",
    "notifications.markAllRead": "Mark all read",
    "notifications.open": "Open notifications",
    "growth.title": "Your Growth",
    "growth.subtitle":
      "Track your interview progress and skill gaps over time.",
    "growth.loading": "Loading your growth data…",
    "growth.empty.title": "No evaluated interviews yet",
    "growth.empty.body":
      "Complete an interview to start tracking your progress and skill gaps.",
    "growth.empty.cta": "Start an interview",
    "growth.summary.title": "Progress summary",
    "growth.summary.totalEvaluated": "Interviews evaluated",
    "growth.summary.average": "Average overall",
    "growth.summary.best": "Best overall",
    "growth.summary.latest": "Latest overall",
    "growth.timeline.title": "Score timeline",
    "growth.timeline.overall": "Overall",
    "growth.timeline.cv": "CV",
    "growth.timeline.interview": "Interview",
    "growth.timeline.delivery": "Delivery",
    "growth.timeline.viewScorecard": "View scorecard",
    "growth.categories.title": "By category",
    "growth.categories.sessions": "sessions",
    "growth.skills.title": "Skill-gap tracker",
    "growth.skills.focusHeading": "Focus areas",
    "growth.skills.strengthsHeading": "Strengths",
    "growth.skills.noGaps": "No skill gaps detected — keep it up!",
    "growth.skills.sessionsSuffix": "sessions",
    "growth.skills.buildPlan": "Build a learning plan",
    "growth.skills.priority.focus": "Focus",
    "growth.skills.priority.developing": "Developing",
    "growth.skills.priority.strong": "Strong",
    "growth.trend.up": "Improving",
    "growth.trend.down": "Declining",
    "growth.trend.flat": "Steady",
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
    "nav.growth": "Gelişim",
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
    "settings.privacy.title": "Gizlilik ve veriler",
    "settings.privacy.description":
      "Hakkınızda tuttuğumuz tüm verileri dışa aktarın veya hesabınızı kapatın. Bunlar veri koruma haklarınızdır (KVKK / GDPR 15, 17 ve 20. Maddeler).",
    "settings.privacy.export": "Verilerimi indir",
    "settings.privacy.exporting": "Hazırlanıyor…",
    "settings.privacy.exportHelp":
      "Profilinizin, mülakatlarınızın, skor kartlarınızın ve raporlarınızın tam bir JSON kopyasını indirir.",
    "settings.privacy.delete": "Hesabımı sil",
    "settings.privacy.deleting": "Siliniyor…",
    "settings.privacy.deleteHelp":
      "Kişisel verilerinizi kalıcı olarak temizler. Anonimleştirilmiş kayıtlar analiz ve denetim için saklanabilir.",
    "settings.privacy.deleteConfirmTitle": "Hesabınızı silmek istiyor musunuz?",
    "settings.privacy.deleteConfirmBody":
      "Bu işlem profilinizi, CV'nizi, mülakatlarınızı ve raporlarınızı anonimleştirir. Geri alınamaz. Onaylamak için DELETE yazın.",
    "settings.privacy.deleteConfirmPlaceholder": "DELETE yazın",
    "settings.privacy.deleteConfirmAction": "Kalıcı olarak sil",
    "settings.privacy.deleted":
      "Hesap verileriniz anonimleştirildi. Bitirmek için çıkış yapın.",
    "settings.privacy.signOut": "Çıkış yap",
    "settings.saved": "Ayarlar bu cihazda kaydedildi.",
    "notifications.title": "Bildirimler",
    "notifications.empty": "Her şeyi gördünüz.",
    "notifications.markAllRead": "Tümünü okundu işaretle",
    "notifications.open": "Bildirimleri aç",
    "growth.title": "Gelişiminiz",
    "growth.subtitle":
      "Mülakat ilerlemenizi ve beceri açıklarınızı zaman içinde izleyin.",
    "growth.loading": "Gelişim verileriniz yükleniyor…",
    "growth.empty.title": "Henüz değerlendirilmiş mülakat yok",
    "growth.empty.body":
      "İlerlemenizi ve beceri açıklarınızı izlemeye başlamak için bir mülakatı tamamlayın.",
    "growth.empty.cta": "Mülakata başla",
    "growth.summary.title": "İlerleme özeti",
    "growth.summary.totalEvaluated": "Değerlendirilen mülakat",
    "growth.summary.average": "Ortalama genel",
    "growth.summary.best": "En iyi genel",
    "growth.summary.latest": "Son genel",
    "growth.timeline.title": "Skor zaman çizelgesi",
    "growth.timeline.overall": "Genel",
    "growth.timeline.cv": "CV",
    "growth.timeline.interview": "Mülakat",
    "growth.timeline.delivery": "Sunum",
    "growth.timeline.viewScorecard": "Skor kartını gör",
    "growth.categories.title": "Kategoriye göre",
    "growth.categories.sessions": "oturum",
    "growth.skills.title": "Beceri açığı takibi",
    "growth.skills.focusHeading": "Odak alanları",
    "growth.skills.strengthsHeading": "Güçlü yönler",
    "growth.skills.noGaps": "Beceri açığı bulunamadı — böyle devam!",
    "growth.skills.sessionsSuffix": "oturum",
    "growth.skills.buildPlan": "Öğrenme planı oluştur",
    "growth.skills.priority.focus": "Odak",
    "growth.skills.priority.developing": "Gelişiyor",
    "growth.skills.priority.strong": "Güçlü",
    "growth.trend.up": "Yükseliyor",
    "growth.trend.down": "Düşüyor",
    "growth.trend.flat": "Sabit",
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
