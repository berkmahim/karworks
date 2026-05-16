"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser, useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  GraduationCap,
  Layers,
  Loader2,
  MessagesSquare,
  Sparkles,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { getUserRole } from "@/lib/user";
import {
  createSequentialInterview,
  INTERVIEW_DIFFICULTY_LABELS,
  type InterviewDifficulty,
} from "@/lib/api";

/**
 * `/interview/sequential/new` — setup page for the HR → Technical →
 * Coding sequential flow.
 *
 * Three required things to collect:
 *   1. Job description (recommended — sharpens all three stages)
 *   2. Seniority (drives the bar for every stage)
 *
 * After submit we POST one request that creates the parent + three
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
    accent: "border-emerald-500/40 text-emerald-300",
    badge: "AI voice",
  },
  {
    title: "Live Coding",
    blurb:
      "Write and run code in the browser. The system picks a problem from the curated bank matching the same seniority bar.",
    Icon: Sparkles,
    accent: "border-violet-500/40 text-violet-300",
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
    accent: "border-emerald-500/40 text-emerald-300",
  },
  {
    level: "MID",
    blurb: "2-5 years — production stories, tradeoffs.",
    Icon: Building2,
    accent: "border-amber-500/40 text-amber-300",
  },
  {
    level: "SENIOR",
    blurb: "5+ years — system design, edge cases.",
    Icon: Target,
    accent: "border-rose-500/40 text-rose-300",
  },
  {
    level: "STAFF",
    blurb: "Cross-team scope — architecture, influence.",
    Icon: Sparkles,
    accent: "border-violet-500/40 text-violet-300",
  },
];

export default function NewSequentialInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [jobDescription, setJobDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // RBAC — recruiters can't take interviews
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  const canSubmit = difficulty !== null && !submitting;

  const handleStart = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const trimmedJd = jobDescription.trim();
      const created = await createSequentialInterview(token, {
        difficulty,
        ...(trimmedJd ? { targetJobDescription: trimmedJd } : {}),
      });
      router.push(`/interview/sequential/${created.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        {/* Headline */}
        <div className="mb-10">
          <Badge
            variant="outline"
            className="mb-4 border-slate-700 text-slate-400"
          >
            <Layers className="mr-1.5 h-3 w-3" />
            Full interview pipeline
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Run a complete interview pipeline.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
            HR → Technical → Live Coding, all in order. The AI handles every
            stage; you only pick the role and seniority once.
          </p>
        </div>

        {/* Stage preview cards — purely informational, not interactive */}
        <section className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STAGES_PREVIEW.map(({ title, blurb, Icon, accent, badge }, i) => (
            <Card
              key={title}
              className="relative overflow-hidden border-slate-800 bg-slate-900/60 p-4"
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
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[9px] uppercase tracking-wider text-slate-400">
                  {badge}
                </span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Stage {i + 1}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100">
                {title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {blurb}
              </p>
            </Card>
          ))}
        </section>

        {/* Step 1 — Seniority */}
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              1. Seniority
            </h2>
            {difficulty && (
              <span className="text-xs text-slate-500">
                {INTERVIEW_DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <p className="mb-4 text-xs text-slate-400">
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
                    "group relative rounded-xl border bg-slate-900 p-3 text-left transition",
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
        </section>

        {/* Step 2 — JD */}
        <section className="mb-10">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-slate-200">
              2. Job description{" "}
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
          <p className="mb-3 text-xs text-slate-400">
            Paste the JD you're preparing for. Every stage uses this — the
            technical agent biases its probing toward the role's skills, and
            the coding stage picks a problem that matches.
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
            className="w-full resize-y rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-700"
          />
        </section>

        {/* Submit */}
        <Card className="border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                You're about to start a full pipeline
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-100">
                HR · Technical · Coding ·{" "}
                {difficulty
                  ? INTERVIEW_DIFFICULTY_LABELS[difficulty]
                  : "—"}
              </p>
              {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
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
