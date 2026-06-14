/**
 * Legacy phrase translations cover older UI surfaces that still contain
 * inline English copy. New code should prefer typed keys in `i18n.ts`.
 */
export const LEGACY_TR_PHRASES: Record<string, string> = {
  "AI Interview Platform": "AI Mülakat Platformu",
  "AI-powered technical interviews for candidates and recruiters":
    "Adaylar ve işe alım ekipleri için AI destekli teknik mülakatlar",
  "Live AI interviews": "Canlı AI mülakatları",
  "CV claim verification": "CV iddialarını doğrulama",
  "Decision-ready reports": "Karara hazır raporlar",
  "Interview modes": "Mülakat modları",
  "Score dimensions": "Skor boyutları",
  "Setup time": "Kurulum süresi",
  "Profile and CV context": "Profil ve CV bağlamı",
  "Adaptive interview session": "Uyarlanabilir mülakat oturumu",
  "Evidence scorecard": "Kanıta dayalı skor kartı",
  "Technical and live coding": "Teknik ve canlı kodlama",
  "Career readiness dashboard": "Kariyer hazırlık paneli",
  "Recruiter-grade evaluation": "Recruiter seviyesinde değerlendirme",
  "Candidate and company flows": "Aday ve şirket akışları",
  "A quieter workspace for higher-confidence decisions":
    "Daha güvenli kararlar için daha sakin bir çalışma alanı",
  "One continuous path from context to coaching":
    "Bağlamdan koçluğa uzanan kesintisiz bir yol",
  "Scorecards that explain the signal": "Sinyali açıklayan skor kartları",
  Platform: "Platform",
  Workflow: "İş Akışı",
  Reporting: "Raporlama",
  "Candidates answer role-specific technical prompts in a voice-first interview flow.":
    "Adaylar, ses öncelikli bir mülakat akışında role özel teknik soruları yanıtlar.",
  "The platform compares resume claims against real answers and interview evidence.":
    "Platform, CV iddialarını gerçek yanıtlar ve mülakat kanıtlarıyla karşılaştırır.",
  "Scorecards, skill radar, growth gaps, and summaries are structured for action.":
    "Skor kartları, beceri radarı, gelişim boşlukları ve özetler aksiyona hazır şekilde yapılandırılır.",
  "Candidates define target roles, tech stack, project history, and upload a resume for analysis.":
    "Adaylar hedef rollerini, teknoloji yığınlarını, proje geçmişlerini tanımlar ve analiz için CV yükler.",
  "Karworks generates questions around the candidate's background, seniority, and selected interview mode.":
    "Karworks, adayın geçmişine, kıdemine ve seçilen mülakat moduna göre sorular üretir.",
  "Results turn into clear CV, interview, delivery, skill, and overall signals.":
    "Sonuçlar net CV, mülakat, anlatım, beceri ve genel sinyallere dönüşür.",
  "Run focused technical rounds or coding sessions with structured post-interview feedback.":
    "Yapılandırılmış geri bildirimle odaklı teknik turlar veya kodlama oturumları yürütün.",
  "Track profile completeness, resume quality, interview history, and score progression.":
    "Profil doluluğunu, CV kalitesini, mülakat geçmişini ve skor gelişimini izleyin.",
  "Translate candidate sessions into defensible scorecards teams can review quickly.":
    "Aday oturumlarını ekiplerin hızlıca inceleyebileceği savunulabilir skor kartlarına dönüştürün.",
  "Separate onboarding paths keep practice workflows and hiring workflows clean.":
    "Ayrı onboarding yolları pratik ve işe alım akışlarını temiz tutar.",
  "The product is organized around the work that happens before, during, and after the interview. Fewer surfaces, clearer signals, and no generic chat clutter.":
    "Ürün, mülakat öncesi, sırası ve sonrasında yapılan işin etrafında düzenlenmiştir. Daha az yüzey, daha net sinyal ve gereksiz sohbet kalabalığı yok.",
  "The experience avoids switching between separate tools. Each step adds context that makes the next one more useful.":
    "Deneyim ayrı araçlar arasında geçişi önler. Her adım bir sonrakini daha faydalı yapan bağlam ekler.",
  "Each report separates resume quality, demonstrated interview strength, communication, and overall readiness so the next action is obvious.":
    "Her rapor CV kalitesini, gösterilen mülakat gücünü, iletişimi ve genel hazırlığı ayırır; böylece sonraki aksiyon netleşir.",

  "Tell us who you are": "Bize kim olduğunuzu söyleyin",
  Profile: "Profil",
  Evaluation: "Değerlendirme",
  Workspace: "Çalışma Alanı",
  "Role-specific setup and routing": "Role özel kurulum ve yönlendirme",
  "Relevant interviews and reports": "İlgili mülakatlar ve raporlar",
  "Focused navigation after sign-in": "Giriş sonrası odaklı gezinme",
  "Secure onboarding": "Güvenli onboarding",
  "Clerk handles identity while Karworks keeps interview data scoped.":
    "Clerk kimliği yönetirken Karworks mülakat verilerini kapsamlı ve izole tutar.",
  CANDIDATE: "ADAY",
  RECRUITER: "RECRUITER",
  Candidate: "Aday",
  Recruiter: "Recruiter",
  "Enterprise controls": "Kurumsal kontroller",
  "Recruiter settings": "Recruiter ayarları",
  "Configure governance defaults for evidence retention, transcript visibility, exports, and scorecard enforcement.":
    "Kanıt saklama, transkript görünürlüğü, dışa aktarma ve skor kartı zorunluluğu için yönetişim varsayılanlarını ayarlayın.",
  "Governance policy": "Yönetişim politikası",
  "Evidence retention": "Kanıt saklama",
  "Transcript visibility": "Transkript görünürlüğü",
  "CSV export": "CSV dışa aktarma",
  "Scorecard required": "Skor kartı zorunlu",
  "Seat limit": "Koltuk limiti",
  "ATS integrations": "ATS entegrasyonları",
  Administration: "Yönetim",
  "Manage team": "Ekibi yönet",
  "View audit log": "Denetim kaydını gör",
  "Organization seats and roles": "Organizasyon koltukları ve roller",
  "Clerk manages invitations, members, and organization roles. Admin-only backend operations use the active organization role from the session token.":
    "Davetleri, üyeleri ve organizasyon rollerini Clerk yönetir. Sadece admin işlemleri oturum tokenındaki aktif organizasyon rolünü kullanır.",
  "Seat usage": "Koltuk kullanımı",
  "Seat usage is synced from Clerk organization membership webhooks. Limits are advisory for this milestone; Clerk still owns invites.":
    "Koltuk kullanımı Clerk organizasyon üyelik webhooklarından senkronize edilir. Bu aşamada limitler uyarı amaçlıdır; davetleri hâlâ Clerk yönetir.",
  "Seat limit reached": "Koltuk limitine ulaşıldı",
  "This organization has reached its configured soft seat limit. Review active members before inviting more teammates.":
    "Bu organizasyon yapılandırılmış yumuşak koltuk limitine ulaştı. Daha fazla ekip arkadaşı davet etmeden önce aktif üyeleri gözden geçirin.",
  "Export PDF": "PDF dışa aktar",
  "Preparing...": "Hazırlanıyor...",
  "Export all PDF": "Tümünü PDF dışa aktar",
  Team: "Ekip",
  "Candidate collaboration": "Aday iş birliği",
  "Comments and tasks": "Yorumlar ve görevler",
  "Audit log": "Denetim kaydı",
  "Pipeline status": "Pipeline durumu",

  "Profile readiness": "Profil hazırlığı",
  "Latest session": "Son oturum",
  "Latest score": "Son skor",
  "Not started": "Başlamadı",
  Pending: "Beklemede",
  "Target role selected": "Hedef rol seçildi",
  "Tech stack calibrated": "Teknoloji yığını kalibre edildi",
  "CV uploaded for analysis": "CV analiz için yüklendi",
  Completed: "Tamamlandı",
  "Average Score": "Ortalama Skor",
  "Average score": "Ortalama skor",
  Benchmark: "Benchmark",
  "CV Strength": "CV Gücü",
  "Action cockpit": "Aksiyon merkezi",
  "Primary work starts here.": "Ana iş burada başlar.",
  "Run a full pipeline": "Tam pipeline çalıştır",
  "HR, technical, and live coding in one sitting.":
    "HR, teknik ve canlı kodlamayı tek oturumda tamamlayın.",
  "Update profile": "Profili güncelle",
  "Tune skills, experience, target role, and CV.":
    "Becerileri, deneyimi, hedef rolü ve CV'yi ayarlayın.",
  "View CV analysis": "CV analizini gör",
  "Deep insight report, strengths, gaps, and strategy.":
    "Derin analiz raporu, güçlü yönler, boşluklar ve strateji.",
  "Career analysis": "Kariyer analizi",
  Performance: "Performans",
  "Trend line and detailed history.": "Trend çizgisi ve detaylı geçmiş.",
  "Resume your interview": "Mülakata devam et",
  "Pick up where you left off.": "Kaldığınız yerden devam edin.",
  "Complete an interview to compare":
    "Karşılaştırmak için bir mülakat tamamlayın",
  "No evaluations yet": "Henüz değerlendirme yok",
  "Start your first": "İlk oturumunuza başlayın",
  "Upload CV first": "Önce CV yükleyin",
  "Generate report to see": "Görmek için rapor oluşturun",
  "out of 100": "100 üzerinden",
  "total sessions": "toplam oturum",

  "Interview History": "Mülakat Geçmişi",
  "No interviews yet": "Henüz mülakat yok",
  "Start your first one from the dashboard to populate this history table.":
    "Bu geçmiş tablosunu doldurmak için panelden ilk mülakatınıza başlayın.",
  "All interviews": "Tüm mülakatlar",
  "A complete timeline of your sessions and evaluation scores.":
    "Oturumlarınızın ve değerlendirme skorlarınızın tam zaman çizelgesi.",
  "No interview history yet": "Henüz mülakat geçmişi yok",
  "Start an interview to build a timeline of evaluated sessions and scorecards.":
    "Değerlendirilen oturumlar ve skor kartları için bir mülakat başlatın.",
  "Interview scorecards": "Mülakat skor kartları",
  "Every session, status, and score in one consistent table pattern.":
    "Her oturum, durum ve skor tek tutarlı tablo deseninde.",
  Rows: "Satır",
  Average: "Ortalama",
  Date: "Tarih",
  Topic: "Konu",
  Level: "Seviye",
  Status: "Durum",
  Interview: "Mülakat",
  Overall: "Genel",
  Open: "Aç",
  "View scorecard": "Skor kartını gör",
  "Resume interview": "Mülakata devam et",
  "Interview not finished — no scorecard yet.":
    "Mülakat bitmedi; henüz skor kartı yok.",
  "No scorecard available for this session.": "Bu oturum için skor kartı yok.",

  Billing: "Faturalandırma",
  "Billing coming soon": "Faturalandırma yakında",

  "Core Identity": "Temel Kimlik",
  "Experience & Projects": "Deneyim ve Projeler",
  "Education & Social": "Eğitim ve Sosyal",
  "Initial setup": "İlk kurulum",
  "Edit your profile": "Profilinizi düzenleyin",
  "Build your candidate profile": "Aday profilinizi oluşturun",
  "Your saved information is loaded below. Update any section and save changes when you are done.":
    "Kayıtlı bilgileriniz aşağıya yüklendi. İstediğiniz bölümü güncelleyip işiniz bitince değişiklikleri kaydedin.",
  "The AI uses this profile to tailor questions and compare interview performance against your background.":
    "AI, soruları uyarlamak ve mülakat performansınızı geçmişinizle karşılaştırmak için bu profili kullanır.",
  "Target role": "Hedef rol",
  "Target Role": "Hedef Rol",
  "Tech stack": "Teknoloji yığını",
  "Tech Stack": "Teknoloji Yığını",
  Experience: "Deneyim",
  Portfolio: "Portföy",
  Education: "Eğitim",
  "No saved profile data found yet.": "Henüz kayıtlı profil verisi yok.",
  "Editable candidate profile": "Düzenlenebilir aday profili",
  "Interview preparation setup": "Mülakat hazırlık kurulumu",
  "Save changes": "Değişiklikleri kaydet",
  "Save & Finish": "Kaydet ve Bitir",
  "Saving…": "Kaydediliyor…",
  "Loading your profile…": "Profiliniz yükleniyor…",
  "Tell the AI interviewer who you are and what you're going for.":
    "AI mülakatçısına kim olduğunuzu ve ne hedeflediğinizi anlatın.",
  "Seniority Level": "Kıdem Seviyesi",
  "Select level…": "Seviye seçin…",
  "Interview Type": "Mülakat Türü",
  "Preferred Language": "Tercih Edilen Dil",
  "Preferred language": "Tercih edilen dil",
  "Work Experience": "İş Deneyimi",
  "No experience added yet — tap Add Position to start.":
    "Henüz deneyim eklenmedi; başlamak için Pozisyon Ekle'ye dokunun.",
  "Company *": "Şirket *",
  "Role *": "Rol *",
  Start: "Başla",
  End: "Bitir",
  "End (blank if current)": "Bitiş (devam ediyorsa boş bırakın)",
  "End (leave blank if current)": "Bitiş (devam ediyorsa boş bırakın)",
  Description: "Açıklama",
  "Portfolio Projects": "Portföy Projeleri",
  "No projects added yet — tap Add Project to start.":
    "Henüz proje eklenmedi; başlamak için Proje Ekle'ye dokunun.",
  "Project Name *": "Proje Adı *",
  "Your Role": "Rolünüz",
  URL: "URL",
  "What did you build and with what tech?":
    "Ne inşa ettiniz ve hangi teknolojiyle?",
  "Add your work history and portfolio. The AI uses this to ask relevant questions.":
    "İş geçmişinizi ve portföyünüzü ekleyin. AI bunları ilgili sorular sormak için kullanır.",
  "Add your academic background and online presence.":
    "Akademik geçmişinizi ve çevrimiçi varlığınızı ekleyin.",
  "No education added yet — tap Add Education to start.":
    "Henüz eğitim eklenmedi; başlamak için Eğitim Ekle'ye dokunun.",
  "School *": "Okul *",
  "Field of Study": "Bölüm",
  "Brief professional summary — the AI uses this to personalise questions.":
    "Kısa profesyonel özet; AI soruları kişiselleştirmek için kullanır.",
  "Activities / Clubs / Honours": "Aktiviteler / Kulüpler / Başarılar",
  "PDF resume": "PDF CV",
  "Upload CV": "CV Yükle",
  "Upload new CV": "Yeni CV yükle",
  "Uploading...": "Yükleniyor...",
  "Only PDF files are supported.": "Yalnızca PDF dosyaları desteklenir.",
  "File is larger than 10 MB.": "Dosya 10 MB'den büyük.",
  "Upload failed": "Yükleme başarısız",

  Setup: "Kurulum",
  "Pick a seniority bar and the relevant options. The AI tailors the rest from your CV.":
    "Kıdem seviyesini ve ilgili seçenekleri seçin. AI kalanını CV'nize göre uyarlar.",
  Seniority: "Kıdem",
  "Session length": "Oturum süresi",
  "Spoken language": "Konuşma dili",
  "Job description": "İş tanımı",
  "Responsibilities, required skills, tech stack. Every stage uses this to tailor its questions.":
    "Sorumluluklar, gerekli beceriler ve teknoloji yığını. Her aşama sorularını buna göre uyarlar.",
  "Title, requirements, tech stack, day-to-day responsibilities — the more, the sharper the questions.":
    "Ünvan, gereksinimler, teknoloji yığını, günlük sorumluluklar; ne kadar detay, o kadar keskin soru.",
  "Title, requirements, tech stack, day-to-day responsibilities. The more detail, the sharper the questions.":
    "Ünvan, gereksinimler, teknoloji yığını, günlük sorumluluklar. Detay arttıkça sorular keskinleşir.",
  "Show advanced settings": "Gelişmiş ayarları göster",
  "Hide advanced settings": "Gelişmiş ayarları gizle",
  Discipline: "Disiplin",
  Specialization: "Uzmanlık",
  "Next: AI generates your tailored outline":
    "Sonraki: AI size özel taslak oluşturur",
  "Next: pick a problem + drop into the editor":
    "Sonraki: problem seç ve editöre geç",
  "Generate plan": "Plan oluştur",
  "Generating plan…": "Plan oluşturuluyor…",
  "Start coding": "Kodlamaya başla",
  "Setting up…": "Kuruluyor…",
  "Generated outline": "Oluşturulan taslak",
  "Here's what we'll cover": "Ele alacağımız başlıklar",
  "Plan generation failed": "Plan oluşturma başarısız",
  Regenerate: "Yeniden oluştur",
  "Regenerating…": "Yeniden oluşturuluyor…",
  "Choose language": "Dil seçin",
  English: "İngilizce",
  Turkish: "Türkçe",
  German: "Almanca",
  French: "Fransızca",
  Spanish: "İspanyolca",

  "HR / Behavioural": "HR / Davranışsal",
  "Technical Interview": "Teknik Mülakat",
  "Live Coding": "Canlı Kodlama",
  "Live coding": "Canlı kodlama",
  Architecture: "Mimari",
  Technical: "Teknik",
  Behavioral: "Davranışsal",
  Mixed: "Karma",
  "AI voice": "AI ses",
  "Hands-on": "Uygulamalı",
  "Voice interview about how you work — collaboration, ownership, handling conflict and ambiguity. STAR-style behavioural questions.":
    "Nasıl çalıştığınıza dair sesli mülakat; iş birliği, sahiplenme, çatışma ve belirsizlik yönetimi. STAR tarzı davranışsal sorular.",
  "Tailored technical voice screen. The agent picks topics from your CV and (optionally) a job description.":
    "Size özel teknik sesli ön eleme. Ajan konuları CV'nizden ve opsiyonel iş tanımından seçer.",
  "Write and run code in the browser. The system picks a problem from the curated bank matching the same seniority bar.":
    "Tarayıcıda kod yazıp çalıştırın. Sistem aynı kıdem seviyesine uygun problem bankasından bir soru seçer.",
  "Architecture interview. Scaling, trade-offs, failure modes.":
    "Mimari mülakat. Ölçekleme, ödünleşimler ve hata senaryoları.",
  "Final-year student or first internship.":
    "Son sınıf öğrencisi veya ilk staj.",
  "Final-year student or first internship — fundamentals only.":
    "Son sınıf öğrencisi veya ilk staj; yalnızca temel konular.",
  "Final-year student — fundamentals only.":
    "Son sınıf öğrencisi; yalnızca temel konular.",
  "Cross-team scope — architecture + influence.":
    "Takımlar arası kapsam; mimari ve etki.",
  "Cross-team scope — architecture, influence.":
    "Takımlar arası kapsam; mimari ve etki.",
  "Cross-team scope — architecture, influence, deep specialisation.":
    "Takımlar arası kapsam; mimari, etki ve derin uzmanlık.",
  Junior: "Junior",
  Mid: "Mid",
  Senior: "Senior",
  Staff: "Staff",
  Principal: "Principal",
  Frontend: "Frontend",
  "General Frontend": "Genel Frontend",
  "UI engineering — frameworks, performance, accessibility, the browser.":
    "UI mühendisliği; frameworkler, performans, erişilebilirlik ve tarayıcı.",
  "Server-side depth — APIs, databases, reliability, language-specific runtimes.":
    "Sunucu tarafı derinliği; API'ler, veritabanları, güvenilirlik ve dile özel runtime'lar.",
  "End-to-end product engineering — data flow, auth, performance across the stack.":
    "Uçtan uca ürün mühendisliği; veri akışı, kimlik doğrulama ve tüm stack boyunca performans.",
  "Native and cross-platform mobile — lifecycle, performance, release cycles.":
    "Native ve cross-platform mobil; yaşam döngüsü, performans ve yayın süreçleri.",
  "Infrastructure, orchestration, CI/CD, observability and reliability.":
    "Altyapı, orkestrasyon, CI/CD, gözlemlenebilirlik ve güvenilirlik.",
  "Databases, pipelines, warehouses and applied ML — moving and modelling data.":
    "Veritabanları, pipeline'lar, veri ambarları ve uygulamalı ML; veriyi taşıma ve modelleme.",

  "Your interview pipeline.": "Mülakat pipeline'ınız.",
  "Complete each stage in order. The next stage is highlighted; you can take a break between them.":
    "Her aşamayı sırayla tamamlayın. Sonraki aşama vurgulanır; aşamalar arasında ara verebilirsiniz.",
  "Up next": "Sırada",
  Locked: "Kilitli",
  "Available after the HR stage.": "HR aşamasından sonra kullanılabilir.",
  "Available after the Technical interview is scored.":
    "Teknik mülakat skorlandıktan sonra kullanılabilir.",
  "Waiting for an earlier stage to complete.":
    "Önceki aşamanın tamamlanması bekleniyor.",
  Continue: "Devam et",
  "Continue to next stage": "Sonraki aşamaya devam et",
  "View results": "Sonuçları gör",
  "Pipeline complete.": "Pipeline tamamlandı.",
  "You've finished every stage. Combined score below — click any stage to view its full scorecard.":
    "Tüm aşamaları tamamladınız. Birleşik skor aşağıda; tam skor kartı için herhangi bir aşamaya tıklayın.",
  "Combined score so far": "Şu ana kadarki birleşik skor",
  "Sequential interview unavailable.": "Sıralı mülakat kullanılamıyor.",

  "End Interview": "Mülakatı Bitir",
  "Connecting…": "Bağlanıyor…",
  "Ready when you are": "Hazır olduğunuzda",
  "Get ready…": "Hazırlanın…",
  "Mute microphone": "Mikrofonu kapat",
  "Unmute microphone": "Mikrofonu aç",
  Mute: "Sessize al",
  Unmute: "Sesi aç",
  "Your turn": "Sıra sizde",
  "AI turn": "AI sırası",
  Interviewer: "Mülakatçı",
  "What you said": "Söyledikleriniz",
  "Microphone access is required for the live interview. Allow microphone access in your browser, then click Start Interview again.":
    "Canlı mülakat için mikrofon erişimi gerekir. Tarayıcıda mikrofon erişimine izin verip Mülakata Başla'ya tekrar tıklayın.",
  "This browser does not expose microphone access. Use a recent Chromium-based browser, Firefox, or Safari.":
    "Bu tarayıcı mikrofon erişimini sunmuyor. Güncel Chromium tabanlı bir tarayıcı, Firefox veya Safari kullanın.",
  "Could not start this interview.": "Bu mülakat başlatılamadı.",
  "Could not capture the conversation ID. Your session may not have connected.":
    "Konuşma ID'si alınamadı. Oturumunuz bağlanmamış olabilir.",
  "ElevenLabs agent ID is not configured.":
    "ElevenLabs ajan ID'si yapılandırılmamış.",
  "Failed to start session": "Oturum başlatılamadı",
  "Connection error": "Bağlantı hatası",
  "Analysing your interview…": "Mülakatınız analiz ediliyor…",
  "Cross-referencing your CV with the conversation. This usually takes 10-20 seconds, but can take longer under load.":
    "CV'niz konuşmayla karşılaştırılıyor. Bu genelde 10-20 saniye sürer, yoğunlukta daha uzun sürebilir.",

  "Skill breakdown": "Beceri dağılımı",
  Score: "Skor",
  Strengths: "Güçlü yönler",
  "Could improve": "Geliştirilebilir",
  "Alternative approaches": "Alternatif yaklaşımlar",
  "Coding results unavailable.": "Kodlama sonuçları kullanılamıyor.",
  "No final submission found for this problem. Submit your solution first, then come back.":
    "Bu problem için son gönderim bulunamadı. Önce çözümünüzü gönderip sonra geri gelin.",
  "Back to pipeline": "Pipeline'a dön",
  "Back to dashboard": "Panele dön",
  "View detailed review": "Detaylı incelemeyi gör",
  "Final submission": "Son gönderim",
  Visible: "Görünür",
  Hidden: "Gizli",
  "Run (visible only)": "Çalıştır (yalnızca görünür)",
  "Compile error": "Derleme hatası",
  "Runtime error": "Çalışma zamanı hatası",
  "Time limit exceeded": "Zaman sınırı aşıldı",
  "Test harness error": "Test altyapısı hatası",
  "You haven't run your code since the last edit. Submitting locks it in — continue anyway?":
    "Son düzenlemeden beri kodunuzu çalıştırmadınız. Göndermek çözümü kilitler; yine de devam edilsin mi?",

  "Deep CV Insight": "Derin CV Analizi",
  "Gemini is analysing your potential...":
    "Gemini potansiyelinizi analiz ediyor...",
  "Gemini analysing...": "Gemini analiz ediyor...",
  "Loading your deep CV insight...": "Derin CV analiziniz yükleniyor...",
  "Re-run analysis": "Analizi yeniden çalıştır",
  "Re-run with Gemini": "Gemini ile yeniden çalıştır",
  "Re-running...": "Yeniden çalıştırılıyor...",
  "Regeneration failed": "Yeniden oluşturma başarısız",
  "CV Review": "CV İncelemesi",
  "CV Score": "CV Skoru",
  "CV vs. Interview Gaps": "CV ve Mülakat Boşlukları",
  "Hidden Strengths": "Gizli Güçlü Yönler",
  "No discrepancies detected — your CV matched your performance.":
    "Tutarsızlık bulunmadı; CV'niz performansınızla uyumlu.",
  "No bonus signals found beyond the CV.":
    "CV dışında ek güçlü sinyal bulunmadı.",
  "No major weaknesses flagged.": "Önemli zayıflık işaretlenmedi.",
  "No standout strengths identified.": "Öne çıkan güçlü yön belirlenmedi.",

  "Active Job Postings": "Aktif İş İlanları",
  Postings: "İlanlar",
  Candidates: "Adaylar",
  "Candidate leaderboard": "Aday lider tablosu",
  "Candidates for this posting": "Bu ilan için adaylar",
  "Filtered to this job. Click a candidate name to open the detailed scorecard and stage feedback.":
    "Bu işe göre filtrelendi. Detaylı skor kartı ve aşama geri bildirimi için aday adına tıklayın.",
  "No candidates have started this posting yet. Share the job link to collect interview results here.":
    "Bu ilana henüz aday başlamadı. Sonuçları burada toplamak için iş bağlantısını paylaşın.",
  "No tagged candidate pipelines yet. Share a job link to populate this leaderboard.":
    "Henüz etiketli aday pipeline'ı yok. Lider tablosunu doldurmak için iş bağlantısı paylaşın.",
  "Copy this interview link:": "Bu mülakat bağlantısını kopyala:",
  "Copied!": "Kopyalandı!",
  Copy: "Kopyala",
  "Create posting": "İlan oluştur",
  "Configured interview links": "Yapılandırılmış mülakat bağlantıları",
  "Each row owns a candidate-facing pipeline link.":
    "Her satır adaya dönük bir pipeline bağlantısı içerir.",
  "Newest posting": "En yeni ilan",
  "Total postings": "Toplam ilan",
  "Avg. Candidate Score": "Ort. Aday Skoru",
  "View candidates": "Adayları gör",
  "Job actions": "İş aksiyonları",
  "Posting closed": "İlan kapalı",
  "This job is no longer accepting interview submissions.":
    "Bu iş artık mülakat başvurusu kabul etmiyor.",
  "Sign in as a candidate, then we will create the configured pipeline and attach it to this job.":
    "Aday olarak giriş yapın; ardından yapılandırılmış pipeline oluşturulup bu işe bağlanacak.",
  "Take Interview": "Mülakata Gir",
  "Starting pipeline...": "Pipeline başlatılıyor...",

  Compare: "Karşılaştır",
  "Choose a pipeline": "Pipeline seçin",
  "Choose another pipeline": "Başka pipeline seçin",
  "You need at least two sequential pipelines to compare. Run another to unlock this view.":
    "Karşılaştırma için en az iki sıralı pipeline gerekir. Bu görünümü açmak için bir tane daha çalıştırın.",
  "Pick two pipelines above to see the comparison.":
    "Karşılaştırmayı görmek için yukarıdan iki pipeline seçin.",
  "Pipeline A": "Pipeline A",
  "Pipeline B": "Pipeline B",
  Combined: "Birleşik",
  "Technical interview": "Teknik mülakat",
  Improvement: "İyileşme",
  Drop: "Düşüş",
  "No data": "Veri yok",
  "No change": "Değişim yok",
  "Comparison failed.": "Karşılaştırma başarısız.",
  "Could not load the comparison.": "Karşılaştırma yüklenemedi.",

  "Practise again": "Tekrar pratik yap",
  "Retry evaluation": "Değerlendirmeyi tekrar dene",
  "Evaluation didn't complete": "Değerlendirme tamamlanmadı",
  "Evaluation unavailable": "Değerlendirme kullanılamıyor",
  "The evaluation engine couldn't score this interview.":
    "Değerlendirme motoru bu mülakatı skorlayamadı.",
  "Your interview is in the evaluation queue and will be scored shortly.":
    "Mülakatınız değerlendirme kuyruğunda ve kısa süre içinde skorlanacak.",
  "Your evaluation is taking longer than usual. It's still processing — check back in a few minutes.":
    "Değerlendirmeniz normalden uzun sürüyor. Hala işleniyor; birkaç dakika sonra tekrar kontrol edin.",
  "Queued for analysis…": "Analiz için kuyruğa alındı…",
  "Restarting…": "Yeniden başlatılıyor…",
  "Could not restart the evaluation.": "Değerlendirme yeniden başlatılamadı.",
  "We couldn't find the scorecard for this interview.":
    "Bu mülakat için skor kartı bulunamadı.",
  "Open the print dialog — choose 'Save as PDF' to download":
    "İndirmek için yazdırma penceresini açın ve 'PDF olarak kaydet'i seçin",
  "Copy full package": "Tam paketi kopyala",
  "Copy bullets": "Maddeleri kopyala",
  "Copy story": "Hikayeyi kopyala",
  "Copy all": "Tümünü kopyala",

  "Loading…": "Yükleniyor…",
  "Creating…": "Oluşturuluyor…",
  "Starting…": "Başlatılıyor…",
  "Resuming…": "Devam ediliyor…",
  Ready: "Hazır",
  Available: "Kullanılabilir",
  Done: "Bitti",
  Saved: "Kaydedildi",
  Delete: "Sil",
  Remove: "Kaldır",
  "Confirm?": "Onaylıyor musunuz?",
  "Click again to confirm — auto-cancels in 3s":
    "Onaylamak için tekrar tıklayın; 3 sn içinde otomatik iptal olur",
  "Delete failed": "Silme başarısız",
  "Could not delete": "Silinemedi",
  "Update failed": "Güncelleme başarısız",
  "Something went wrong": "Bir şeyler ters gitti",
  "Unknown error": "Bilinmeyen hata",
  "Internal error": "İç hata",
  "Not authenticated": "Kimlik doğrulanmadı",
  "Not authenticated — please sign in again.":
    "Kimlik doğrulanmadı; lütfen tekrar giriş yapın.",
  "Please sign in again.": "Lütfen tekrar giriş yapın.",
  "No auth token": "Auth token yok",
  "No verified email address found on this account.":
    "Bu hesapta doğrulanmış e-posta adresi bulunamadı.",
  "Toggle menu": "Menüyü aç/kapat",
  "Coming soon": "Yakında",
  "Start your first interview": "İlk mülakatınıza başlayın",
  "Start Interview": "Mülakata Başla",
  "Start assessment": "Değerlendirmeyi başlat",
  "AI Usage": "AI Kullanımı",
  "English Proficiency": "İngilizce Yetkinliği",
  "Full Pipeline": "Tam Pipeline",
  "English proficiency level": "İngilizce yetkinlik seviyesi",
  "Assessment evidence": "Değerlendirme kanıtı",
  "English MCQ result": "İngilizce çoktan seçmeli sonuç",
  Correct: "Doğru",
  "Needs review": "İncelenmeli",
  "Start pipeline": "Pipeline başlat",
  "Start interview pipeline": "Mülakat pipeline'ını başlat",
  "Start the 5-minute challenge": "5 dakikalık meydan okumayı başlat",
  "Adjust settings": "Ayarları düzenle",
  Next: "Sonraki",
  "Skip for now": "Şimdilik atla",
  "Generate Report": "Rapor oluştur",

  PENDING: "BEKLEMEDE",
  IN_PROGRESS: "DEVAM EDİYOR",
  COMPLETED: "TAMAMLANDI",
  FAILED: "BAŞARISIZ",
  QUEUED: "KUYRUKTA",
  ACTIVE: "AKTİF",
  CLOSED: "KAPALI",
  DRAFT: "TASLAK",
  VERIFIED: "DOĞRULANDI",
  PARTIALLY_VERIFIED: "KISMEN DOĞRULANDI",
  EXCEEDS_CLAIM: "İDDİAYI AŞIYOR",
  "Not Verified": "Doğrulanmadı",
  Verified: "Doğrulandı",
  Partial: "Kısmi",
  Exceeds: "Aşıyor",
  Strong: "Güçlü",
  Adequate: "Yeterli",
  "Needs work": "Geliştirilmeli",
  "Strong fit": "Güçlü uyum",
  "Likely to pass": "Geçme olasılığı yüksek",
  Competitive: "Rekabetçi",
  Hireable: "İşe alınabilir",
  Developing: "Gelişiyor",
  "Weak fit": "Zayıf uyum",
  Borderline: "Sınırda",
  Low: "Düşük",
  Medium: "Orta",
  High: "Yüksek",
  Easy: "Kolay",
  Hard: "Zor",
};
