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
  GraduationCap,
  Languages,
  Layers,
  Loader2,
  MessagesSquare,
  SlidersHorizontal,
  ListChecks,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  CODING_LANGUAGE_LABELS,
  createSequentialInterview,
  DISCIPLINE_LABELS,
  fetchUserProfile,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type CodingLanguage,
  type Discipline,
  type InterviewDifficulty,
  type Specialization,
} from "@/lib/api";

/**
 * `/interview/sequential/new` — setup page for the full interview pipeline.
 *
 * Three required things to collect:
 *   1. Job description (recommended — sharpens every configured stage)
 *   2. Seniority (drives the bar for every stage)
 *
 * After submit we POST one request that creates the parent + child
 * child Interview rows in a single transaction, then redirect to the
 * overview page where the candidate picks which stage to start with.
 *
 * Deliberately simpler than `/interview/new`: no category / discipline
 * / specialization pickers, no advanced overrides. The sequential is
 * meant to be a "guided tour" — fewer decisions, more momentum. Power
 * users who want fine-grained control can still use the standalone
 * picker.
 */

const STAGES_PREVIEW = [
  {
    title: "HR / Behavioural",
    blurb:
      "Voice interview about how you work — collaboration, ownership, handling conflict and ambiguity. STAR-style behavioural questions.",
    Icon: MessagesSquare,
    accent: "border-fuchsia-500/40 text-fuchsia-300",
    badge: "AI voice",
  },
  {
    title: "Technical Interview",
    blurb:
      "30-minute voice interview tailored to your CV + JD. The AI agent asks domain questions calibrated to your seniority.",
    Icon: Wrench,
    accent: "border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
    badge: "AI voice",
  },
  {
    title: "AI Usage",
    blurb:
      "Typed scenario that measures prompt framing, context quality, validation, and judgment when using AI tools.",
    Icon: Bot,
    accent: "border-border text-muted-foreground",
    badge: "Typed",
  },
  {
    title: "English Proficiency",
    blurb:
      "Technical-English check covering comprehension, workplace phrasing, grammar, and concise explanations.",
    Icon: Languages,
    accent: "border-border text-muted-foreground",
    badge: "MCQ",
  },
  {
    title: "Live Coding",
    blurb:
      "Write and run code in the browser. The system picks a problem from the curated bank matching the same seniority bar.",
    Icon: ListChecks,
    accent: "border-border text-muted-foreground",
    badge: "Hands-on",
  },
] as const;

interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
  accent: string;
}

// Same 5-level industry ladder used everywhere else. Reusing the labels
// from lib/api so renames touch one place.
const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "INTERN",
    blurb: "Final-year student or first internship.",
    Icon: GraduationCap,
    accent: "border-sky-500/40 text-sky-300",
  },
  {
    level: "JUNIOR",
    blurb: "0-2 years professional.",
    Icon: Briefcase,
    accent: "border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  },
  {
    level: "MID",
    blurb: "2-5 years — production stories, tradeoffs.",
    Icon: Building2,
    accent: "border-amber-500/40 text-amber-700 dark:text-amber-300",
  },
  {
    level: "SENIOR",
    blurb: "5+ years — architecture, edge cases.",
    Icon: Target,
    accent: "border-rose-500/40 text-rose-300",
  },
  {
    level: "STAFF",
    blurb: "Cross-team scope — architecture, influence.",
    Icon: ListChecks,
    accent: "border-border text-muted-foreground",
  },
];

// Spoken languages the voice agent can run a stage in. The chosen value
// becomes `languageOverride` on the HR + Technical child Interview rows.
const LANGUAGE_OPTIONS = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;

// Programming languages the coding stage's editor can open in. Matches
// the 3-language harness support (see CodingLanguage in lib/api).
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];

// Disciplines surfaced inside the Advanced disclosure. Order matches
// the standalone Technical setup screen for consistency.
const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
];

