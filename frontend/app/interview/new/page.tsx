"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser, useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Briefcase,
  Building2,
  Cloud,
  Code2,
  Database,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  MessagesSquare,
  Network,
  Server,
  Smartphone,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  createInterview,
  fetchUserProfile,
  fetchSuggestedDifficulty,
  generateInterviewPlan,
  COMING_SOON_CATEGORIES,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  INTERVIEW_DIFFICULTY_BLURBS,
  type DifficultySuggestion,
  type Discipline,
  type GeneratedInterviewPlan,
  type InterviewCategory,
  type InterviewDifficulty,
  type Specialization,
  type UserProfile,
} from "@/lib/api";

const SENIORITY_OPTIONS = [
  "Junior",
  "Mid",
  "Senior",
  "Staff",
  "Principal",
] as const;

const LANGUAGE_OPTIONS = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;

interface CategoryCard {
  category: InterviewCategory;
  blurb: string;
  Icon: typeof Layers;
  accent: string;
}

/**
 * Step 0 of the picker. The candidate picks the kind of interview first;
 * "Technical" runs the full discipline → specialization → difficulty flow
 * below. The other two are scaffolded but their content is not authored yet
 * and they render as "Coming soon" disabled cards (gated by
 * `COMING_SOON_CATEGORIES`).
 */
