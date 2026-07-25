"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Bot,
  Code2,
  GraduationCap,
  Languages,
  Layers,
  Loader2,
  MessagesSquare,
  Mic,
  SlidersHorizontal,
  ListChecks,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { getUserRole } from "@/lib/user";
import {
  autoAssignCodingProblems,
  CODING_LANGUAGE_LABELS,
  createInterview,
  DISCIPLINE_LABELS,
  fetchSuggestedDifficulty,
  fetchUserProfile,
  generateInterviewPlan,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type CodingLanguage,
  type DifficultySuggestion,
  type Discipline,
  type GeneratedInterviewPlan,
  type InterviewCategory,
  type InterviewDifficulty,
  type Specialization,
  type UserProfile,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

const LANGUAGE_OPTIONS = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];
const SESSION_LENGTHS = [15, 30, 45] as const;

interface CategoryCard {
  category: InterviewCategory;
  blurb: string;
  Icon: typeof Wrench;
}

const CATEGORY_CARDS: CategoryCard[] = [
  {
    category: "TECHNICAL",
    blurb:
      "Voice screen tailored to your CV. AI picks topics from your role + JD.",
    Icon: Wrench,
  },
  {
    category: "LIVE_CODING",
    blurb:
      "Pair on a real coding problem with the AI. Write + run code in the browser.",
    Icon: Code2,
  },
  {
    category: "AI_USAGE",
    blurb:
      "Typed prompt-authoring assessment. Show how you brief, steer, and verify AI work.",
    Icon: Bot,
  },
  {
    category: "ENGLISH_PROFICIENCY",
    blurb:
      "Professional English check with technical communication and MCQ-backed accuracy.",
    Icon: Languages,
  },
  {
    category: "HR",
    blurb:
      "Behavioural / culture-fit interview. STAR-shaped questions probe motivation and ownership.",
    Icon: MessagesSquare,
  },
];

interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
}

const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "INTERN",
    blurb: "Final-year student — fundamentals only.",
    Icon: GraduationCap,
  },
  {
    level: "JUNIOR",
    blurb: "0-2 yrs — definitions + basic tradeoffs.",
    Icon: Briefcase,
  },
  {
    level: "MID",
    blurb: "2-5 yrs — production stories, real tradeoffs.",
    Icon: Building2,
  },
  {
    level: "SENIOR",
    blurb: "5+ yrs — architecture, code-review judgement.",
    Icon: Target,
  },
  {
    level: "STAFF",
    blurb: "Cross-team scope — architecture + influence.",
    Icon: ListChecks,
  },
];

const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
];

interface PreviewState {
  interviewId: string;
  plan: GeneratedInterviewPlan | null;
  planError: string | null;
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  timeBudget: number;
}