export default function NewSequentialInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [jobDescription, setJobDescription] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  // Spoken language for the voice stages (HR + Technical). Pre-filled
  // from the candidate's profile and sent to the backend as
  // `languageOverride` only when it differs from the profile default,
  // so the per-pipeline override stays meaningful.
  const [language, setLanguage] = useState("");
  const [profileLanguage, setProfileLanguage] = useState<string | null>(null);
  // Preferred programming language for the coding stage. Persisted on
  // the parent SequentialInterview row so the overview page can pass it
  // through to the coding room.
  const [codingLanguage, setCodingLanguage] =
    useState<CodingLanguage>("javascript");
  // Optional Technical-stage track hints. The pipeline-setup keeps
  // these behind an "Advanced" disclosure — the dynamic plan generator
  // infers topics from the CV + JD in the common case, but a power
  // user might want to force a specific track (e.g. JD is full-stack
  // but the candidate wants to drill backend).
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [specialization, setSpecialization] = useState<Specialization | null>(
    null,
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // RBAC — recruiters can't take interviews
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  // Pre-fill the spoken-language picker from the candidate's profile.
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const profile = await fetchUserProfile(user.id, token);
      if (cancelled || !profile) return;
      const fromProfile = profile.interviewLanguage ?? "English";
      setProfileLanguage(fromProfile);
      setLanguage(fromProfile);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);

  const canSubmit = difficulty !== null && !submitting;

  const handleStart = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const trimmedJd = jobDescription.trim();
      // Only send `languageOverride` when it differs from the profile
      // default — otherwise let the agent fall back to the profile value
      // (sending an identical override would still work, but null keeps
      // the data tidier).
      const languageOverride =
        language.trim() && language.trim() !== (profileLanguage ?? "").trim()
          ? language.trim()
          : undefined;
      const created = await createSequentialInterview(token, {
        difficulty,
        codingLanguage,
        ...(languageOverride ? { languageOverride } : {}),
        ...(trimmedJd ? { targetJobDescription: trimmedJd } : {}),
        ...(customInstructions.trim()
          ? { customInstructions: customInstructions.trim() }
          : {}),
        // Discipline + specialization are technical-stage power-user
        // hints. Only send when BOTH are chosen — a discipline without
        // a specialization is the same as no hint to the plan
        // generator and confuses the prompt.
        ...(discipline && specialization ? { discipline, specialization } : {}),
      });
      router.push(`/interview/sequential/${created.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        {/* Headline */}
        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-border text-muted-foreground"
          >
            <Layers className="mr-1.5 h-3 w-3" />
            Full interview pipeline
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Run a complete interview pipeline.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            HR → Technical → AI Usage → English → Live Coding, all in order. You
            only pick the role and seniority once.
          </p>
        </div>

        {/* Stage preview cards — purely informational, not interactive */}
        <section className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STAGES_PREVIEW.map(({ title, blurb, Icon, accent, badge }, i) => (
            <Card
              key={title}
              className="relative overflow-hidden border-border bg-card p-4"
            >
              <div className="mb-2 flex items-center justify-between">
                <div
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-lg border",
                    accent,
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                  {badge}
                </span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Stage {i + 1}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-foreground">
                {title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {blurb}
              </p>
            </Card>
          ))}
        </section>

        {/* Step 1 — Seniority */}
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
            Calibrates both the technical interview's depth and the coding
            problem we pick from the bank. All three stages share this bar.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon, accent }) => {
              const selected = difficulty === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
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
        </section>

        {/* Step 2 — JD */}
        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              2. Job description{" "}
              <span className="ml-1 text-xs font-normal text-emerald-600 dark:text-emerald-400">
                ★ recommended
              </span>
            </h2>
            {jobDescription.trim().length > 0 && (
              <span className="text-xs text-muted-foreground">
                {jobDescription.trim().length} chars
              </span>
            )}
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Paste the JD you're preparing for. Every stage uses this — the
            technical agent biases its probing toward the role's skills, and the
            coding stage picks a problem that matches.
          </p>
          <Label htmlFor="jd" className="sr-only">
            Job description
          </Label>
          <textarea
            id="jd"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Title, requirements, tech stack, day-to-day responsibilities. The more detail, the sharper the questions."
            maxLength={8000}
            rows={8}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-border"
          />
        </section>

        {/* Step 3 — custom instructions */}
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
            Set shared focus or probing preferences for the self-created stages.
          </p>
          <Label htmlFor="pipeline-instructions" className="sr-only">
            Interview instructions
          </Label>
          <textarea
            id="pipeline-instructions"
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            placeholder="Example: Prioritize leadership tradeoffs and require concrete evidence from my own work."
            maxLength={3000}
            rows={5}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-border"
          />
        </section>

        {/* Step 4 — Spoken language */}
        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">
              4. Spoken language
            </h2>
            {language && (
              <span className="text-xs text-muted-foreground">{language}</span>
            )}
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            The agent speaks and listens in this language for both voice stages
            (HR + Technical). Pre-filled from your profile.
          </p>
          <Label htmlFor="spoken-language" className="sr-only">
            Spoken language
          </Label>
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger
              id="spoken-language"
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
        </section>

        {/* Step 5 — Preferred coding language */}
        <section className="mb-10">
          <h2 className="mb-2 text-lg font-medium text-foreground">
            5. Preferred coding language
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Opens the editor in this language when you reach the coding stage.
            You can still switch languages inside the editor.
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

        {/* Advanced — pick a Technical-stage track explicitly. Mirrors the
            standalone Technical setup; behind a disclosure because the
            dynamic plan generator infers topics from JD + CV in 95% of
            cases. */}
        <section className="mb-10">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {showAdvanced ? "Hide" : "Show"} advanced settings
            <span className="text-xs text-muted-foreground">
              · force a specific track for the Technical stage
            </span>
          </button>

          {showAdvanced && (
            <div className="mt-5 flex flex-col gap-6">
              <div>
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
                <div className="flex flex-wrap gap-2">
                  {DISCIPLINES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDiscipline(d);
                        // Specialization belongs to a discipline; clearing
                        // it when the discipline flips avoids "React under
                        // Backend" combos.
                        if (d !== discipline) setSpecialization(null);
                      }}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                        discipline === d
                          ? "border-primary/60 bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-border",
                      )}
                    >
                      {DISCIPLINE_LABELS[d]}
                    </button>
                  ))}
                </div>
              </div>

              {discipline && (
                <div>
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
                    {SPECIALIZATIONS_BY_DISCIPLINE[discipline].map((spec) => {
                      const selected = specialization === spec;
                      const isGeneral = spec.startsWith("GENERAL_");
                      return (
                        <button
                          key={spec}
                          type="button"
                          onClick={() => setSpecialization(spec)}
                          className={cn(
                            "rounded-lg border bg-card p-3 text-left text-sm transition",
                            "border-border hover:border-border",
                            selected &&
                              "border-primary/60 bg-primary/10 ring-1 ring-primary/40",
                            isGeneral && !selected && "border-dashed",
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-foreground">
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

        {/* Submit */}
        <Card className="border-border bg-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                You're about to start a full pipeline
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                HR · Technical · AI Usage · English · Coding ·{" "}
                {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"}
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
              onClick={handleStart}
              disabled={!canSubmit}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {submitting ? "Starting…" : "Start pipeline"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