const CATEGORY_CARDS: CategoryCard[] = [
  {
    category: "TECHNICAL",
    blurb:
      "Tailored technical screen. The agent picks topics from your CV and the job description.",
    Icon: Wrench,
    accent:
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-300",
  },
  {
    category: "SYSTEM_DESIGN",
    blurb:
      "Whiteboard-style architecture interview. Scaling, trade-offs, failure modes.",
    Icon: Network,
    accent:
      "from-violet-500/20 to-indigo-500/10 border-violet-500/40 text-violet-300",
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
      "Pair on a real coding problem with the AI. Talk through trade-offs while you build.",
    Icon: Code2,
    accent:
      "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
];

interface DisciplineCard {
  discipline: Discipline;
  blurb: string;
  Icon: typeof Layers;
  accent: string;
}

/**
 * Step 1 of the picker. Each card is one broad area; clicking it expands
 * step 2 with the specializations that belong to it. The order here is the
 * order shown on the page.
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
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-300",
  },
  {
    discipline: "FULLSTACK",
    blurb:
      "End-to-end product engineering — data flow, auth, performance across the stack.",
    Icon: Sparkles,
    accent:
      "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
  {
    discipline: "MOBILE",
    blurb:
      "Native and cross-platform mobile — lifecycle, performance, release cycles.",
    Icon: Smartphone,
    accent:
      "from-amber-500/20 to-yellow-500/10 border-amber-500/40 text-amber-300",
  },
  {
    discipline: "DEVOPS",
    blurb:
      "Infrastructure, orchestration, CI/CD, observability and reliability.",
    Icon: Cloud,
    accent:
      "from-indigo-500/20 to-blue-500/10 border-indigo-500/40 text-indigo-300",
  },
  {
    discipline: "DATA",
    blurb:
      "Databases, pipelines, warehouses and applied ML — moving and modelling data.",
    Icon: Database,
    accent:
      "from-teal-500/20 to-cyan-500/10 border-teal-500/40 text-teal-300",
  },
];

// Note: SYSTEM_DESIGN used to live here as a Discipline card. It is now its
// own top-level InterviewCategory so it appears in CATEGORY_CARDS instead.
// The Discipline.SYSTEM_DESIGN enum value is kept for back-compat with
// existing rows but is no longer surfaced in the picker.

interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
  accent: string;
}

// 5-level industry seniority ladder. Replaces the old BEGINNER/
// INTERMEDIATE/ADVANCED triplet — hiring managers think in job levels, not
// academic ones, and the extra granularity at the top end (SENIOR vs STAFF)
// actually changes what a calibrated interviewer would ask.
const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "INTERN",
    blurb:
      "Final-year student or first internship — fundamentals only.",
    Icon: GraduationCap,
    accent: "border-sky-500/40 text-sky-300",
  },
  {
    level: "JUNIOR",
    blurb: "0-2 years professional — definitions and basic tradeoffs.",
    Icon: Briefcase,
    accent: "border-emerald-500/40 text-emerald-300",
  },
  {
    level: "MID",
    blurb:
      "2-5 years — production stories, real tradeoffs, debugging.",
    Icon: Building2,
    accent: "border-amber-500/40 text-amber-300",
  },
  {
    level: "SENIOR",
    blurb:
      "5+ years — system design, edge cases, code review judgement.",
    Icon: Target,
    accent: "border-rose-500/40 text-rose-300",
  },
  {
    level: "STAFF",
    blurb:
      "Cross-team scope — architecture, influence, deep specialisation.",
    Icon: Sparkles,
    accent: "border-violet-500/40 text-violet-300",
  },
];

/**
 * Pre-interview configuration picker.
 *
 * Step 0 picks the top-level category (Technical / Live Coding / HR). Only
 * Technical is fully wired up today — the others are flagged as "Coming
 * soon" via `COMING_SOON_CATEGORIES` and unselectable. When Technical is
 * picked, steps 1 & 2 (discipline → specialization) appear; otherwise they
 * are skipped. Step 3 picks the difficulty. Step 4 customises per-interview
 * overrides.
 */
export default function NewInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  // Two-mode picker: "configure" gathers inputs, "preview" shows the
  // generated plan with regenerate / start buttons. Inline state machine
  // keeps the URL stable + the back button intuitive.
  const [mode, setMode] = useState<"configure" | "preview">("configure");

  const [category, setCategory] = useState<InterviewCategory | null>(null);
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [specialization, setSpecialization] = useState<Specialization | null>(
    null,
  );
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The discipline/specialization picker is no longer required — the dynamic
  // plan generator infers the right topics from the JD + CV. We still let
  // power users pick a track explicitly via this disclosure for cases like
  // "JD is full-stack but I want to drill backend specifically".
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Job description (NEW — first-class input). Pasting a JD here is the
  // single highest-signal thing a candidate can do; the plan generator
  // biases topic selection toward what the role demands.
  const [jobDescription, setJobDescription] = useState("");
  // Target session length in minutes. Drives subarea count + follow-up cap
  // in the plan generator.
  const [timeBudget, setTimeBudget] = useState<15 | 30 | 45>(30);

  // Plan-preview state — populated after the candidate hits "Generate plan".
  const [interviewId, setInterviewId] = useState<string | null>(null);
  const [plan, setPlan] = useState<GeneratedInterviewPlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  const isTechnical = category === "TECHNICAL";
  /**
   * LIVE_CODING flows skip the plan-preview screen entirely (there's no
   * subarea outline to preview yet — we'll show the assigned problem on
   * the coding page itself). We also rename the primary CTA to "Start
   * coding" for this path so the button label matches the action.
   */
  const isLiveCoding = category === "LIVE_CODING";

  // Per-interview override fields. Pre-filled from the candidate's profile so
  // the form is never empty, but anything they edit here is sent to the
  // backend as an override (the profile itself stays untouched).
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [targetRole, setTargetRole] = useState("");
  const [seniority, setSeniority] = useState("");
  const [techStackInput, setTechStackInput] = useState("");
  const [language, setLanguage] = useState("");

  // RBAC — only CANDIDATEs can configure / start an interview
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  // Pre-fill the customize section from the candidate's stored profile so the
  // common case is one click. Per-interview overrides are computed at submit
  // by diffing the form against this baseline.
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const fetched = await fetchUserProfile(user.id, token);
      if (cancelled || !fetched) return;
      setProfile(fetched);
      setTargetRole(fetched.targetRole ?? "");
      setSeniority(fetched.experienceLevel ?? "");
      setTechStackInput((fetched.techStack ?? []).join(", "));
      setLanguage(fetched.interviewLanguage ?? "");
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);

  // Adaptive-difficulty hint — fetched whenever the candidate picks a track.
  // The picker UI uses the suggestion to pre-select the level when none is
  // chosen yet, and to render a "Suggested" badge on the right button.
  const [suggestion, setSuggestion] = useState<DifficultySuggestion | null>(
    null,
  );
  useEffect(() => {
    if (!isLoaded || !user) return;
    // Don't fetch a suggestion until we know the track — otherwise the
    // backend has nothing to filter on and gives a generic MID.
    if (isTechnical && (!discipline || !specialization)) {
      setSuggestion(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const result = await fetchSuggestedDifficulty(token, {
        discipline: discipline ?? undefined,
        specialization: specialization ?? undefined,
      });
      if (cancelled) return;
      setSuggestion(result);
      // Pre-select the suggestion if the candidate hasn't manually picked one
      // yet. Manual picks always win.
      if (result && difficulty === null) {
        setDifficulty(result.suggested);
      }
    })();
    return () => {
      cancelled = true;
    };
    // We intentionally exclude `difficulty` — re-fetching when the user
    // toggles a level would cause flicker. A track change is the only
    // signal that should re-fire this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, user, getToken, isTechnical, discipline, specialization]);

  // Parse the comma-separated input into the array shape the backend expects,
  // trimming and dropping empties.
  const techStack = useMemo(
    () =>
      techStackInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [techStackInput],
  );

  // The redesign drops the discipline/specialization requirement — the
  // dynamic plan generator infers topics from the JD + CV. Discipline /
  // specialization are now optional power-user hints behind the Advanced
  // disclosure. Required: category + difficulty. Recommended: JD or
  // profile target role.
  const canSubmit =
    category !== null &&
    difficulty !== null &&
    !COMING_SOON_CATEGORIES.has(category) &&
    !submitting;

  /**
   * "Generate plan" handler — replaces the old "Start interview" handler.
   *
   * Flow:
   *   1. Compute overrides (same diff as before).
   *   2. POST /interviews → get a row id.
   *   3. POST /interviews/:id/plan/generate → Gemini-tailored outline.
   *   4. Switch to preview mode and show subareas + rationale.
   *
   * If plan generation fails, we still keep the interview row (so the user
   * can hit "Skip preview, start anyway" and the agent will fall back to
   * the static specialization-keyed outline).
   */
  const handleGeneratePlan = async () => {
    if (!category || !difficulty) return;
    setError(null);
    setPlanError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      // Diff the form values against the profile baseline. Only fields the
      // candidate actually edited become per-interview overrides.
      const profileTechStack = (profile?.techStack ?? []).join(", ").trim();
      const enteredTechStack = techStack.join(", ").trim();

      const overrides: {
        targetRoleOverride?: string;
        seniorityOverride?: string;
        techStackOverride?: string[];
        languageOverride?: string;
      } = {};
      if (
        targetRole.trim() &&
        targetRole.trim() !== (profile?.targetRole ?? "").trim()
      ) {
        overrides.targetRoleOverride = targetRole.trim();
      }
      if (
        seniority.trim() &&
        seniority.trim() !== (profile?.experienceLevel ?? "").trim()
      ) {
        overrides.seniorityOverride = seniority.trim();
      }
      if (enteredTechStack && enteredTechStack !== profileTechStack) {
        overrides.techStackOverride = techStack;
      }
      if (
        language.trim() &&
        language.trim() !== (profile?.interviewLanguage ?? "").trim()
      ) {
        overrides.languageOverride = language.trim();
      }

      const trimmedJd = jobDescription.trim();
      const id = await createInterview(token, {
        category,
        // Discipline + specialization are optional now — only included
        // when the user actively chose them via the Advanced disclosure.
        ...(isTechnical && discipline && specialization
          ? { discipline, specialization }
          : {}),
        difficulty,
        ...overrides,
        ...(trimmedJd ? { targetJobDescription: trimmedJd } : {}),
      });
      setInterviewId(id);

      // ── LIVE_CODING fork ──
      // For coding sessions we don't generate a subarea outline — the
      // "plan" is the assigned problem(s). Auto-assign from the bank,
      // then route directly to the coding page. Phase B will replace
      // this with JD/CV-aware multi-problem selection from the plan
      // generator.
      if (isLiveCoding) {
        try {
          const { problemIds } = await autoAssignCodingProblems(id, token);
          if (problemIds.length === 0) {
            throw new Error(
              'The coding-problem bank is empty — seed it with: ' +
                'cd backend && npx ts-node prisma/seed-coding-problems.ts',
            );
          }
          // Route straight into the coding room with the first assigned
          // problem. Multi-problem flows will iterate one-at-a-time on
          // the coding page itself (Phase B).
          router.push(
            `/interview/${id}/coding?problemId=${encodeURIComponent(problemIds[0])}`,
          );
          return;
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Could not assign a problem';
          setError(msg);
          setSubmitting(false);
          return;
        }
      }

      // ── Plan-preview path (TECHNICAL / SYSTEM_DESIGN / HR) ──
      // Generate the dynamic plan. If this fails, we still go to the
      // preview screen — it'll show the error + a "Start anyway" button so
      // the user isn't blocked behind a Gemini outage.
      try {
        const generated = await generateInterviewPlan(id, timeBudget, token);
        setPlan(generated);
      } catch (planErr) {
        const msg =
          planErr instanceof Error ? planErr.message : "Plan generation failed";
        setPlanError(msg);
        setPlan(null);
      }

      setMode("preview");
      setSubmitting(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      setSubmitting(false);
    }
  };

  const handleRegeneratePlan = async () => {
    if (!interviewId) return;
    setPlanError(null);
    setRegenerating(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const generated = await generateInterviewPlan(
        interviewId,
        timeBudget,
        token,
      );
      setPlan(generated);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Plan regeneration failed";
      setPlanError(msg);
    } finally {
      setRegenerating(false);
    }
  };

  const handleStartInterview = () => {
    if (!interviewId) return;
    router.push(`/interview/${interviewId}`);
  };

  const handleAdjust = () => {
    // Stay on the page, drop back to configure mode. We deliberately keep
    // `interviewId` so the next "Generate plan" click can reuse the same
    // row (the regenerate endpoint replaces the prior plan).
    setMode("configure");
    setPlanError(null);
  };

  const specializationsForDiscipline = discipline
    ? SPECIALIZATIONS_BY_DISCIPLINE[discipline]
    : [];

  // Plan-preview mode is rendered as a separate component below — keeps
  // the configure path clean and lets us iterate on each independently.
  if (mode === "preview") {
    return (
      <PlanPreview
        category={category}
        difficulty={difficulty}
        timeBudget={timeBudget}
        plan={plan}
        planError={planError}
        regenerating={regenerating}
        onRegenerate={handleRegeneratePlan}
        onAdjust={handleAdjust}
        onStart={handleStartInterview}
        startDisabled={!interviewId}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <div className="mb-10">
          <Badge variant="outline" className="mb-4 border-slate-700 text-slate-400">
            <BrainCircuit className="mr-1.5 h-3 w-3" />
            New interview
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Set up your interview.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
            Pick the type, paste the job description (highly recommended), and
            we&apos;ll generate a tailored outline calibrated to your CV. You
            can review and regenerate before starting.
          </p>
        </div>

        {/* ── Step 0 — Category ─────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              1. Choose a category
            </h2>
            {category && (
              <span className="text-xs text-slate-500">
                Selected: {INTERVIEW_CATEGORY_LABELS[category]}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CATEGORY_CARDS.map(({ category: c, blurb, Icon, accent }) => {
              const selected = category === c;
              const comingSoon = COMING_SOON_CATEGORIES.has(c);
              return (
                <button
                  key={c}
                  type="button"
                  disabled={comingSoon}
                  aria-disabled={comingSoon}
                  onClick={() => {
                    if (comingSoon) return;
                    setCategory(c);
                    // Switching category invalidates downstream tech picks.
                    if (c !== category) {
                      setDiscipline(null);
                      setSpecialization(null);
                    }
                  }}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border bg-gradient-to-br p-4 text-left transition",
                    "border-slate-800 from-slate-900 to-slate-900",
                    !comingSoon && "hover:border-slate-700",
                    comingSoon && "cursor-not-allowed opacity-60",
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
                        : "border-slate-800 text-slate-400 group-hover:text-slate-200",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold text-slate-100">
                      {INTERVIEW_CATEGORY_LABELS[c]}
                    </span>
                    {comingSoon && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                        <Lock className="h-2.5 w-2.5" />
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {blurb}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Step 2 — Job description (NEW, highest-signal input) ───────── */}
        {category && (
          <section className="mb-10">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                2. Paste the job description{" "}
                <span className="ml-1 text-xs font-normal text-emerald-400">
                  ★ recommended
                </span>
              </h2>
              {jobDescription.trim().length > 0 && (
                <span className="text-xs text-slate-500">
                  {jobDescription.trim().length} chars
                </span>
              )}
            </div>
            <p className="mb-3 text-xs leading-relaxed text-slate-400">
              The single highest-signal thing you can do — when present, the
              agent picks topics that match what the role demands, not just
              what your CV emphasises. Skip if you&apos;re practising
              generally.
            </p>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the JD here. Title, requirements, tech stack, day-to-day responsibilities — the more, the sharper the questions."
              maxLength={8000}
              rows={8}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-700 resize-y"
            />
          </section>
        )}

        {/* ── Step 3 — Seniority + time budget ─────────────────────────────
             Moved BEFORE the optional advanced disclosure because every
             session needs them. */}
        {category && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                3. Seniority + session length
              </h2>
              {difficulty && (
                <span className="text-xs text-slate-500">
                  {INTERVIEW_DIFFICULTY_LABELS[difficulty]} · {timeBudget} min
                </span>
              )}
            </div>

            {suggestion && suggestion.basedOnCount > 0 && (
              <div className="mb-4 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  AI
                </span>
                <p className="text-xs leading-relaxed text-slate-300">
                  <span className="font-semibold text-slate-100">
                    Suggested: {INTERVIEW_DIFFICULTY_LABELS[suggestion.suggested]}.
                  </span>{" "}
                  {suggestion.reason}
                </p>
              </div>
            )}

            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon, accent }) => {
                const selected = difficulty === level;
                const isSuggested = suggestion?.suggested === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={cn(
                      "group relative rounded-xl border bg-slate-900 p-3 text-left transition",
                      "border-slate-800 hover:border-slate-700",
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
                          : "border-slate-800 text-slate-400 group-hover:text-slate-200",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-100">
                      {INTERVIEW_DIFFICULTY_LABELS[level]}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {blurb}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <Label className="text-xs text-slate-400 mb-2 block">
                Session length
              </Label>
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
                        : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700",
                    )}
                  >
                    {mins} min
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      {mins === 15
                        ? "speed run"
                        : mins === 30
                          ? "standard"
                          : "deep dive"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Step 4 (optional) — Advanced: pick discipline / specialization
             explicitly. Hidden by default — the dynamic plan generator
             infers the right topics from the JD + CV in 95% of cases. */}
        {category === "TECHNICAL" && (
          <section className="mb-10">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {showAdvanced ? "Hide" : "Show"} advanced settings
              <span className="text-xs text-slate-600">
                · pick a specific track instead of letting AI infer
              </span>
            </button>
          </section>
        )}

        {/* ── Old Step 1 — Discipline (TECHNICAL + advanced only) ─────────── */}
        {isTechnical && showAdvanced && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                Pick a discipline (optional)
              </h2>
              {discipline && (
                <span className="text-xs text-slate-500">
                  Selected: {DISCIPLINE_LABELS[discipline]}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {DISCIPLINE_CARDS.map(({ discipline: d, blurb, Icon, accent }) => {
                const selected = discipline === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDiscipline(d);
                      // Reset the step-2 selection if the discipline changes,
                      // so users can't end up with React under "Backend".
                      if (d !== discipline) setSpecialization(null);
                    }}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border bg-gradient-to-br p-4 text-left transition",
                      "border-slate-800 from-slate-900 to-slate-900 hover:border-slate-700",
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
                          : "border-slate-800 text-slate-400 group-hover:text-slate-200",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="text-base font-semibold text-slate-100">
                      {DISCIPLINE_LABELS[d]}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {blurb}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Old Step 2 — Specialization (TECHNICAL + advanced + discipline) ─ */}
        {isTechnical && showAdvanced && discipline && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                Pick a specialization (optional)
              </h2>
              {specialization && (
                <span className="text-xs text-slate-500">
                  Selected: {SPECIALIZATION_LABELS[specialization]}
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
                      "rounded-lg border bg-slate-900 p-3 text-left transition",
                      "border-slate-800 hover:border-slate-700",
                      selected &&
                        "border-primary/60 bg-primary/10 ring-1 ring-primary/40",
                      isGeneral && !selected && "border-dashed",
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-100">
                        {SPECIALIZATION_LABELS[spec]}
                      </span>
                      {isGeneral && (
                        <span className="text-[10px] uppercase tracking-wider text-slate-500">
                          generic
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Step 5 — Customize (collapsed by default look-and-feel) ────────
             The override fields here DO affect the live interview — each
             one is documented inline so the user knows exactly what it
             does. Renamed from "Customize" to "Adjustments" to make it
             clear it's about tweaking, not building. */}
        {category && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                4. Adjustments{" "}
                <span className="text-xs font-normal text-slate-500">
                  · pre-filled from your profile
                </span>
              </h2>
            </div>
            <Card className="border-slate-800 bg-slate-900/60 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="target-role" className="text-slate-300">
                    Target role override
                  </Label>
                  <Input
                    id="target-role"
                    placeholder="e.g. Senior Frontend Engineer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="border-slate-800 bg-slate-950 text-slate-100"
                  />
                  <p className="text-xs text-slate-500 leading-relaxed">
                    The agent calibrates depth + question framing against
                    this role. Pre-filled from your profile.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seniority" className="text-slate-300">
                    Seniority label override
                  </Label>
                  <Select value={seniority} onValueChange={setSeniority}>
                    <SelectTrigger
                      id="seniority"
                      className="border-slate-800 bg-slate-950 text-slate-100"
                    >
                      <SelectValue placeholder="Choose seniority" />
                    </SelectTrigger>
                    <SelectContent>
                      {SENIORITY_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Free-text label the agent sees alongside the seniority
                    tier above. Useful if &quot;Senior&quot; means something
                    specific at your target company.
                  </p>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="tech-stack" className="text-slate-300">
                    Tech stack focus
                  </Label>
                  <Input
                    id="tech-stack"
                    placeholder="React, TypeScript, Node.js (comma separated)"
                    value={techStackInput}
                    onChange={(e) => setTechStackInput(e.target.value)}
                    className="border-slate-800 bg-slate-950 text-slate-100"
                  />
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Comma-separated. The agent weights questions toward
                    these technologies and references them by name when
                    asking. Empty = use your profile&apos;s stack.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="language" className="text-slate-300">
                    Spoken language
                  </Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger
                      id="language"
                      className="border-slate-800 bg-slate-950 text-slate-100"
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
                  <p className="text-xs text-slate-500 leading-relaxed">
                    The agent will speak (and listen) in this language for
                    the entire session.
                  </p>
                </div>
              </div>
            </Card>
          </section>
        )}

        {/* ── Generate plan CTA ──────────────────────────────────────────── */}
        <Card className="border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                {isLiveCoding
                  ? "Next: pick up a problem and start coding"
                  : "Next: AI generates your tailored outline"}
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-100">
                {category
                  ? INTERVIEW_CATEGORY_LABELS[category]
                  : "—"}
                {" · "}
                {difficulty
                  ? INTERVIEW_DIFFICULTY_LABELS[difficulty]
                  : "—"}
                {!isLiveCoding && (
                  <>
                    {" · "}
                    {timeBudget} min
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isLiveCoding
                  ? "We'll assign a problem matching your seniority and drop you straight into the editor."
                  : "You'll see the plan + can regenerate before the live session starts."}
              </p>
              {error && (
                <p className="mt-2 text-xs text-red-400">{error}</p>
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
                <Sparkles className="h-4 w-4" />
              )}
              {submitting
                ? isLiveCoding
                  ? "Setting up…"
                  : "Generating plan…"
                : isLiveCoding
                  ? "Start coding"
                  : "Generate plan"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

/**
 * Plan preview screen — shown after the candidate hits "Generate plan" and
 * before the live session starts. The candidate sees the dynamic outline
 * Gemini produced, the rationale paragraph, and three actions:
 *   - Regenerate: re-call the generator (idempotent — replaces prior plan).
 *   - Adjust: drop back to the configure screen, keep the interview row.
 *   - Start: navigate to the live session page.
 *
 * If plan generation failed (Gemini outage), we still render the screen
 * with the error + a "Start anyway" path that uses the static fallback
 * outline so a transient API issue doesn't block the candidate.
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
  startDisabled,
}: {
  category: InterviewCategory | null;
  difficulty: InterviewDifficulty | null;
  timeBudget: number;
  plan: GeneratedInterviewPlan | null;
  planError: string | null;
  regenerating: boolean;
  onRegenerate: () => void;
  onAdjust: () => void;
  onStart: () => void;
  startDisabled: boolean;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={onAdjust}
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Adjust settings
        </button>

        <div className="mb-8">
          <Badge
            variant="outline"
            className="mb-4 border-slate-700 text-slate-400"
          >
            <Sparkles className="mr-1.5 h-3 w-3" />
            Generated outline
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Here&apos;s what we&apos;ll cover.
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {category ? INTERVIEW_CATEGORY_LABELS[category] : "—"} ·{" "}
            {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"} ·{" "}
            {timeBudget} min
          </p>
        </div>

        {planError && (
          <div className="mb-6 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
            <p className="font-medium">Plan generation failed</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-300/80">
              {planError}. You can still start the interview — the agent
              will use a generic outline calibrated to your settings.
            </p>
          </div>
        )}

        {plan && (
          <>
            <Card className="mb-4 border-slate-800 bg-slate-900/60 p-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Why this outline
              </p>
              <p className="text-sm leading-relaxed text-slate-200">
                {plan.rationale}
              </p>
            </Card>

            <ol className="mb-6 flex flex-col gap-2">
              {plan.subareas.map((s, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-slate-100">
                        {s.title}
                      </h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-400">
                        {s.focus}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mb-6 text-xs text-slate-500">
              {plan.subareas.length} subareas · up to{" "}
              {plan.maxFollowupsPerSubarea} follow-up
              {plan.maxFollowupsPerSubarea > 1 ? "s" : ""} per subarea
            </p>
          </>
        )}

        {!plan && !planError && (
          <div className="mb-6 flex items-center justify-center gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-12">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            <span className="text-sm text-slate-400">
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
                <Sparkles className="h-4 w-4" />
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
            disabled={startDisabled}
            className="gap-2"
          >
            <ArrowRight className="h-4 w-4" />
            Start interview
          </Button>
        </div>
      </div>
    </div>
  );
}
