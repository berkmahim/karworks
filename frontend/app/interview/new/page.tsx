"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser, useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Cloud,
  Code2,
  Database,
  GraduationCap,
  Languages,
  Layers,
  Loader2,
  MessagesSquare,
  Server,
  Smartphone,
  SlidersHorizontal,
  ListChecks,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { InfoHint } from "@/components/ui/info-hint";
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
  createInterview,
  fetchUserProfile,
  fetchSuggestedDifficulty,
  generateInterviewPlan,
  isInsufficientCreditsError,
  CODING_LANGUAGE_LABELS,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  type CodingLanguage,
  type DifficultySuggestion,
  type Discipline,
  type GeneratedInterviewPlan,
  type InterviewCategory,
  type InterviewDifficulty,
  type Specialization,
  type UserProfile,
} from "@/lib/api";

// Spoken languages the voice agent can run a session in. Only relevant to
// voice categories (Technical / HR) — live coding has no voice channel.
const LANGUAGE_OPTIONS = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;

// Programming languages a live-coding session can start in. Matches the
// 3-language harness support (see CodingLanguage in lib/api). The choice
// here only pre-selects the editor language — it can still be changed in
// the coding room.
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];

interface CategoryCard {
  category: InterviewCategory;
  blurb: string;
  Icon: typeof Layers;
  accent: string;
}

/**
 * Standalone interview categories shown on the picker screen. The full
 * multi-stage flow is offered as a dedicated pipeline entry beside these.
 */
const CATEGORY_CARDS: CategoryCard[] = [
  {
    category: "TECHNICAL",
    blurb:
      "Tailored technical voice screen. The agent picks topics from your CV and (optionally) a job description.",
    Icon: Wrench,
    accent:
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  },
  {
    category: "HR",
    blurb:
      "Behavioural and culture-fit interview. Storytelling, motivation, ways of working.",
    Icon: MessagesSquare,
    accent:
      "from-fuchsia-500/20 to-pink-500/10 border-fuchsia-500/40 text-fuchsia-300",
  },
  {
    category: "LIVE_CODING",
    blurb:
      "Pair on a real coding problem with the AI. Write and run code in the browser.",
    Icon: Code2,
    accent: "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
  {
    category: "AI_USAGE",
    blurb:
      "Typed prompt-authoring assessment. Show how you brief, steer, and verify AI work.",
    Icon: Bot,
    accent: "border-border text-foreground",
  },
  {
    category: "ENGLISH_PROFICIENCY",
    blurb:
      "Professional English check with technical communication and MCQ-backed accuracy.",
    Icon: Languages,
    accent: "border-border text-foreground",
  },
];

interface DisciplineCard {
  discipline: Discipline;
  blurb: string;
  Icon: typeof Layers;
  accent: string;
}

/**
 * Disciplines shown inside the Technical screen's optional "advanced"
 * disclosure. Clicking one reveals the specializations that belong to it.
 */
const DISCIPLINE_CARDS: DisciplineCard[] = [
  {
    discipline: "FRONTEND",
    blurb:
      "UI engineering — frameworks, performance, accessibility, the browser.",
    Icon: Layers,
    accent:
      "from-fuchsia-500/20 to-pink-500/10 border-fuchsia-500/40 text-fuchsia-300",
  },
  {
    discipline: "BACKEND",
    blurb:
      "Server-side depth — APIs, databases, reliability, language-specific runtimes.",
    Icon: Server,
    accent:
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  },
  {
    discipline: "FULLSTACK",
    blurb:
      "End-to-end product engineering — data flow, auth, performance across the stack.",
    Icon: ListChecks,
    accent: "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
  {
    discipline: "MOBILE",
    blurb:
      "Native and cross-platform mobile — lifecycle, performance, release cycles.",
    Icon: Smartphone,
    accent:
      "from-amber-500/20 to-yellow-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300",
  },
  {
    discipline: "DEVOPS",
    blurb:
      "Infrastructure, orchestration, CI/CD, observability and reliability.",
    Icon: Cloud,
    accent: "border-indigo-500/40 text-indigo-300",
  },
  {
    discipline: "DATA",
    blurb:
      "Databases, pipelines, warehouses and applied ML — moving and modelling data.",
    Icon: Database,
    accent: "from-teal-500/20 to-cyan-500/10 border-teal-500/40 text-teal-300",
  },
];

interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
  accent: string;
}

// 5-level industry seniority ladder, shared by every category's setup
// screen via <DifficultyGrid>.
const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "INTERN",
    blurb: "Final-year student or first internship — fundamentals only.",
    Icon: GraduationCap,
    accent: "border-sky-500/40 text-sky-300",
  },
  {
    level: "JUNIOR",
    blurb: "0-2 years professional — definitions and basic tradeoffs.",
    Icon: Briefcase,
    accent: "border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  },
  {
    level: "MID",
    blurb: "2-5 years — production stories, real tradeoffs, debugging.",
    Icon: Building2,
    accent: "border-amber-500/40 text-amber-700 dark:text-amber-300",
  },
  {
    level: "SENIOR",
    blurb: "5+ years — architecture, edge cases, code review judgement.",
    Icon: Target,
    accent: "border-rose-500/40 text-rose-300",
  },
  {
    level: "STAFF",
    blurb: "Cross-team scope — architecture, influence, deep specialisation.",
    Icon: ListChecks,
    accent: "border-border text-muted-foreground",
  },
];

