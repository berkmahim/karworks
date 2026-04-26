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
  Code2,
  Coffee,
  Cpu,
  Layers,
  Loader2,
  Server,
  SlidersHorizontal,
  Sparkles,
  Target,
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
  INTERVIEW_DIFFICULTY_LABELS,
  INTERVIEW_TOPIC_LABELS,
  type InterviewDifficulty,
  type InterviewTopic,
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

interface TopicOption {
  topic: InterviewTopic;
  blurb: string;
  Icon: typeof Code2;
  accent: string;
}

const TOPIC_OPTIONS: TopicOption[] = [
  {
    topic: "REACT",
    blurb: "Hooks, hydration, RSC, performance — modern React under pressure.",
    Icon: Sparkles,
    accent:
      "from-sky-500/20 to-cyan-500/10 border-sky-500/40 text-sky-300",
  },
  {
    topic: "JAVASCRIPT",
    blurb: "The language itself. Closures, event loop, prototypes, edge cases.",
    Icon: Code2,
    accent:
      "from-amber-500/20 to-yellow-500/10 border-amber-500/40 text-amber-300",
  },
  {
    topic: "FRONTEND",
    blurb: "Architecture, accessibility, performance, build tooling, UX.",
    Icon: Layers,
    accent:
      "from-fuchsia-500/20 to-pink-500/10 border-fuchsia-500/40 text-fuchsia-300",
  },
  {
    topic: "BACKEND",
    blurb: "APIs, databases, caching, queues, reliability — server-side depth.",
    Icon: Server,
    accent:
      "from-emerald-500/20 to-green-500/10 border-emerald-500/40 text-emerald-300",
  },
  {
    topic: "ARCHITECTURE",
    blurb: "System design at staff level. Trade-offs, scaling, failure modes.",
    Icon: Cpu,
    accent:
      "from-violet-500/20 to-indigo-500/10 border-violet-500/40 text-violet-300",
  },
  {
    topic: "JAVA_BACKEND",
    blurb: "JVM, Spring, concurrency, garbage collection, JPA pitfalls.",
    Icon: Coffee,
    accent:
      "from-orange-500/20 to-red-500/10 border-orange-500/40 text-orange-300",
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
 * The candidate picks a topic + difficulty, the page POSTs to /interviews,
 * and forwards them to /interview/[id] where the live ElevenLabs session
 * picks up `topic` and `difficulty` as dynamic variables.
 */
export default function NewInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const [topic, setTopic] = useState<InterviewTopic | null>(null);
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  // Parse the comma-separated input into the array shape the backend expects,
  // trimming and dropping empties. Memoised so the diff against the profile
  // baseline is cheap and consistent across handleStart + the preview line.
  const techStack = useMemo(
    () =>
      techStackInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [techStackInput],
  );

  const canSubmit = topic !== null && difficulty !== null && !submitting;

  const handleStart = async () => {
    if (!topic || !difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      // Diff the form values against the profile baseline. Only fields the
      // candidate actually edited become per-interview overrides — fields
      // that match the profile stay null in the DB and continue to fall
      // through to the profile at runtime.
      const profileTechStack = (profile?.techStack ?? []).join(", ").trim();
      const enteredTechStack = techStack.join(", ").trim();

      const overrides: {
        targetRoleOverride?: string;
        seniorityOverride?: string;
        techStackOverride?: string[];
        languageOverride?: string;
      } = {};
      if (targetRole.trim() && targetRole.trim() !== (profile?.targetRole ?? "").trim()) {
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
        topic,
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
            The AI will tailor every question to the topic and difficulty
            you choose, cross-referenced against your CV.
          </p>
        </div>

        {/* ── Topic ─────────────────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              1. Choose a topic
            </h2>
            {topic && (
              <span className="text-xs text-slate-500">
                Selected: {INTERVIEW_TOPIC_LABELS[topic]}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOPIC_OPTIONS.map(({ topic: t, blurb, Icon, accent }) => {
              const selected = topic === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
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
                    {INTERVIEW_TOPIC_LABELS[t]}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {blurb}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Difficulty ────────────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              2. Pick a difficulty
            </h2>
            {difficulty && (
              <span className="text-xs text-slate-500">
                Selected: {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon, accent }) => {
              const selected = difficulty === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={cn(
                    "group rounded-xl border bg-slate-900 p-4 text-left transition",
                    "border-slate-800 hover:border-slate-700",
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

        {/* ── Customize ─────────────────────────────────────────────────── */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              3. Customize for this interview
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
                {topic ? INTERVIEW_TOPIC_LABELS[topic] : "—"} ·{" "}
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