export default function StartInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const [category, setCategory] = useState<InterviewCategory | null>(null);
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [timeBudget, setTimeBudget] = useState<15 | 30 | 45>(30);
  const [language, setLanguage] = useState("");
  const [codingLanguage, setCodingLanguage] =
    useState<CodingLanguage>("javascript");
  const [jobDescription, setJobDescription] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [specialization, setSpecialization] = useState<Specialization | null>(
    null,
  );
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [suggestion, setSuggestion] = useState<DifficultySuggestion | null>(
    null,
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const fetched = await fetchUserProfile(user.id, token);
      if (cancelled || !fetched) return;
      setProfile(fetched);
      if (fetched.interviewLanguage) setLanguage(fetched.interviewLanguage);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);

  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const result = await fetchSuggestedDifficulty(token, {});
      if (cancelled) return;
      setSuggestion(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);

  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);

  const handlePickCategory = (c: InterviewCategory) => {
    setCategory(c);
    setPreview(null);
    setError(null);
  };
  const handleBackToCategories = () => {
    setCategory(null);
    setPreview(null);
    setError(null);
  };

  const handleGeneratePlan = async () => {
    if (!category || !difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const overrides: { languageOverride?: string } = {};
      if (
        language.trim() &&
        language.trim() !== (profile?.interviewLanguage ?? "").trim()
      ) {
        overrides.languageOverride = language.trim();
      }
      const trimmedJd = jobDescription.trim();
      const trimmedInstructions = customInstructions.trim();
      const interviewId = await createInterview(token, {
        category,
        ...(category === "TECHNICAL" && discipline && specialization
          ? { discipline, specialization }
          : {}),
        difficulty,
        ...overrides,
        ...(category === "TECHNICAL" && trimmedJd
          ? { targetJobDescription: trimmedJd }
          : {}),
        ...(trimmedInstructions
          ? { customInstructions: trimmedInstructions }
          : {}),
      });
      let plan: GeneratedInterviewPlan | null = null;
      let planError: string | null = null;
      try {
        plan = await generateInterviewPlan(interviewId, timeBudget, token);
      } catch (planErr) {
        planError =
          planErr instanceof Error ? planErr.message : "Plan generation failed";
      }
      setPreview({
        interviewId,
        plan,
        planError,
        category,
        difficulty,
        timeBudget,
      });
      setSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const handleStartCoding = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const interviewId = await createInterview(token, {
        category: "LIVE_CODING",
        difficulty,
      });
      const { problemIds } = await autoAssignCodingProblems(interviewId, token);
      if (problemIds.length === 0) {
        throw new Error(
          "The coding-problem bank is empty — seed it with: " +
            "cd backend && npx ts-node prisma/seed-coding-problems.ts",
        );
      }
      router.push(
        `/interview/${interviewId}/coding?problemId=${encodeURIComponent(problemIds[0])}&lang=${codingLanguage}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const handleStartTypedAssessment = async () => {
    if (!category || !difficulty) return;
    if (category !== "AI_USAGE" && category !== "ENGLISH_PROFICIENCY") return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const interviewId = await createInterview(token, {
        category,
        difficulty,
        ...(category === "ENGLISH_PROFICIENCY" && customInstructions.trim()
          ? { customInstructions: customInstructions.trim() }
          : {}),
      });
      router.push(
        category === "AI_USAGE"
          ? `/interview/${interviewId}/ai-usage`
          : `/interview/${interviewId}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const handleRegenerate = async () => {
    if (!preview) return;
    setRegenerating(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const generated = await generateInterviewPlan(
        preview.interviewId,
        preview.timeBudget,
        token,
      );
      setPreview({ ...preview, plan: generated, planError: null });
    } catch (err) {
      setPreview({
        ...preview,
        planError:
          err instanceof Error ? err.message : "Plan regeneration failed",
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleStartInterview = () => {
    if (!preview?.plan) return;
    router.push(`/interview/${preview.interviewId}`);
  };

  const isTechnical = category === "TECHNICAL";
  const isCoding = category === "LIVE_CODING";
  const isTyped = category === "AI_USAGE" || category === "ENGLISH_PROFICIENCY";
  const isVoice = category === "TECHNICAL" || category === "HR";
  const acceptsCustomInstructions =
    isVoice || category === "ENGLISH_PROFICIENCY";
  const canSubmit = category !== null && difficulty !== null && !submitting;
  const categoryLabel = category ? INTERVIEW_CATEGORY_LABELS[category] : null;

  return (
    <div
      className="flex flex-col gap-6"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      <HeroSection />
      <CategoryPicker selected={category} onPick={handlePickCategory} />

      <AnimatePresence mode="wait">
        {category && !preview && (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col gap-4"
          >
            <SetupPanel
              category={category}
              categoryLabel={categoryLabel}
              difficulty={difficulty}
              suggestion={suggestion}
              onDifficulty={setDifficulty}
              timeBudget={timeBudget}
              onTimeBudget={setTimeBudget}
              language={language}
              onLanguage={setLanguage}
              codingLanguage={codingLanguage}
              onCodingLanguage={setCodingLanguage}
              jobDescription={jobDescription}
              onJobDescription={setJobDescription}
              customInstructions={customInstructions}
              onCustomInstructions={setCustomInstructions}
              discipline={discipline}
              onDiscipline={setDiscipline}
              specialization={specialization}
              onSpecialization={setSpecialization}
              showAdvanced={showAdvanced}
              onToggleAdvanced={() => setShowAdvanced((v) => !v)}
              isTechnical={isTechnical}
              isCoding={isCoding}
              isVoice={isVoice}
              acceptsCustomInstructions={acceptsCustomInstructions}
              onBack={handleBackToCategories}
            />
            <CtaPanel
              isCoding={isCoding}
              isTyped={isTyped}
              categoryLabel={categoryLabel}
              difficulty={difficulty}
              timeBudget={timeBudget}
              codingLanguage={codingLanguage}
              isVoice={isVoice}
              error={error}
              canSubmit={canSubmit}
              submitting={submitting}
              onSubmit={
                isCoding
                  ? handleStartCoding
                  : isTyped
                    ? handleStartTypedAssessment
                    : handleGeneratePlan
              }
            />
          </motion.div>
        )}

        {preview && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
          >
            <PreviewSection
              preview={preview}
              regenerating={regenerating}
              onRegenerate={handleRegenerate}
              onAdjust={() => setPreview(null)}
              onStart={handleStartInterview}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Hero ──────────────────────────────────────────────────────────── */

function HeroSection() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      <div
        className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{
          background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
        }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            <ListChecks className="h-3.5 w-3.5" style={{ color: ACCENT }} />
            New interview
          </div>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
            Start an <span className="kw-gradient-text">interview</span>
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
            Pick a category, calibrate the seniority bar, and we&apos;ll tailor
            the questions to your CV. Switch categories any time — your form
            fields persist.
          </p>
        </div>
        <Link
          href="/interview/sequential/new"
          className="group inline-flex items-center gap-3 self-start rounded-xl border border-border bg-muted/30 p-4 transition-all hover:border-primary/30 hover:bg-primary/5"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <Layers className="h-5 w-5" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Full pipeline instead
            </p>
            <p className="text-xs text-muted-foreground">
              HR → Technical → AI Usage → English → Coding
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
      </div>
    </motion.section>
  );
}

/* ── Category picker ────────────────────────────────────────────────── */

function CategoryPicker({
  selected,
  onPick,
}: {
  selected: InterviewCategory | null;
  onPick: (category: InterviewCategory) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          1 · Choose a category
        </h2>
        {selected && (
          <span className="text-xs text-muted-foreground">
            Selected: {INTERVIEW_CATEGORY_LABELS[selected]}
          </span>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORY_CARDS.map(({ category: c, blurb, Icon }, i) => {
          const active = selected === c;
          return (
            <motion.button
              key={c}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
              type="button"
              onClick={() => onPick(c)}
              className={cn(
                "group relative overflow-hidden rounded-xl border p-5 text-left transition-all",
                active
                  ? "border-primary/40 bg-primary/5 shadow-md"
                  : "border-border bg-card hover:border-foreground/20 hover:shadow-sm",
              )}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{
                  background: active
                    ? `color-mix(in oklch, ${ACCENT} 12%, transparent)`
                    : "var(--muted)",
                }}
              >
                <Icon
                  className="h-5 w-5"
                  style={{ color: active ? ACCENT : "var(--foreground)" }}
                />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {INTERVIEW_CATEGORY_LABELS[c]}
              </h3>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                {blurb}
              </p>
              <div className="mt-4 flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                {active ? "Configuring" : "Configure"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </motion.button>
          );
        })}
        <Link
          href="/interview/sequential/new"
          className="group relative overflow-hidden rounded-xl border border-foreground bg-foreground p-5 text-left text-background transition-all hover:shadow-lg"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-background/20 bg-background/10">
            <ListChecks className="h-5 w-5 text-background" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-background">
            Full Pipeline
          </h3>
          <p className="mt-1 text-sm leading-5 text-background/75">
            Run the full evidence pipeline in one guided flow.
          </p>
          <div className="mt-4 flex items-center gap-1 text-xs font-medium text-background/70 transition-colors group-hover:text-background">
            Set up pipeline
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
        </Link>
      </div>
    </section>
  );
}

/* ── Setup panel ────────────────────────────────────────────────────── */

function SetupPanel(props: {
  category: InterviewCategory;
  categoryLabel: string | null;
  difficulty: InterviewDifficulty | null;
  suggestion: DifficultySuggestion | null;
  onDifficulty: (d: InterviewDifficulty) => void;
  timeBudget: number;
  onTimeBudget: (t: 15 | 30 | 45) => void;
  language: string;
  onLanguage: (l: string) => void;
  codingLanguage: CodingLanguage;
  onCodingLanguage: (l: CodingLanguage) => void;
  jobDescription: string;
  onJobDescription: (j: string) => void;
  customInstructions: string;
  onCustomInstructions: (instructions: string) => void;
  discipline: Discipline | null;
  onDiscipline: (d: Discipline) => void;
  specialization: Specialization | null;
  onSpecialization: (s: Specialization) => void;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  isTechnical: boolean;
  isCoding: boolean;
  isVoice: boolean;
  acceptsCustomInstructions: boolean;
  onBack: () => void;
}) {
  return (
    <>
      <Panel>
        <PanelHeader
          eyebrow="Setup"
          title={`${props.categoryLabel} interview`}
          description="Pick a seniority bar and the relevant options. The AI tailors the rest from your CV."
          action={
            <BackButton
              onClick={props.onBack}
              label="Choose a different category"
            />
          }
        />
        <div className="flex flex-col gap-8 px-5 py-5 sm:px-6">
          <SubSection title="Seniority">
            <DifficultyGrid
              difficulty={props.difficulty}
              suggestion={props.suggestion}
              onSelect={props.onDifficulty}
            />
          </SubSection>

          {props.isVoice && (
            <SubSection title="Session length">
              <div className="flex flex-wrap gap-2">
                {SESSION_LENGTHS.map((mins) => (
                  <Pill
                    key={mins}
                    active={props.timeBudget === mins}
                    onClick={() => props.onTimeBudget(mins)}
                  >
                    {mins} min
                    <span className="ml-1.5 text-[10px] text-muted-foreground">
                      {mins === 15
                        ? "speed run"
                        : mins === 30
                          ? "standard"
                          : "deep dive"}
                    </span>
                  </Pill>
                ))}
              </div>
            </SubSection>
          )}

          {props.isVoice && (
            <SubSection title="Spoken language">
              <Label htmlFor="language" className="sr-only">
                Spoken language
              </Label>
              <Select value={props.language} onValueChange={props.onLanguage}>
                <SelectTrigger
                  id="language"
                  className="w-full max-w-xs rounded-lg"
                >
                  <SelectValue placeholder="Choose language" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs leading-relaxed text-muted-foreground">
                The AI speaks and listens in this language for the whole
                session.
              </p>
            </SubSection>
          )}

          {props.isCoding && (
            <SubSection title="Preferred language">
              <div className="flex flex-wrap gap-2">
                {CODING_LANGUAGE_OPTIONS.map((lang) => (
                  <Pill
                    key={lang}
                    active={props.codingLanguage === lang}
                    onClick={() => props.onCodingLanguage(lang)}
                  >
                    {CODING_LANGUAGE_LABELS[lang]}
                  </Pill>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Sets the editor&apos;s starting language. Switchable later
                inside the coding room.
              </p>
            </SubSection>
          )}

          {props.isTechnical && (
            <SubSection title="Job description" optional>
              <p className="-mt-1 mb-1 text-xs leading-relaxed text-muted-foreground">
                Paste a JD to bias the questions toward what a specific role
                demands. Leave blank to practise from your CV.
              </p>
              <textarea
                value={props.jobDescription}
                onChange={(e) => props.onJobDescription(e.target.value)}
                placeholder="Title, requirements, tech stack, day-to-day responsibilities — the more, the sharper the questions."
                maxLength={8000}
                rows={6}
                className="w-full resize-y rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
              />
              {props.jobDescription.trim().length > 0 && (
                <span className="text-[10px] text-muted-foreground">
                  {props.jobDescription.trim().length} chars
                </span>
              )}
            </SubSection>
          )}

          {props.acceptsCustomInstructions && (
            <SubSection title="Interview instructions" optional>
              <textarea
                value={props.customInstructions}
                onChange={(event) =>
                  props.onCustomInstructions(event.target.value)
                }
                placeholder="Focus areas, interview style, scenarios, or constraints for this session."
                maxLength={3000}
                rows={4}
                className="w-full resize-y rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
              />
              {props.customInstructions.trim().length > 0 && (
                <span className="text-[10px] text-muted-foreground">
                  {props.customInstructions.trim().length} chars
                </span>
              )}
            </SubSection>
          )}
        </div>
      </Panel>

      {props.isTechnical && (
        <Panel>
          <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
            <button
              type="button"
              onClick={props.onToggleAdvanced}
              className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {props.showAdvanced ? "Hide" : "Show"} advanced settings
              <span className="text-xs text-muted-foreground/70">
                · force a specific track instead of letting AI infer
              </span>
            </button>
            <AnimatePresence>
              {props.showAdvanced && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-5">
                    <SubSection title="Discipline" optional>
                      <div className="flex flex-wrap gap-2">
                        {DISCIPLINES.map((d) => (
                          <Pill
                            key={d}
                            active={props.discipline === d}
                            onClick={() => {
                              props.onDiscipline(d);
                              if (d !== props.discipline)
                                props.onSpecialization(
                                  null as unknown as Specialization,
                                );
                            }}
                          >
                            {DISCIPLINE_LABELS[d]}
                          </Pill>
                        ))}
                      </div>
                    </SubSection>
                    {props.discipline && (
                      <SubSection title="Specialization" optional>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {SPECIALIZATIONS_BY_DISCIPLINE[props.discipline].map(
                            (spec) => {
                              const sel = props.specialization === spec;
                              const isGeneral = spec.startsWith("GENERAL_");
                              return (
                                <button
                                  key={spec}
                                  type="button"
                                  onClick={() => props.onSpecialization(spec)}
                                  className={cn(
                                    "rounded-lg border px-3.5 py-2.5 text-left text-sm transition-all",
                                    sel
                                      ? "border-primary/40 bg-primary/5 text-foreground"
                                      : "border-border bg-muted/30 text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                                    isGeneral && !sel && "border-dashed",
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="font-medium">
                                      {SPECIALIZATION_LABELS[spec]}
                                    </span>
                                    {isGeneral && (
                                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                                        generic
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            },
                          )}
                        </div>
                      </SubSection>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Panel>
      )}
    </>
  );
}

/* ── CTA panel ──────────────────────────────────────────────────────── */

function CtaPanel(props: {
  isCoding: boolean;
  isTyped: boolean;
  categoryLabel: string | null;
  difficulty: InterviewDifficulty | null;
  timeBudget: number;
  codingLanguage: CodingLanguage;
  isVoice: boolean;
  error: string | null;
  canSubmit: boolean;
  submitting: boolean;
  onSubmit: () => void;
}) {
  return (
    <Panel>
      <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {props.isCoding
              ? "Next: pick a problem + drop into the editor"
              : props.isTyped
                ? "Next: open the assessment workspace"
                : "Next: AI generates your tailored outline"}
          </p>
          <p className="mt-1.5 text-lg font-semibold text-foreground">
            {props.categoryLabel} ·{" "}
            {props.difficulty
              ? INTERVIEW_DIFFICULTY_LABELS[props.difficulty]
              : "—"}
            {props.isVoice && ` · ${props.timeBudget} min`}
            {props.isCoding &&
              ` · ${CODING_LANGUAGE_LABELS[props.codingLanguage]}`}
          </p>
          {props.error && (
            <p className="mt-2 text-xs text-destructive">{props.error}</p>
          )}
        </div>
        <Button
          size="lg"
          className="gap-2 rounded-lg"
          onClick={props.onSubmit}
          disabled={!props.canSubmit}
        >
          {props.submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : props.isCoding ? (
            <Code2 className="h-4 w-4" />
          ) : props.isTyped ? (
            <ArrowRight className="h-4 w-4" />
          ) : (
            <ListChecks className="h-4 w-4" />
          )}
          {props.submitting
            ? props.isCoding
              ? "Setting up…"
              : props.isTyped
                ? "Opening…"
                : "Generating plan…"
            : props.isCoding
              ? "Start coding"
              : props.isTyped
                ? "Start assessment"
                : "Generate plan"}
        </Button>
      </div>
    </Panel>
  );
}

/* ── Plan preview ───────────────────────────────────────────────────── */

function PreviewSection({
  preview,
  regenerating,
  onRegenerate,
  onAdjust,
  onStart,
}: {
  preview: PreviewState;
  regenerating: boolean;
  onRegenerate: () => void;
  onAdjust: () => void;
  onStart: () => void;
}) {
  const { plan, planError, category, difficulty, timeBudget } = preview;
  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          eyebrow="Generated outline"
          title="Here's what we'll cover"
          description={`${INTERVIEW_CATEGORY_LABELS[category]} · ${INTERVIEW_DIFFICULTY_LABELS[difficulty]} · ${timeBudget} min`}
          action={<BackButton onClick={onAdjust} label="Adjust settings" />}
        />
        <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
          {planError && (
            <div className="rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm">
              <p className="font-medium text-warning">Plan generation failed</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {planError}. Regenerate the plan before starting the interview.
              </p>
            </div>
          )}
          {plan && (
            <>
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p
                  className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em]"
                  style={{ color: ACCENT }}
                >
                  Why this outline
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {plan.rationale}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    CV and role alignment
                  </p>
                  <span className="rounded-md border border-border bg-muted/30 px-2 py-1 text-[10px] font-semibold text-foreground">
                    {plan.alignment.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {plan.alignment.summary}
                </p>
                {plan.alignment.gaps.length > 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Verify: {plan.alignment.gaps.join(", ")}
                  </p>
                )}
              </div>
              <ol className="flex flex-col gap-2">
                {plan.subareas.map((s, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: i * 0.06 }}
                    className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/20"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                        style={{
                          background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                          color: ACCENT,
                        }}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-foreground">
                          {s.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {s.focus}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-foreground">
                          {s.primaryQuestion}
                        </p>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </ol>
              <p className="text-[11px] text-muted-foreground">
                {plan.subareas.length} subareas · up to{" "}
                {plan.maxFollowupsPerSubarea} follow-up
                {plan.maxFollowupsPerSubarea > 1 ? "s" : ""} per subarea
              </p>
            </>
          )}
          {!plan && !planError && (
            <div className="flex items-center justify-center gap-3 rounded-xl border border-border bg-muted/30 p-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Generating outline…
              </span>
            </div>
          )}
        </div>
      </Panel>
      <Panel>
        <div className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={onRegenerate}
              disabled={regenerating}
              className="gap-2 rounded-lg"
            >
              {regenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}
              {regenerating ? "Regenerating…" : "Regenerate"}
            </Button>
            <Button
              variant="ghost"
              onClick={onAdjust}
              className="text-muted-foreground hover:text-foreground"
            >
              Adjust settings
            </Button>
          </div>
          <Button
            size="lg"
            onClick={onStart}
            disabled={!plan || regenerating}
            className="gap-2 rounded-lg"
          >
            <Mic className="h-4 w-4" /> Start interview
          </Button>
        </div>
      </Panel>
    </div>
  );
}

/* ── Shared UI helpers ──────────────────────────────────────────────── */

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {children}
    </div>
  );
}

function PanelHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function BackButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:border-foreground/20 hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" /> {label}
    </button>
  );
}

function DifficultyGrid({
  difficulty,
  suggestion,
  onSelect,
}: {
  difficulty: InterviewDifficulty | null;
  suggestion: DifficultySuggestion | null;
  onSelect: (level: InterviewDifficulty) => void;
}) {
  const showSuggestion = suggestion !== null && suggestion.basedOnCount > 0;
  return (
    <div className="flex flex-col gap-3">
      {showSuggestion && (
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5">
          <span
            className="mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 15%, transparent)`,
              color: ACCENT,
            }}
          >
            AI
          </span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">
              Suggested: {INTERVIEW_DIFFICULTY_LABELS[suggestion.suggested]}.
            </span>{" "}
            {suggestion.reason}
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon }) => {
          const selected = difficulty === level;
          const isSuggested = suggestion?.suggested === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onSelect(level)}
              className={cn(
                "group relative rounded-xl border p-3.5 text-left transition-all",
                selected
                  ? "border-primary/40 bg-primary/5 shadow-sm"
                  : "border-border bg-muted/30 hover:border-foreground/20 hover:bg-muted/50",
              )}
            >
              {isSuggested && !selected && (
                <span
                  className="absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider"
                  style={{
                    background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                    color: ACCENT,
                  }}
                >
                  Suggested
                </span>
              )}
              <div
                className={cn(
                  "mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                  selected
                    ? "bg-primary/10 text-primary"
                    : "border border-border bg-card text-muted-foreground group-hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="text-sm font-semibold text-foreground">
                {INTERVIEW_DIFFICULTY_LABELS[level]}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {blurb}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SubSection({
  title,
  optional,
  children,
}: {
  title: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {optional && (
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/70">
            optional
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg border px-3.5 py-2 text-sm font-medium transition-all",
        active
          ? "border-primary/40 bg-primary/5 text-primary shadow-sm"
          : "border-border bg-muted/30 text-muted-foreground hover:border-foreground/20 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