/**
 * Preview payload handed up from the Technical setup screen once the
 * interview row + plan have been created. Drives the <PlanPreview> screen.
 */
interface PreviewState {
  interviewId: string;
  plan: GeneratedInterviewPlan | null;
  planError: string | null;
  /** Which category produced this preview — drives the preview heading. */
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  timeBudget: number;
}

/**
 * `/interview/new` — pre-interview setup.
 *
 * The page is a small router between screens:
 *   1. Category picker — pick Technical / Live Coding / HR or choose
 *      Full Pipeline for the guided multi-stage flow.
 *   2. A dedicated, category-specific setup screen. Each category collects
 *      ONLY what that category needs — there is no shared global form.
 *      The comprehensive JD + adjustments form lives on the separate
 *      "Full Pipeline" page (`/interview/sequential/new`).
 *   3. (Technical only) a generated-plan preview before the live session.
 *
 * Cross-category state (target role, tech stack) is read silently from
 * the candidate's profile — it is no longer asked for per interview.
 */
export default function NewInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  // `null` → category picker is showing. Otherwise the per-category
  // setup screen for the chosen category is rendered.
  const [category, setCategory] = useState<InterviewCategory | null>(null);

  // Set once the Technical flow has created its row + plan. While set,
  // the plan-preview screen replaces the setup screen.
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  // Profile + adaptive-difficulty suggestion are loaded once here and
  // passed down to whichever setup screen is active.
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [suggestion, setSuggestion] = useState<DifficultySuggestion | null>(
    null,
  );

  // RBAC — only CANDIDATEs can configure / start an interview.
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  // Load the candidate's profile (used to pre-fill the spoken-language
  // field and as the silent source of target role + tech stack).
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const fetched = await fetchUserProfile(user.id, token);
      if (cancelled || !fetched) return;
      setProfile(fetched);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);

  // Fetch the adaptive-difficulty suggestion once. It is history-based
  // (past interview performance) so it does not depend on the chosen
  // category — <DifficultyGrid> only surfaces it when basedOnCount > 0.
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

  // ── Plan-preview handlers (Technical flow) ────────────────────────────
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
    if (!preview) return;
    router.push(`/interview/${preview.interviewId}`);
  };

  return (
    <>
      {/* Screen 1 — category picker */}
      {!category && <CategoryPickerScreen onPick={setCategory} />}

      {/* Screen 2a — Technical setup. Kept MOUNTED (just hidden) while the
          preview screen shows, so "Adjust settings" returns the candidate
          to their filled-in form rather than a blank one. */}
      {category === "TECHNICAL" && (
        <div className={preview ? "hidden" : undefined}>
          <TechnicalSetupScreen
            profile={profile}
            suggestion={suggestion}
            onBack={() => setCategory(null)}
            onPreview={setPreview}
          />
        </div>
      )}

      {/* Screen 2b — Live Coding setup. No preview step — it routes
          straight into the coding room after assigning a problem. */}
      {category === "LIVE_CODING" && (
        <LiveCodingSetupScreen
          suggestion={suggestion}
          onBack={() => setCategory(null)}
        />
      )}

      {(category === "AI_USAGE" || category === "ENGLISH_PROFICIENCY") && (
        <TypedAssessmentSetupScreen
          category={category}
          suggestion={suggestion}
          onBack={() => setCategory(null)}
        />
      )}

      {/* Screen 2c — HR setup. Like Technical it ends in a plan preview,
          so it is kept mounted (just hidden) while the preview shows. */}
      {category === "HR" && (
        <div className={preview ? "hidden" : undefined}>
          <HrSetupScreen
            suggestion={suggestion}
            onBack={() => setCategory(null)}
            onPreview={setPreview}
          />
        </div>
      )}

      {/* Screen 3 — generated-plan preview (Technical + HR) */}
      {preview && (
        <PlanPreview
          category={preview.category}
          difficulty={preview.difficulty}
          timeBudget={preview.timeBudget}
          plan={preview.plan}
          planError={preview.planError}
          regenerating={regenerating}
          onRegenerate={handleRegenerate}
          onAdjust={() => setPreview(null)}
          onStart={handleStartInterview}
        />
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen 1 — Category picker
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The entry screen. Picking an enabled category card advances to that
 * category's dedicated setup screen. Coming-soon categories are disabled.
 */
function CategoryPickerScreen({
  onPick,
}: {
  onPick: (category: InterviewCategory) => void;
}) {
  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-border text-muted-foreground"
          >
            <ListChecks className="mr-1.5 h-3 w-3" />
            New interview
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            What kind of interview?
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Each category has its own short setup. Want to run every stage in
            one go instead?{" "}
            <Link
              href="/interview/sequential/new"
              className="text-primary underline-offset-4 hover:underline"
            >
              Run a full pipeline
            </Link>
            .
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CATEGORY_CARDS.map(({ category: c, blurb, Icon, accent }) => {
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  onPick(c);
                }}
                className={cn(
                  "group relative overflow-hidden rounded-sm border bg-card p-5 text-left transition",
                  "border-border from-card ",
                  "hover:border-border",
                )}
              >
                <div
                  className={cn(
                    "mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg border",
                    accent,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold text-foreground">
                    {INTERVIEW_CATEGORY_LABELS[c]}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {blurb}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground">
                  Set up
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
          <Link
            href="/interview/sequential/new"
            className="group relative overflow-hidden rounded-sm border border-border bg-card p-5 text-left transition hover:border-border"
          >
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground">
              <ListChecks className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold text-foreground">
              Full Pipeline
            </span>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Run HR, technical, and live coding in one guided flow.
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground">
              Set up pipeline
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared — difficulty grid
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The 5-level seniority picker, reused by every category's setup screen.
 * Surfaces the adaptive-difficulty suggestion when the candidate has
 * enough interview history for it to be meaningful.
 */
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
    <>
      {showSuggestion && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
          <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon, accent }) => {
          const selected = difficulty === level;
          const isSuggested = suggestion?.suggested === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onSelect(level)}
              className={cn(
                "group relative rounded-sm border bg-card p-3 text-left transition",
                "border-border hover:border-border",
                selected && [
                  "ring-2 ring-offset-2 ring-offset-slate-950",
                  accent,
                  "ring-current",
                ],
              )}
            >
              {isSuggested && !selected && (
                <span className="absolute right-2 top-2 rounded-full border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-primary">
                  Suggested
                </span>
              )}
              <div
                className={cn(
                  "mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border",
                  selected
                    ? accent
                    : "border-border text-muted-foreground group-hover:text-foreground",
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
    </>
  );
}

/** Shared header for a setup screen — a "back to categories" button. */
function SetupHeader({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen 2a — Technical setup
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Setup screen for a standalone Technical voice interview.
 *
 * Collects: seniority, session length, spoken language, and an OPTIONAL
 * job description. Discipline / specialization live behind an "advanced"
 * disclosure for power users — the dynamic plan generator infers topics
 * from the CV + JD otherwise. Target role + tech stack come from the
 * candidate's profile and are not asked for here.
 */
function TechnicalSetupScreen({
  profile,
  suggestion,
  onBack,
  onPreview,
}: {
  profile: UserProfile | null;
  suggestion: DifficultySuggestion | null;
  onBack: () => void;
  onPreview: (preview: PreviewState) => void;
}) {
  const { getToken } = useAuth();

  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [timeBudget, setTimeBudget] = useState<15 | 30 | 45>(30);
  const [language, setLanguage] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [specialization, setSpecialization] = useState<Specialization | null>(
    null,
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill spoken language from the profile once it loads.
  useEffect(() => {
    if (profile) setLanguage(profile.interviewLanguage ?? "");
  }, [profile]);

  // Pre-select the AI-suggested difficulty if the candidate hasn't picked
  // one. Manual picks always win (the effect only fires while null).
  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);

  const specializationsForDiscipline = discipline
    ? SPECIALIZATIONS_BY_DISCIPLINE[discipline]
    : [];

  const canSubmit = difficulty !== null && !submitting;

  /**
   * Create the interview row, generate the dynamic plan, then hand the
   * result up to the page so the preview screen can render. If plan
   * generation fails we still surface the preview screen with the error
   * + a "start anyway" path so a Gemini outage doesn't block the user.
   */
  const handleGeneratePlan = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      // Spoken language is the only per-interview override still collected
      // here — send it only when it differs from the profile default.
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
        category: "TECHNICAL",
        // Discipline + specialization are optional power-user hints — only
        // sent when both were chosen via the advanced disclosure.
        ...(discipline && specialization ? { discipline, specialization } : {}),
        difficulty,
        ...overrides,
        ...(trimmedJd ? { targetJobDescription: trimmedJd } : {}),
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

      onPreview({
        interviewId,
        plan,
        planError,
        category: "TECHNICAL",
        difficulty,
        timeBudget,
      });
      setSubmitting(false);
    } catch (err) {
      setError(
        isInsufficientCreditsError(err)
          ? "You're out of credits. Redeem a coupon on the Billing page to continue."
          : err instanceof Error
            ? err.message
            : "Something went wrong",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-5xl">
        <SetupHeader label="Choose a different category" onBack={onBack} />

        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
          >
            <Wrench className="mr-1.5 h-3 w-3" />
            Technical interview
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Set up your technical screen.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            A voice interview tailored to your CV. Pick the seniority bar,
            session length and language — then we generate an outline you can
            review before starting.
          </p>
        </div>

        {/* 1 — Seniority */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="flex items-center gap-1 text-lg font-medium text-foreground">
              1. Seniority
              <InfoHint content="The experience level you want to be interviewed at. It calibrates how deep and demanding the AI's questions are — pick the bar you're actually targeting, not necessarily your current title." />
            </h2>
            {difficulty && (
              <span className="text-xs text-muted-foreground">
                {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <DifficultyGrid
            difficulty={difficulty}
            suggestion={suggestion}
            onSelect={setDifficulty}
          />
        </section>

        {/* 2 — Session length */}
        <section className="mb-10">
          <h2 className="mb-4 flex items-center gap-1 text-lg font-medium text-foreground">
            2. Session length
            <InfoHint content="How long the interview runs. Shorter sessions cover fewer topics at a faster pace; longer ones go deeper with follow-ups. The AI plans question count to fit the time you pick." />
          </h2>
          <div className="flex flex-wrap gap-2">
            {([15, 30, 45] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setTimeBudget(mins)}
                className={cn(
                  "rounded-lg border px-4 py-2 text-sm font-medium transition",
                  timeBudget === mins
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border",
                )}
              >
                {mins} min
                <span className="ml-1.5 text-[10px] text-muted-foreground">
                  {mins === 15
                    ? "speed run"
                    : mins === 30
                      ? "standard"
                      : "deep dive"}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 3 — Spoken language */}
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-medium text-foreground">
            3. Spoken language
          </h2>
          <Label htmlFor="language" className="sr-only">
            Spoken language
          </Label>
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger
              id="language"
              className="w-full max-w-xs border-border bg-card text-foreground"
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
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            The agent speaks and listens in this language for the whole session.
            Pre-filled from your profile.
          </p>
        </section>

        {/* 4 — Job description (optional) */}
        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              4. Job description{" "}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                · optional
              </span>
            </h2>
            {jobDescription.trim().length > 0 && (
              <span className="text-xs text-muted-foreground">
                {jobDescription.trim().length} chars
              </span>
            )}
          </div>
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            Paste a JD to sharpen the questions toward what a specific role
            demands. Leave it blank to practise generally from your CV.
          </p>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Title, requirements, tech stack, day-to-day responsibilities — the more, the sharper the questions."
            maxLength={8000}
            rows={7}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-border"
          />
        </section>

        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              5. Interview instructions{" "}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                · optional
              </span>
            </h2>
            {customInstructions.trim().length > 0 && (
              <span className="text-xs text-muted-foreground">
                {customInstructions.trim().length} chars
              </span>
            )}
          </div>
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            Set the focus or question style for this room.
          </p>
          <textarea
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            placeholder="Example: Focus on distributed-systems tradeoffs and require concrete production examples."
            maxLength={3000}
            rows={5}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-border"
          />
        </section>

        {/* Advanced — pick a discipline / specialization explicitly */}
        <section className="mb-10">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {showAdvanced ? "Hide" : "Show"} advanced settings
            <span className="text-xs text-muted-foreground">
              · pick a specific track instead of letting AI infer
            </span>
          </button>

          {showAdvanced && (
            <div className="mt-5">
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="text-sm font-medium text-muted-foreground">
                  Discipline (optional)
                </h3>
                {discipline && (
                  <span className="text-xs text-muted-foreground">
                    {DISCIPLINE_LABELS[discipline]}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {DISCIPLINE_CARDS.map(
                  ({ discipline: d, blurb, Icon, accent }) => {
                    const selected = discipline === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setDiscipline(d);
                          // A discipline change invalidates the step-2 pick.
                          if (d !== discipline) setSpecialization(null);
                        }}
                        className={cn(
                          "group relative overflow-hidden rounded-sm border bg-card p-4 text-left transition",
                          "border-border from-card  hover:border-border",
                          selected && [
                            "ring-2 ring-offset-2 ring-offset-slate-950",
                            accent,
                            "ring-current",
                          ],
                        )}
                      >
                        <div
                          className={cn(
                            "mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border",
                            selected
                              ? accent
                              : "border-border text-muted-foreground group-hover:text-foreground",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="text-base font-semibold text-foreground">
                          {DISCIPLINE_LABELS[d]}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {blurb}
                        </p>
                      </button>
                    );
                  },
                )}
              </div>

              {discipline && (
                <div className="mt-6">
                  <div className="mb-3 flex items-baseline justify-between">
                    <h3 className="text-sm font-medium text-muted-foreground">
                      Specialization (optional)
                    </h3>
                    {specialization && (
                      <span className="text-xs text-muted-foreground">
                        {SPECIALIZATION_LABELS[specialization]}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {specializationsForDiscipline.map((spec) => {
                      const selected = specialization === spec;
                      const isGeneral = spec.startsWith("GENERAL_");
                      return (
                        <button
                          key={spec}
                          type="button"
                          onClick={() => setSpecialization(spec)}
                          className={cn(
                            "rounded-lg border bg-card p-3 text-left transition",
                            "border-border hover:border-border",
                            selected &&
                              "border-primary/60 bg-primary/10 ring-1 ring-primary/40",
                            isGeneral && !selected && "border-dashed",
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium text-foreground">
                              {SPECIALIZATION_LABELS[spec]}
                            </span>
                            {isGeneral && (
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                generic
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* CTA */}
        <Card className="border-border bg-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Next: AI generates your tailored outline
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                Technical ·{" "}
                {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"} ·{" "}
                {timeBudget} min
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                You&apos;ll see the plan + can regenerate before the live
                session starts.
              </p>
              {error && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="gap-2"
              onClick={handleGeneratePlan}
              disabled={!canSubmit}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}
              {submitting ? "Generating plan…" : "Generate plan"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen 2b — Live Coding setup
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Setup screen for a standalone Live Coding session.
 *
 * Collects: seniority (drives problem selection) and the preferred
 * starting language for the editor. There is no plan-preview step — once
 * a problem is assigned the candidate goes straight to the coding room.
 */
function LiveCodingSetupScreen({
  suggestion,
  onBack,
}: {
  suggestion: DifficultySuggestion | null;
  onBack: () => void;
}) {
  const router = useRouter();
  const { getToken } = useAuth();

  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [codingLanguage, setCodingLanguage] =
    useState<CodingLanguage>("javascript");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-select the AI-suggested difficulty until the candidate picks one.
  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);

  const canSubmit = difficulty !== null && !submitting;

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

      // `lang` pre-selects the editor language in the coding room.
      router.push(
        `/interview/${interviewId}/coding?problemId=${encodeURIComponent(
          problemIds[0],
        )}&lang=${codingLanguage}`,
      );
    } catch (err) {
      setError(
        isInsufficientCreditsError(err)
          ? "You're out of credits. Redeem a coupon on the Billing page to continue."
          : err instanceof Error
            ? err.message
            : "Something went wrong",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-5xl">
        <SetupHeader label="Choose a different category" onBack={onBack} />

        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-sky-500/40 text-sky-300"
          >
            <Code2 className="mr-1.5 h-3 w-3" />
            Live coding
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Set up your coding session.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            We&apos;ll pick a problem from the curated bank matching your
            seniority and drop you straight into the editor.
          </p>
        </div>

        {/* 1 — Seniority */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              1. Seniority
            </h2>
            {difficulty && (
              <span className="text-xs text-muted-foreground">
                {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            Calibrates which problem we pick from the bank.
          </p>
          <DifficultyGrid
            difficulty={difficulty}
            suggestion={suggestion}
            onSelect={setDifficulty}
          />
        </section>

        {/* 2 — Preferred language */}
        <section className="mb-10">
          <h2 className="mb-2 text-lg font-medium text-foreground">
            2. Preferred language
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Sets the editor&apos;s starting language. You can switch it anytime
            inside the coding room.
          </p>
          <div className="flex flex-wrap gap-2">
            {CODING_LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setCodingLanguage(lang)}
                className={cn(
                  "rounded-lg border px-4 py-2 text-sm font-medium transition",
                  codingLanguage === lang
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border",
                )}
              >
                {CODING_LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        </section>

        {/* CTA */}
        <Card className="border-border bg-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Next: pick up a problem and start coding
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                Live Coding ·{" "}
                {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"} ·{" "}
                {CODING_LANGUAGE_LABELS[codingLanguage]}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                We&apos;ll assign a problem matching your seniority and drop you
                straight into the editor.
              </p>
              {error && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="gap-2"
              onClick={handleStartCoding}
              disabled={!canSubmit}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Code2 className="h-4 w-4" />
              )}
              {submitting ? "Setting up…" : "Start coding"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function TypedAssessmentSetupScreen({
  category,
  suggestion,
  onBack,
}: {
  category: "AI_USAGE" | "ENGLISH_PROFICIENCY";
  suggestion: DifficultySuggestion | null;
  onBack: () => void;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);

  const handleStart = async () => {
    if (!difficulty) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const interviewId = await createInterview(token, {
        category,
        difficulty,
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

  const isAiUsage = category === "AI_USAGE";
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <Button variant="ghost" className="w-fit gap-2" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" />
        Change category
      </Button>

      <Card className="border-border bg-card p-6">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <Badge variant="outline" className="mb-3 rounded-sm">
              {INTERVIEW_CATEGORY_LABELS[category]}
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {isAiUsage
                ? "Show how you work with AI."
                : "Measure interview-ready English."}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {isAiUsage
                ? "You will receive a scenario, write the prompts and guidance you would give an AI assistant, then receive a scorecard on clarity, context, iteration, and validation."
                : "You will answer a concise English MCQ section focused on professional technical communication. The scorecard includes a CEFR estimate."}
            </p>
          </div>
          {isAiUsage ? (
            <Bot className="h-8 w-8 text-muted-foreground" />
          ) : (
            <Languages className="h-8 w-8 text-muted-foreground" />
          )}
        </div>

        <DifficultyGrid
          difficulty={difficulty}
          suggestion={suggestion}
          onSelect={setDifficulty}
        />

        {error && (
          <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {isAiUsage
              ? "No voice room. This assessment is typed and evidence-based."
              : "This first version uses MCQ-backed evaluation; spoken evidence can be combined when available."}
          </p>
          <Button
            size="lg"
            className="gap-2"
            disabled={!difficulty || submitting}
            onClick={handleStart}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            {submitting ? "Opening..." : "Start assessment"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen 2c — HR setup
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Setup screen for a standalone HR / behavioural interview.
 *
 * Collects only seniority and session length — an HR interview probes
 * behavioural competencies, so there is no tech track, tech-stack or
 * job-description input. Like the Technical flow it ends in a plan
 * preview (the "plan" is a set of behavioural themes) before the live
 * voice session. Spoken language comes from the candidate's profile.
 */
function HrSetupScreen({
  suggestion,
  onBack,
  onPreview,
}: {
  suggestion: DifficultySuggestion | null;
  onBack: () => void;
  onPreview: (preview: PreviewState) => void;
}) {
  const { getToken } = useAuth();

  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [timeBudget, setTimeBudget] = useState<15 | 30 | 45>(30);
  const [customInstructions, setCustomInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-select the AI-suggested difficulty until the candidate picks one.
  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);

  const canSubmit = difficulty !== null && !submitting;

  /**
   * Create the HR interview row, generate the behavioural-theme plan, then
   * hand the result up so the shared preview screen can render it. A plan
   * failure still surfaces the preview (with a "start anyway" path) so a
   * Gemini outage doesn't block the session.
   */
  const handleGeneratePlan = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const interviewId = await createInterview(token, {
        category: "HR",
        difficulty,
        ...(customInstructions.trim()
          ? { customInstructions: customInstructions.trim() }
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

      onPreview({
        interviewId,
        plan,
        planError,
        category: "HR",
        difficulty,
        timeBudget,
      });
      setSubmitting(false);
    } catch (err) {
      setError(
        isInsufficientCreditsError(err)
          ? "You're out of credits. Redeem a coupon on the Billing page to continue."
          : err instanceof Error
            ? err.message
            : "Something went wrong",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-5xl">
        <SetupHeader label="Choose a different category" onBack={onBack} />

        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-fuchsia-500/40 text-fuchsia-300"
          >
            <MessagesSquare className="mr-1.5 h-3 w-3" />
            HR interview
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Set up your behavioural interview.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            A voice interview about how you work — collaboration, ownership,
            handling ambiguity and conflict. Pick the seniority bar and length;
            we&apos;ll outline the behavioural themes for you to review first.
          </p>
        </div>

        {/* 1 — Seniority */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              1. Seniority
            </h2>
            {difficulty && (
              <span className="text-xs text-muted-foreground">
                {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            Calibrates how much scope and ownership the interviewer expects in
            your stories.
          </p>
          <DifficultyGrid
            difficulty={difficulty}
            suggestion={suggestion}
            onSelect={setDifficulty}
          />
        </section>

        {/* 2 — Session length */}
        <section className="mb-10">
          <h2 className="mb-4 flex items-center gap-1 text-lg font-medium text-foreground">
            2. Session length
            <InfoHint content="How long the interview runs. Shorter sessions cover fewer themes at a faster pace; longer ones go deeper with follow-ups. The AI plans how many stories to dig into based on the time you pick." />
          </h2>
          <div className="flex flex-wrap gap-2">
            {([15, 30, 45] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setTimeBudget(mins)}
                className={cn(
                  "rounded-lg border px-4 py-2 text-sm font-medium transition",
                  timeBudget === mins
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border",
                )}
              >
                {mins} min
                <span className="ml-1.5 text-[10px] text-muted-foreground">
                  {mins === 15
                    ? "speed run"
                    : mins === 30
                      ? "standard"
                      : "deep dive"}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              3. Interview instructions{" "}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                · optional
              </span>
            </h2>
            {customInstructions.trim().length > 0 && (
              <span className="text-xs text-muted-foreground">
                {customInstructions.trim().length} chars
              </span>
            )}
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Choose the behaviours, situations, or probing style for this room.
          </p>
          <textarea
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            placeholder="Example: Focus on stakeholder conflict and leadership under ambiguity. Require one concrete STAR example per theme."
            maxLength={3000}
            rows={5}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-border"
          />
        </section>

        {/* CTA */}
        <Card className="border-border bg-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Next: AI outlines your behavioural themes
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                HR ·{" "}
                {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"} ·{" "}
                {timeBudget} min
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                You&apos;ll see the themes + can regenerate before the live
                session starts.
              </p>
              {error && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="gap-2"
              onClick={handleGeneratePlan}
              disabled={!canSubmit}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}
              {submitting ? "Generating plan…" : "Generate plan"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen 3 — Plan preview (Technical + HR)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Plan-preview screen, shown after "Generate plan" and before the live
 * session. The candidate sees the dynamic outline Gemini produced and can
 * regenerate, adjust, or start. A failed plan blocks room entry because the
 * live agent must not connect without the prepared CV/context contract.
 */
function PlanPreview({
  category,
  difficulty,
  timeBudget,
  plan,
  planError,
  regenerating,
  onRegenerate,
  onAdjust,
  onStart,
}: {
  category: InterviewCategory;
  difficulty: InterviewDifficulty | null;
  timeBudget: number;
  plan: GeneratedInterviewPlan | null;
  planError: string | null;
  regenerating: boolean;
  onRegenerate: () => void;
  onAdjust: () => void;
  onStart: () => void;
}) {
  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={onAdjust}
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Adjust settings
        </button>

        <div className="mb-8">
          <Badge
            variant="outline"
            className="mb-4 border-border text-muted-foreground"
          >
            <ListChecks className="mr-1.5 h-3 w-3" />
            Generated outline
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Here&apos;s what we&apos;ll cover.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {INTERVIEW_CATEGORY_LABELS[category]} ·{" "}
            {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"} ·{" "}
            {timeBudget} min
          </p>
        </div>

        {planError && (
          <div className="mb-6 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
            <p className="font-medium">Plan generation failed</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300/80">
              {planError}. Retry generation before starting the interview.
            </p>
          </div>
        )}

        {plan && (
          <>
            <div className="mb-4 border-l-2 border-primary bg-primary/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                CV and role alignment ·{" "}
                {plan.alignment.status.replaceAll("_", " ")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">
                {plan.alignment.summary}
              </p>
              {plan.alignment.gaps.length > 0 && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  To verify: {plan.alignment.gaps.join(" · ")}
                </p>
              )}
            </div>

            <Card className="mb-4 border-border bg-card p-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Why this outline
              </p>
              <p className="text-sm leading-relaxed text-foreground">
                {plan.rationale}
              </p>
            </Card>

            <ol className="mb-6 flex flex-col gap-2">
              {plan.subareas.map((s, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-border bg-card p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-foreground">
                        {s.title}
                      </h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                        {s.focus}
                      </p>
                      <p className="mt-3 text-sm font-medium leading-relaxed text-foreground">
                        {s.primaryQuestion}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mb-6 text-xs text-muted-foreground">
              {plan.subareas.length} subareas · up to{" "}
              {plan.maxFollowupsPerSubarea} follow-up
              {plan.maxFollowupsPerSubarea > 1 ? "s" : ""} per subarea
            </p>
          </>
        )}

        {!plan && !planError && (
          <div className="mb-6 flex items-center justify-center gap-3 rounded-lg border border-border bg-card p-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              Generating outline…
            </span>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={onRegenerate}
              disabled={regenerating}
              className="gap-2"
            >
              {regenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}
              {regenerating ? "Regenerating…" : "Regenerate"}
            </Button>
            <Button variant="ghost" onClick={onAdjust}>
              Adjust settings
            </Button>
          </div>
          <Button
            size="lg"
            onClick={onStart}
            className="gap-2"
            disabled={!plan || regenerating}
          >
            <ArrowRight className="h-4 w-4" />
            Start interview
          </Button>
        </div>
      </div>
    </div>
  );
}
