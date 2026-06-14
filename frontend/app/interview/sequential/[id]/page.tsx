"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  CheckCircle2,
  Circle,
  Code2,
  Languages,
  Loader2,
  MessagesSquare,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  autoAssignCodingProblems,
  fetchSequentialInterview,
  INTERVIEW_DIFFICULTY_LABELS,
  type InterviewCategory,
  type SequentialInterviewSession,
  type SequentialStage,
} from "@/lib/api";

/**
 * `/interview/sequential/[id]` — overview page for an in-flight
 * sequential interview.
 *
 * Renders the configured stages as a vertical timeline. Each card shows:
 *   - The stage status (locked / available / in progress / completed)
 *   - The stage score when available
 *   - A Continue button when this is `nextStage`
 *
 * Polled-on-mount only — there's nothing to subscribe to. The
 * candidate navigates AWAY (to /interview/[id] or the relevant typed/coding room)
 * to actually progress; when they come back the next-stage hint is
 * recomputed by the backend. Cheap enough to just refetch.
 *
 * If the flow is COMPLETED we surface a "View results" CTA per stage
 * (pointing at the existing scorecards) plus the combined average.
 */
export default function SequentialOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const sequentialId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  const [session, setSession] = useState<SequentialInterviewSession | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) {
        setLoading(false);
        return;
      }
      const result = await fetchSequentialInterview(sequentialId, token);
      if (cancelled) return;
      if (!result) {
        setError(
          "We couldn't load this sequential interview. It may not exist or you might not own it.",
        );
        setLoading(false);
        return;
      }
      setSession(result);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, sequentialId, getToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 text-foreground">
        <div className="max-w-md text-center flex flex-col gap-4">
          <AlertTriangle className="h-10 w-10 text-amber-600 dark:text-amber-400 mx-auto" />
          <p className="text-sm text-muted-foreground">
            {error ?? "Sequential interview unavailable."}
          </p>
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Back to dashboard
          </Button>
        </div>
      </div>
    );
  }

  const isCompleted = session.status === "COMPLETED";
  const configuredStageCards = [
    session.stages.hr,
    session.stages.technical,
    session.stages.ai_usage,
    session.stages.english,
    session.stages.coding,
  ].filter((stage) => hasConfiguredStage(session.configuredStages, stage));

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </button>

        <div className="mb-8">
          <Badge
            variant="outline"
            className="mb-4 border-border text-muted-foreground"
          >
            Sequential pipeline ·{" "}
            {INTERVIEW_DIFFICULTY_LABELS[session.difficulty]}
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">
            {isCompleted ? "Pipeline complete." : "Your interview pipeline."}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isCompleted
              ? "You've finished every stage. Combined score below — click any stage to view its full scorecard."
              : "Complete each stage in order. The next stage is highlighted; you can take a break between them."}
          </p>
        </div>

        {/* Combined score — only meaningful once at least one stage scores */}
        {session.combinedScore !== null && (
          <CombinedScoreCard
            score={session.combinedScore}
            isCompleted={isCompleted}
          />
        )}

        {/* Configured stage cards */}
        <ol className="mt-6 flex flex-col gap-3">
          {configuredStageCards.map((stage, index) => (
            <StageCard
              key={stage.stage}
              stage={stage}
              stageIndex={index + 1}
              isNext={session.nextStage === stage.stage}
              sequentialId={session.id}
              codingLanguage={session.codingLanguage}
            />
          ))}
        </ol>

        {isCompleted && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              variant="outline"
              className="gap-2"
              onClick={() => router.push(`/reports/compare?a=${session.id}`)}
            >
              Compare with another pipeline
            </Button>
            <Button
              size="lg"
              className="gap-2"
              onClick={() => router.push("/reports/global")}
            >
              View career analysis
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function hasConfiguredStage(
  configuredStages: InterviewCategory[],
  stage: SequentialStage,
): boolean {
  if (stage.stage === "hr") return configuredStages.includes("HR");
  if (stage.stage === "technical")
    return configuredStages.includes("TECHNICAL");
  if (stage.stage === "ai_usage") return configuredStages.includes("AI_USAGE");
  if (stage.stage === "english")
    return configuredStages.includes("ENGLISH_PROFICIENCY");
  return configuredStages.includes("LIVE_CODING");
}

/**
 * Top-level summary card showing the combined score once at least one
 * stage has scored. Hidden when nothing has scored yet — we don't want
 * the candidate looking at a "0" while their first stage is in flight.
 */
function CombinedScoreCard({
  score,
  isCompleted,
}: {
  score: number;
  isCompleted: boolean;
}) {
  const tone =
    score >= 80
      ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/5"
      : score >= 60
        ? "text-amber-600 dark:text-amber-400 border-amber-500/40 bg-amber-500/5"
        : "text-rose-400 border-rose-500/40 bg-rose-500/5";
  return (
    <Card className={cn("p-5 flex items-center justify-between", tone)}>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {isCompleted ? "Combined pipeline score" : "Combined score so far"}
        </div>
        <div className={cn("mt-1 text-3xl font-bold tabular-nums", tone)}>
          {score}
          <span className="text-base font-normal text-muted-foreground">
            {" "}
            / 100
          </span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          Average of every stage that has produced a score.
        </div>
      </div>
      <Award className={cn("h-12 w-12 opacity-30", tone)} />
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

const STAGE_PRESENTATION: Record<
  SequentialStage["stage"],
  { title: string; subtitle: string; Icon: typeof Wrench }
> = {
  hr: {
    title: "HR / Behavioural",
    subtitle: "Culture-fit conversation",
    Icon: MessagesSquare,
  },
  technical: {
    title: "Technical Interview",
    subtitle: "AI-driven voice interview",
    Icon: Wrench,
  },
  ai_usage: {
    title: "AI Usage",
    subtitle: "Typed prompt-authoring assessment",
    Icon: Bot,
  },
  english: {
    title: "English Proficiency",
    subtitle: "Technical English check",
    Icon: Languages,
  },
  coding: {
    title: "Live Coding",
    subtitle: "Hands-on problem solving",
    Icon: Code2,
  },
};

/**
 * One row in the stage timeline. Status mapping:
 *   - score !== null → COMPLETED (green check, "View results" button)
 *   - isNext === true → CURRENT (blue ring, "Continue" button — primary)
 *   - otherwise → LOCKED (greyed out, no button)
 */
function StageCard({
  stage,
  stageIndex,
  isNext,
  sequentialId,
  codingLanguage,
}: {
  stage: SequentialStage;
  stageIndex: number;
  isNext: boolean;
  sequentialId: string;
  /**
   * Preferred coding language captured at pipeline setup. Passed through
   * to the coding room as `?lang=` so the editor opens in the language
   * the candidate chose. `null` falls back to the page's default (JS).
   */
  codingLanguage: string | null;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [advancing, setAdvancing] = useState(false);
  const presentation = STAGE_PRESENTATION[stage.stage];
  const Icon = presentation.Icon;
  // `&lang=` suffix for the coding room URL — empty when there's no
  // pipeline-level language preference.
  const langSuffix = codingLanguage ? `&lang=${codingLanguage}` : "";

  const isScored = stage.score !== null;
  const isLocked = !isNext && !isScored;

  const stateLabel = isScored ? "Completed" : isNext ? "Up next" : "Locked";

  const stateColor = isScored
    ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
    : isNext
      ? "text-primary border-primary/40 bg-primary/10"
      : "text-muted-foreground border-border";

  // Per-stage primary action.
  // Note: We deliberately keep the destination URLs hard-coded by stage
  // type rather than driven from a "where to start" field on the DTO —
  // those URLs are stable contracts, the routing knowledge belongs here
  // not in the backend.
  const handlePrimary = async () => {
    if (stage.stage === "hr" || stage.stage === "technical") {
      // Both HR and Technical are voice rooms. The room reads the
      // parent sequential context from the Interview row and routes
      // "End" actions back to /sequential.
      router.push(`/interview/${stage.interviewId}`);
      return;
    }
    if (stage.stage === "ai_usage") {
      router.push(
        `/interview/${stage.interviewId}/ai-usage?sequentialId=${sequentialId}`,
      );
      return;
    }
    if (stage.stage === "english") {
      router.push(`/interview/${stage.interviewId}`);
      return;
    }
    if (stage.stage === "coding") {
      // The coding page requires a ?problemId= query param. The
      // sequential create transaction doesn't auto-assign (keeping it
      // synchronous + fast), so we run the idempotent assign here just
      // in time. If the interview already has assignments,
      // autoAssignCodingProblems is a no-op and returns the existing
      // ids — so this is safe even when the user navigates here twice.
      setAdvancing(true);
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const { problemIds } = await autoAssignCodingProblems(
          stage.interviewId,
          token,
        );
        if (problemIds.length === 0) {
          throw new Error(
            "No coding problems available — seed the bank first.",
          );
        }
        router.push(
          `/interview/${stage.interviewId}/coding?problemId=${encodeURIComponent(problemIds[0])}&sequentialId=${sequentialId}${langSuffix}`,
        );
      } catch (err) {
        // Surface the error inline rather than navigating into a
        // broken state. Reset the button so the user can retry.
        // eslint-disable-next-line no-console
        console.error("Coding-stage assign failed:", err);
        setAdvancing(false);
      }
    }
  };

  const handleViewResults = async () => {
    if (
      stage.stage === "hr" ||
      stage.stage === "technical" ||
      stage.stage === "ai_usage" ||
      stage.stage === "english"
    ) {
      // Voice and typed stages all produce an InterviewEvaluation scorecard.
      router.push(`/interview/${stage.interviewId}/results`);
      return;
    }
    if (stage.stage === "coding") {
      // Route to the dedicated /coding/results scorecard (the editor
      // page is for taking the interview, not viewing it). We need the
      // problemId in the URL; autoAssignCodingProblems is idempotent
      // and returns the existing assignment for a completed stage, so
      // calling it again is safe + cheap.
      setAdvancing(true);
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const { problemIds } = await autoAssignCodingProblems(
          stage.interviewId,
          token,
        );
        if (problemIds.length === 0) {
          throw new Error("Coding stage has no assigned problem.");
        }
        router.push(
          `/interview/${stage.interviewId}/coding/results?problemId=${encodeURIComponent(problemIds[0])}&sequentialId=${sequentialId}`,
        );
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Coding view-results route failed:", err);
        setAdvancing(false);
      }
    }
  };

  return (
    <li
      className={cn(
        "rounded-sm border bg-card p-4 transition",
        isNext && "border-primary/50 ring-1 ring-primary/30",
        !isNext && !isScored && "border-border",
        isScored && "border-emerald-500/30",
      )}
    >
      <div className="flex items-start gap-4">
        {/* Status indicator + stage number */}
        <div className="flex flex-col items-center gap-1">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border",
              isScored
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : isNext
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground",
            )}
          >
            {isScored ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Icon className="h-5 w-5" />
            )}
          </div>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Stage {stageIndex}
          </span>
        </div>

        {/* Title + body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3
              className={cn(
                "text-base font-semibold",
                isLocked ? "text-muted-foreground" : "text-foreground",
              )}
            >
              {presentation.title}
            </h3>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider",
                stateColor,
              )}
            >
              {stateLabel}
            </span>
            {stage.score !== null && (
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {stage.score} / 100
              </span>
            )}
          </div>
          <p
            className={cn(
              "mt-0.5 text-xs leading-relaxed",
              isLocked ? "text-muted-foreground" : "text-muted-foreground",
            )}
          >
            {presentation.subtitle}
          </p>
          {/* Locked-state explainer — without this, candidates read the
              "Locked" badge as "did I miss a step?". Cheap one-liner that
              tells them exactly what gates this stage. */}
          {isLocked && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {lockedStageMessage(stage.stage)}
            </p>
          )}
        </div>

        {/* Action */}
        <div className="flex flex-col gap-2">
          {isNext ? (
            <Button
              size="sm"
              onClick={handlePrimary}
              disabled={advancing}
              className="gap-1.5"
            >
              {advancing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Setting up…
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          ) : isScored ? (
            <Button
              size="sm"
              variant="outline"
              onClick={handleViewResults}
              className="gap-1.5"
            >
              View results
            </Button>
          ) : (
            <Circle className="h-5 w-5 text-slate-700 self-center" />
          )}
        </div>
      </div>
    </li>
  );
}

function lockedStageMessage(stage: SequentialStage["stage"]): string {
  if (stage === "technical") return "Available after the HR stage.";
  if (stage === "ai_usage")
    return "Available after the Technical interview is scored.";
  if (stage === "english") return "Available after the AI Usage stage.";
  if (stage === "coding")
    return "Available after the earlier assessment stages are scored.";
  return "Waiting for an earlier stage to complete.";
}
