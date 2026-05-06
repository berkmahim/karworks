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
  createInterview,
  fetchUserProfile,
  fetchSuggestedDifficulty,
  COMING_SOON_CATEGORIES,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  type DifficultySuggestion,
  type Discipline,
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
      "Deep technical interview — discipline, specialization, the works. CV-aware probes.",
    Icon: Wrench,
    accent:
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-300",
  },
  {
    category: "LIVE_CODING",
    blurb:
      "Pair on a real coding problem with the AI. Talk through trade-offs while you build.",
    Icon: Code2,
    accent:
      "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
  {
    category: "HR",
    blurb:
      "Behavioural and culture-fit interview. Storytelling, motivation, ways of working.",
    Icon: MessagesSquare,
    accent:
      "from-fuchsia-500/20 to-pink-500/10 border-fuchsia-500/40 text-fuchsia-300",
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
  {
    discipline: "SYSTEM_DESIGN",
    blurb:
      "Staff-level architecture and trade-offs — scaling, consistency, failure modes.",
    Icon: Network,
    accent:
      "from-violet-500/20 to-indigo-500/10 border-violet-500/40 text-violet-300",
  },
];

interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
  accent: string;
}

const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "BEGINNER",
    blurb:
      "Warm-up patterns and definitions. Forgiving probes, lots of guidance.",
    Icon: Briefcase,
    accent: "border-emerald-500/40 text-emerald-300",
  },
  {
    level: "INTERMEDIATE",
    blurb:
      "Mid-level engineer bar. Real questions, expects reasoning + trade-offs.",
    Icon: Building2,
    accent: "border-amber-500/40 text-amber-300",
  },
  {
    level: "ADVANCED",
    blurb:
      "Senior/Staff bar. Hard probes, system design, no hand-holding.",
    Icon: Target,
    accent: "border-rose-500/40 text-rose-300",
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

  const isTechnical = category === "TECHNICAL";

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
    // backend has nothing to filter on and gives a generic INTERMEDIATE.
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

  // Submission requires a category, a difficulty, and — only for TECHNICAL —
  // the discipline + specialization. Live-coding and HR rows leave those
  // null end-to-end (DB column is nullable, DTO ValidateIf skips them).
  const canSubmit =
    category !== null &&
    difficulty !== null &&
    (isTechnical ? discipline !== null && specialization !== null : true) &&
    !submitting;

  const handleStart = async () => {
    if (!category || !difficulty) return;
    if (isTechnical && (!discipline || !specialization)) return;
    setError(null);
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

      const id = await createInterview(token, {
        category,
        // Only thread discipline/specialization through for TECHNICAL — the
        // backend would null them out anyway, but it's clearer to keep the
        // payload honest about what the user actually picked.
        ...(isTechnical && discipline && specialization
          ? { discipline, specialization }
          : {}),
        difficulty,
        ...overrides,
      });
      router.push(`/interview/${id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      setSubmitting(false);
    }
  };

  const specializationsForDiscipline = discipline
    ? SPECIALIZATIONS_BY_DISCIPLINE[discipline]
    : [];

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
            Pick your battleground.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
            Pick a category first. For technical interviews, drill down to the
            discipline and the specific tech you want to be grilled on.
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

        {/* ── Step 1 — Discipline (TECHNICAL only) ─────────────────────── */}
        {isTechnical && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                2. Choose a discipline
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

        {/* ── Step 2 — Specialization (TECHNICAL only) ─────────────────── */}
        {isTechnical && discipline && (
          <section className="mb-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-medium text-slate-200">
                3. Pick a specialization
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

        {/* ── Step 3 — Difficulty ─────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              {isTechnical ? "4." : "2."} Pick a difficulty
            </h2>
            {difficulty && (
              <span className="text-xs text-slate-500">
                Selected: {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>

          {/* Adaptive-difficulty hint — only when we have history to lean on */}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon, accent }) => {
              const selected = difficulty === level;
              const isSuggested = suggestion?.suggested === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={cn(
                    "group relative rounded-xl border bg-slate-900 p-4 text-left transition",
                    "border-slate-800 hover:border-slate-700",
                    selected && [
                      "ring-2 ring-offset-2 ring-offset-slate-950",
                      accent,
                      "ring-current",
                    ],
                  )}
                >
                  {isSuggested && !selected && (
                    <span className="absolute right-3 top-3 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
                      Suggested
                    </span>
                  )}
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
                    {INTERVIEW_DIFFICULTY_LABELS[level]}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {blurb}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Step 4 — Customize ──────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              {isTechnical ? "5." : "3."} Customize for this interview
            </h2>
            <span className="text-xs text-slate-500">
              <SlidersHorizontal className="mr-1 inline h-3 w-3" />
              Optional — pre-filled from your profile
            </span>
          </div>
          <Card className="border-slate-800 bg-slate-900/60 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="target-role" className="text-slate-300">
                  Target role
                </Label>
                <Input
                  id="target-role"
                  placeholder="e.g. Senior Frontend Engineer"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="border-slate-800 bg-slate-950 text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seniority" className="text-slate-300">
                  Seniority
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
                <p className="text-xs text-slate-500">
                  Comma-separated. The interviewer will weight questions toward
                  these technologies.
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
              </div>
            </div>
          </Card>
        </section>

        {/* ── Confirm ───────────────────────────────────────────────────── */}
        <Card className="border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                You&apos;re about to start
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-100">
                {category
                  ? isTechnical
                    ? discipline
                      ? DISCIPLINE_LABELS[discipline]
                      : "—"
                    : INTERVIEW_CATEGORY_LABELS[category]
                  : "—"}
                {isTechnical && specialization ? (
                  <>
                    {" · "}
                    <span className="text-slate-300">
                      {SPECIALIZATION_LABELS[specialization]}
                    </span>
                  </>
                ) : null}
                {" · "}
                {difficulty
                  ? INTERVIEW_DIFFICULTY_LABELS[difficulty]
                  : "—"}
              </p>
              {error && (
                <p className="mt-2 text-xs text-red-400">{error}</p>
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
              {submitting ? "Starting…" : "Start interview"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
