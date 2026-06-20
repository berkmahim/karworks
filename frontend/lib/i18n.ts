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
    "nav.browseJobs": "Browse Jobs",
    "nav.applications": "Applications",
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
    "nav.candidates": "Candidates",
    "nav.templates": "Templates",
    "nav.team": "Team",
    "nav.analytics": "Analytics",
    "nav.audit": "Audit",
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
    "settings.language.hint":
      "Controls the language of the app's buttons, menus, and labels only. It does not change the language your AI interviewer speaks — set that under Interview Preferences below.",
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
    "settings.interview.hint":
      "Sets the language your AI interviewer actually speaks during voice interviews. This is separate from the app's interface language above.",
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
    "growth.loop.title": "Next practice loop",
    "growth.loop.hint":
      "A single action plan built from your score trend and weakest skill axes: what to drill, what to review, and which interview to repeat next.",
    "growth.loop.drills": "Weak-skill drills",
    "growth.loop.repeat": "Repeat interview plan",
    "growth.loop.startRetry": "Start retry",
    "growth.loop.reviewSource": "Review source scorecard",
    "growth.loop.start": "Start baseline",
    "growth.loop.needs_focus": "Needs focus",
    "growth.loop.improving": "Improving",
    "growth.loop.ready": "Ready to raise level",
    "growth.trend.up": "Improving",
    "growth.trend.down": "Declining",
    "growth.trend.flat": "Steady",
    "growth.summary.hint":
      "A high-level snapshot of your progress: how many interviews you've completed, your average and best overall scores, and where your latest result is trending.",
    "growth.skills.hint":
      "Skills the AI has been tracking across your interviews. Focus areas are where you score lowest and should practice; strengths are where you consistently do well.",
    "growth.categories.hint":
      "Your average score broken down by interview type (e.g. Technical, HR, Coding), so you can see which formats you're strongest in.",
    "growth.timeline.hint":
      "Every evaluated session over time, newest first, with its CV, interview, delivery, and overall scores. Click a row to open the full scorecard.",
    "onboarding.launch": "Take a tour",
    "onboarding.next": "Next",
    "onboarding.back": "Back",
    "onboarding.done": "Done",
    "onboarding.skip": "Skip",
    "onboarding.progress": "{{current}} of {{total}}",
    "onboarding.candidate.welcome.title": "Welcome to karworks",
    "onboarding.candidate.welcome.desc":
      "A 30-second tour of your workspace — what you can do and where to find it. You can replay it anytime from the top bar.",
    "onboarding.candidate.start.title": "Start an interview",
    "onboarding.candidate.start.desc":
      "Launch an AI voice interview tailored to your profile. This is where most sessions begin.",
    "onboarding.candidate.growth.title": "Track your growth",
    "onboarding.candidate.growth.desc":
      "See your score trend, per-skill progress, and focus areas across every interview.",
    "onboarding.candidate.cv.title": "Analyze your CV",
    "onboarding.candidate.cv.desc":
      "Upload your CV for a deep insight report — strengths, gaps, and a tailored interview strategy.",
    "onboarding.candidate.history.title": "Review past interviews",
    "onboarding.candidate.history.desc":
      "Open any completed session to read its full scorecard and coaching feedback.",
    "onboarding.candidate.settings.title": "Language & preferences",
    "onboarding.candidate.settings.desc":
      "Switch the interface language, theme, and your spoken interview language here.",
    "onboarding.recruiter.welcome.title": "Welcome to karworks",
    "onboarding.recruiter.welcome.desc":
      "A quick tour of your hiring workspace — what you can do and where to find it. Replay it anytime from the top bar.",
    "onboarding.recruiter.org.title": "Set up your organization",
    "onboarding.recruiter.org.desc":
      "Create or switch your company workspace here. Everything — jobs, candidates, team — lives inside it.",
    "onboarding.recruiter.jobs.title": "Post a job",
    "onboarding.recruiter.jobs.desc":
      "Create a role and let the AI screen applicants against it automatically.",
    "onboarding.recruiter.candidates.title": "Review candidates",
    "onboarding.recruiter.candidates.desc":
      "Compare ranked, evidence-backed scorecards and move people through your pipeline.",
    "onboarding.recruiter.templates.title": "Reusable templates",
    "onboarding.recruiter.templates.desc":
      "Save job blueprints, question banks, and email templates to reuse across roles.",
    "onboarding.recruiter.team.title": "Manage your team",
    "onboarding.recruiter.team.desc":
      "Invite colleagues and track seat usage for your organization.",
    "credits.title": "Credits",
    "credits.subtitle":
      "Spend credits on interviews, CV analysis, and coding runs. Redeem a coupon to top up.",
    "credits.balance": "Current balance",
    "credits.unit": "credits",
    "credits.redeem.title": "Redeem a coupon",
    "credits.redeem.placeholder": "Enter coupon code",
    "credits.redeem.button": "Redeem",
    "credits.redeem.success": "Added {n} credits to your balance.",
    "credits.history.title": "Transaction history",
    "credits.history.empty": "No transactions yet.",
    "credits.buy.title": "Buy credits",
    "credits.buy.soon": "Card top-ups are coming soon.",
    "credits.insufficient": "You're out of credits. Redeem a coupon to continue.",
    "credits.reason.SIGNUP_GRANT": "Signup bonus",
    "credits.reason.ACTION_SPEND": "Action",
    "credits.reason.COUPON_REDEMPTION": "Coupon",
    "credits.reason.ADMIN_ADJUSTMENT": "Adjustment",
    "credits.reason.STRIPE_PURCHASE": "Purchase",
    "credits.reason.REFUND": "Refund",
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
    "nav.browseJobs": "İş İlanları",
    "nav.applications": "Başvurular",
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
    "nav.candidates": "Adaylar",
    "nav.templates": "Şablonlar",
    "nav.team": "Ekip",
    "nav.analytics": "Analitik",
    "nav.audit": "Denetim",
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
    "settings.language.hint":
      "Yalnızca uygulamanın düğme, menü ve etiketlerinin dilini değiştirir. Yapay zekâ mülakatçınızın konuştuğu dili değiştirmez — onu aşağıdaki Mülakat Tercihleri'nden ayarlayın.",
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
    "settings.interview.hint":
      "Sesli mülakatlar sırasında yapay zekâ mülakatçınızın gerçekten konuştuğu dili belirler. Bu, yukarıdaki arayüz dilinden ayrıdır.",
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
    "growth.loop.title": "Sonraki pratik döngüsü",
    "growth.loop.hint":
      "Skor eğiliminiz ve en zayıf beceri eksenlerinizden oluşturulan tek aksiyon planı: neyi çalışacağınız, neyi gözden geçireceğiniz ve hangi mülakatı tekrar edeceğiniz.",
    "growth.loop.drills": "Zayıf beceri egzersizleri",
    "growth.loop.repeat": "Tekrar mülakat planı",
    "growth.loop.startRetry": "Tekrarı başlat",
    "growth.loop.reviewSource": "Kaynak skor kartını incele",
    "growth.loop.start": "Başlangıç ölçümü",
    "growth.loop.needs_focus": "Odak gerekiyor",
    "growth.loop.improving": "Gelişiyor",
    "growth.loop.ready": "Seviyeyi yükseltmeye hazır",
    "growth.trend.up": "Yükseliyor",
    "growth.trend.down": "Düşüyor",
    "growth.trend.flat": "Sabit",
    "growth.summary.hint":
      "İlerlemenizin üst düzey bir özeti: kaç mülakat tamamladığınız, ortalama ve en yüksek genel puanlarınız ve en son sonucunuzun hangi yönde gittiği.",
    "growth.skills.hint":
      "Yapay zekânın mülakatlarınız boyunca takip ettiği beceriler. Odak alanları en düşük puan aldığınız ve çalışmanız gereken yerlerdir; güçlü yönler ise sürekli iyi performans gösterdiğiniz alanlardır.",
    "growth.categories.hint":
      "Mülakat türüne göre (ör. Teknik, İK, Kodlama) ayrılmış ortalama puanınız; böylece hangi formatlarda en güçlü olduğunuzu görebilirsiniz.",
    "growth.timeline.hint":
      "Zaman içindeki her değerlendirilen oturum, en yeniden en eskiye, CV, mülakat, sunum ve genel puanlarıyla birlikte. Tam skor kartını açmak için bir satıra tıklayın.",
    "onboarding.launch": "Tanıtım turu",
    "onboarding.next": "İleri",
    "onboarding.back": "Geri",
    "onboarding.done": "Bitti",
    "onboarding.skip": "Atla",
    "onboarding.progress": "{{current}} / {{total}}",
    "onboarding.candidate.welcome.title": "karworks'e hoş geldiniz",
    "onboarding.candidate.welcome.desc":
      "Çalışma alanınızın 30 saniyelik turu — neler yapabileceğiniz ve nerede bulacağınız. Üst çubuktan istediğiniz zaman tekrar oynatabilirsiniz.",
    "onboarding.candidate.start.title": "Mülakata başlayın",
    "onboarding.candidate.start.desc":
      "Profilinize göre uyarlanmış bir yapay zekâ sesli mülakatı başlatın. Çoğu oturum buradan başlar.",
    "onboarding.candidate.growth.title": "Gelişiminizi izleyin",
    "onboarding.candidate.growth.desc":
      "Tüm mülakatlarınız boyunca puan eğiliminizi, beceri bazında ilerlemenizi ve odak alanlarınızı görün.",
    "onboarding.candidate.cv.title": "CV'nizi analiz edin",
    "onboarding.candidate.cv.desc":
      "Derinlemesine bir içgörü raporu için CV'nizi yükleyin — güçlü yönler, eksikler ve size özel bir mülakat stratejisi.",
    "onboarding.candidate.history.title": "Geçmiş mülakatları inceleyin",
    "onboarding.candidate.history.desc":
      "Tam skor kartını ve koçluk geri bildirimini okumak için tamamlanmış herhangi bir oturumu açın.",
    "onboarding.candidate.settings.title": "Dil ve tercihler",
    "onboarding.candidate.settings.desc":
      "Arayüz dilini, temayı ve konuştuğunuz mülakat dilini buradan değiştirin.",
    "onboarding.recruiter.welcome.title": "karworks'e hoş geldiniz",
    "onboarding.recruiter.welcome.desc":
      "İşe alım çalışma alanınızın hızlı turu — neler yapabileceğiniz ve nerede bulacağınız. Üst çubuktan istediğiniz zaman tekrar oynatın.",
    "onboarding.recruiter.org.title": "Organizasyonunuzu kurun",
    "onboarding.recruiter.org.desc":
      "Şirket çalışma alanınızı buradan oluşturun veya değiştirin. İlanlar, adaylar, ekip — her şey bunun içinde yer alır.",
    "onboarding.recruiter.jobs.title": "İlan yayınlayın",
    "onboarding.recruiter.jobs.desc":
      "Bir pozisyon oluşturun ve yapay zekânın başvuranları otomatik olarak değerlendirmesini sağlayın.",
    "onboarding.recruiter.candidates.title": "Adayları inceleyin",
    "onboarding.recruiter.candidates.desc":
      "Sıralanmış, kanıta dayalı skor kartlarını karşılaştırın ve adayları süreç boyunca ilerletin.",
    "onboarding.recruiter.templates.title": "Yeniden kullanılabilir şablonlar",
    "onboarding.recruiter.templates.desc":
      "İlan taslaklarını, soru bankalarını ve e-posta şablonlarını pozisyonlar arasında yeniden kullanmak için kaydedin.",
    "onboarding.recruiter.team.title": "Ekibinizi yönetin",
    "onboarding.recruiter.team.desc":
      "Meslektaşlarınızı davet edin ve organizasyonunuz için koltuk kullanımını takip edin.",
    "credits.title": "Krediler",
    "credits.subtitle":
      "Kredilerinizi mülakatlarda, CV analizinde ve kod çalıştırmalarında kullanın. Yükleme yapmak için bir kupon kullanın.",
    "credits.balance": "Mevcut bakiye",
    "credits.unit": "kredi",
    "credits.redeem.title": "Kupon kullan",
    "credits.redeem.placeholder": "Kupon kodunu girin",
    "credits.redeem.button": "Kullan",
    "credits.redeem.success": "Bakiyenize {n} kredi eklendi.",
    "credits.history.title": "İşlem geçmişi",
    "credits.history.empty": "Henüz işlem yok.",
    "credits.buy.title": "Kredi satın al",
    "credits.buy.soon": "Kartla yükleme yakında geliyor.",
    "credits.insufficient":
      "Krediniz tükendi. Devam etmek için bir kupon kullanın.",
    "credits.reason.SIGNUP_GRANT": "Kayıt bonusu",
    "credits.reason.ACTION_SPEND": "İşlem",
    "credits.reason.COUPON_REDEMPTION": "Kupon",
    "credits.reason.ADMIN_ADJUSTMENT": "Düzeltme",
    "credits.reason.STRIPE_PURCHASE": "Satın alma",
    "credits.reason.REFUND": "İade",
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
