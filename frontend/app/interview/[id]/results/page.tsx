"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useRealtimeSocket } from "@/components/providers/realtime-provider";
import {
  RadialBar,
  RadialBarChart,
  PolarAngleAxis,
  ResponsiveContainer,
} from "recharts";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  FileText,
  Gauge,
  Camera,
  Lightbulb,
  Loader2,
  MessageSquare,
  Mic,
  Play,
  Quote,
  ListChecks,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from "lucide-react";
import {
  createInterview,
  createPracticeRetry,
  enqueueEvaluation,
  fetchEvaluation,
  fetchEvaluationStatus,
  fetchInterviewById,
  fetchLearningPlan,
  fetchSuggestedDifficulty,
  type DeliveryMetrics,
  type EvaluationLifecycle,
  type InterviewEvaluation,
  type InterviewSession,
  type LearningPlanResponse,
  type QuestionFeedback,
  type VisualAnalysis,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { TopNav } from "@/components/layout/top-nav";
import { LinkedInShareButton } from "@/components/interview/linkedin-share-button";
import { SkillRadarChart } from "@/components/charts/skill-radar-chart";
import { cn } from "@/lib/utils";

function scoreColor(score: number): string {
  if (score >= 80)
    return "text-emerald-500 dark:text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-blue-500 dark:text-blue-600 dark:text-blue-400";
  if (score >= 40)
    return "text-amber-500 dark:text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-600 dark:text-red-400";
}

function scoreFill(score: number): string {
  if (score >= 80) return "#34d399";
  if (score >= 60) return "#60a5fa";
  if (score >= 40) return "#fbbf24";
  return "#f87171";
}

export default function InterviewResultsPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(
    null,
  );
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [learningPlan, setLearningPlan] = useState<LearningPlanResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [practising, setPractising] = useState(false);
  // Detached-evaluation lifecycle for the "scoring…" / failed states.
  const [evalStatus, setEvalStatus] = useState<EvaluationLifecycle | null>(
    null,
  );
  const [retrying, setRetrying] = useState(false);
  const realtime = useRealtimeSocket();
  // Bumped by a realtime `interview:status` push to re-run the poll at once.
  const [statusNudge, setStatusNudge] = useState(0);
  // Once the evaluation has settled (rendered or failed) we stop reacting to
  // late status pushes so we don't refetch a scorecard we already have.
  const settledRef = useRef(false);

  /**
   * Poll the detached evaluation pipeline until it lands. Evaluation now runs
   * in a background queue, so we watch its status:
   *   - COMPLETED            → fetch + render the scorecard
   *   - FAILED               → surface the reason + a Retry button
   *   - QUEUED / PROCESSING  → keep showing the "scoring…" state
   * Generous budget (~3 min) because a transcript poll + Gemini retries can
   * legitimately take a while under load — far better than the old failure.
   */
  const pollEvaluation = useCallback(
    async (shouldCancel: () => boolean) => {
      const token = await getToken();
      if (!token || shouldCancel()) return;

      // Source interview for the smart "Practise again" CTA (non-fatal).
      void fetchInterviewById(interviewId, token).then((sess) => {
        if (!shouldCancel()) setSession(sess);
      });

      const MAX_ATTEMPTS = 90; // ~3 minutes at 2s cadence
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (shouldCancel()) return;
        const statusInfo = await fetchEvaluationStatus(interviewId, token);
        if (shouldCancel()) return;

        if (statusInfo) {
          setEvalStatus(statusInfo.status);

          if (statusInfo.status === "COMPLETED") {
            const result = await fetchEvaluation(interviewId, token);
            if (shouldCancel()) return;
            if (result) {
              setEvaluation(result);
              void fetchLearningPlan(interviewId, token).then((plan) => {
                if (!shouldCancel()) setLearningPlan(plan);
              });
              settledRef.current = true;
              setLoading(false);
              return;
            }
          } else if (statusInfo.status === "FAILED") {
            setError(
              statusInfo.error ??
                "The evaluation engine couldn't score this interview.",
            );
            settledRef.current = true;
            setLoading(false);
            return;
          }
        } else {
          // Status endpoint unavailable — fall back to probing the scorecard
          // directly so a transient blip doesn't strand us.
          const result = await fetchEvaluation(interviewId, token);
          if (shouldCancel()) return;
          if (result) {
            setEvaluation(result);
            setLoading(false);
            return;
          }
        }

        await new Promise((r) => setTimeout(r, 2000));
      }

      if (!shouldCancel()) {
        setError(
          "Your evaluation is taking longer than usual. It's still processing — check back in a few minutes.",
        );
        setLoading(false);
      }
    },
    [getToken, interviewId],
  );

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    void pollEvaluation(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [isLoaded, pollEvaluation, statusNudge]);

  // Live status push: when the backend reports this interview's evaluation
  // settled, bump the poll so it re-runs immediately instead of waiting for
  // its next 2s tick. The poll stays the source of truth + the fallback when
  // no socket is connected.
  useEffect(() => {
    if (!realtime) return;
    const onStatus = (payload: { interviewId: string }) => {
      if (payload.interviewId === interviewId && !settledRef.current) {
        setStatusNudge((n) => n + 1);
      }
    };
    realtime.on("interview:status", onStatus);
    return () => {
      realtime.off("interview:status", onStatus);
    };
  }, [realtime, interviewId]);

  /**
   * Retry a FAILED evaluation: re-queue (the backend reuses the stored
   * conversationId) and resume polling. Resets the error + loading state.
   */
  const handleRetryEvaluation = useCallback(async () => {
    setRetrying(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      await enqueueEvaluation(interviewId, token);
      setEvalStatus("QUEUED");
      setLoading(true);
      setRetrying(false);
      // Re-arm the live-status listener for the re-queued run.
      settledRef.current = false;
      void pollEvaluation(() => false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not restart the evaluation.",
      );
      setRetrying(false);
    }
  }, [getToken, interviewId, pollEvaluation]);

  /**
   * Smart Practice Again: if we know the source track AND the candidate did
   * well, immediately spin up a new interview at the next difficulty level.
   * Otherwise, drop to the picker so they can adjust.
   *
   * The threshold (75) is deliberately a bit conservative — bumping a 60-
   * scorer up a level frustrates them.
   */
  const handlePracticeAgain = async () => {
    if (!evaluation || !session || !session.category) {
      router.push("/interview/new");
      return;
    }
    setPractising(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("No auth token");

      // Ask the backend for the recommended difficulty for THIS specific
      // track. It applies the bump-up / bump-down rules so we don't have to
      // duplicate them client-side.
      const suggestion = await fetchSuggestedDifficulty(token, {
        discipline: session.discipline ?? undefined,
        specialization: session.specialization ?? undefined,
      });

      const nextDifficulty =
        suggestion?.suggested ?? session.difficulty ?? "MID";

      const newId = await createInterview(token, {
        category: session.category,
        discipline: session.discipline ?? undefined,
        specialization: session.specialization ?? undefined,
        difficulty: nextDifficulty,
      });
      router.push(`/interview/${newId}`);
    } catch {
      // If anything goes wrong, drop the user on the picker instead of a
      // dead-end error toast — they can still start a new session.
      router.push("/interview/new");
    } finally {
      setPractising(false);
    }
  };

  if (loading) {
    const queued = evalStatus === "QUEUED";
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="flex flex-col items-center justify-center gap-6 px-4 pt-32">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <div className="text-center">
            <h1 className="text-xl font-semibold text-foreground">
              {queued ? "Queued for analysis…" : "Analysing your interview…"}
            </h1>
            <p className="text-sm text-muted-foreground mt-2 max-w-md">
              {queued
                ? "Your interview is in the evaluation queue and will be scored shortly."
                : "Cross-referencing your CV with the conversation. This usually takes 10-20 seconds, but can take longer under load."}
            </p>
            <p className="text-xs text-muted-foreground/70 mt-3 max-w-md">
              You can safely leave this page — scoring continues in the
              background and your scorecard will be waiting in your interview
              history.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !evaluation) {
    const failed = evalStatus === "FAILED";
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="flex flex-col items-center justify-center gap-4 px-4 pt-32">
          <AlertTriangle className="w-10 h-10 text-amber-500" />
          <h1 className="text-xl font-semibold text-foreground">
            {failed ? "Evaluation didn't complete" : "Evaluation unavailable"}
          </h1>
          <p className="text-sm text-muted-foreground max-w-md text-center">
            {error ?? "We couldn't find the scorecard for this interview."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {failed && (
              <Button
                onClick={handleRetryEvaluation}
                disabled={retrying}
                className="gap-2"
              >
                {retrying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ListChecks className="w-4 h-4" />
                )}
                {retrying ? "Restarting…" : "Retry evaluation"}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => router.push("/dashboard")}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <div className="mx-auto max-w-5xl px-4 py-12 flex flex-col gap-10">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
              <ListChecks className="w-3.5 h-3.5" /> Deep Evaluation Scorecard
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Your interview results
            </h1>
            <p className="text-sm text-muted-foreground">
              Generated from your CV, your declared profile and the live
              conversation transcript.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LinkedInShareButton interviewId={interviewId} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard")}
              className="gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
            </Button>
          </div>
        </div>

        {/* ── Scores row ── */}
        <div
          className={`grid grid-cols-1 ${
            evaluation.deliveryScore !== null
              ? "md:grid-cols-4"
              : "md:grid-cols-3"
          } gap-4`}
        >
          <ScoreRadial
            label="CV Score"
            value={evaluation.cvScore}
            description="How strong your CV reads on its own."
          />
          <ScoreRadial
            label="Interview Score"
            value={evaluation.interviewScore}
            description="How well you performed in the conversation."
          />
          {evaluation.deliveryScore !== null && (
            <ScoreRadial
              label="Delivery"
              value={evaluation.deliveryScore}
              description="Pacing + filler-word density. Independent of content."
            />
          )}
          <ScoreRadial
            label="Overall"
            value={evaluation.overallScore}
            description="Weighted synthesis of both signals."
            highlight
          />
        </div>

        {evaluation.proficiencyLevel && (
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">
                  English proficiency level
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Combined from the written MCQ assessment and the spoken
                  interview signal when available.
                </p>
              </div>
              <div className="text-3xl font-semibold tabular-nums text-foreground">
                {evaluation.proficiencyLevel}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Skill radar ──
            Renders nothing for legacy evaluations with no skillRatings. */}
        <SkillRadarChart
          skills={evaluation.skillRatings}
          title="Skill breakdown"
          description="Your rating across the core competencies for this interview type."
        />

        {/* Delivery breakdown — shown only when we have metrics */}
        {evaluation.deliveryMetrics && (
          <DeliveryBreakdown metrics={evaluation.deliveryMetrics} />
        )}

        {evaluation.visualAnalysis && (
          <VisualDeliveryBreakdown
            analysis={evaluation.visualAnalysis}
            confidence={evaluation.visualConfidenceScore}
          />
        )}

        {/* ── Pros / Cons row ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ListCard
            title="Strengths"
            icon={<ThumbsUp className="w-4 h-4 text-emerald-500" />}
            tone="emerald"
            items={evaluation.pros}
            emptyLabel="No standout strengths identified."
            hint="What you did well in this interview, distilled by the AI from your answers and how you delivered them."
          />
          <ListCard
            title="Areas to Improve"
            icon={<ThumbsDown className="w-4 h-4 text-amber-500" />}
            tone="amber"
            items={evaluation.cons}
            emptyLabel="No major weaknesses flagged."
            hint="The biggest gaps the AI noticed in your answers — prioritise these when you practise next."
          />
        </div>

        {/* ── Discrepancies / Hidden Strengths ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ListCard
            title="CV vs. Interview Gaps"
            icon={<AlertTriangle className="w-4 h-4 text-red-500" />}
            tone="red"
            items={evaluation.cvDiscrepancies}
            emptyLabel="No discrepancies detected — your CV matched your performance."
            hint="Claims on your CV that your live answers didn't fully back up. Real interviewers probe exactly these — close them before your next round."
          />
          <ListCard
            title="Hidden Strengths"
            icon={<ListChecks className="w-4 h-4 text-foreground" />}
            tone="neutral"
            items={evaluation.hiddenStrengths}
            emptyLabel="No bonus signals found beyond the CV."
            hint="Skills you demonstrated in the conversation that aren't on your CV. Consider adding them to strengthen it."
          />
        </div>

        {/* ── Per-question coaching ── */}
        {evaluation.questionFeedback &&
        evaluation.questionFeedback.length > 0 ? (
          <QuestionFeedbackSection
            items={evaluation.questionFeedback}
            sourceInterviewId={interviewId}
          />
        ) : null}

        {(session?.aiUsageSubmission || session?.englishMcqAttempt) && (
          <TypedAssessmentEvidence session={session} />
        )}

        {learningPlan && <LearningPlanCard plan={learningPlan} />}

        {/* ── Detailed feedback ── */}
        <Card className="bg-card border-border">
          <CardContent className="pt-6 flex flex-col gap-3">
            <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <FileText className="w-4 h-4 text-primary" />
              Detailed feedback
              <InfoHint content="The AI's full written assessment of your interview — a narrative summary that ties together the scores, strengths, and gaps above." />
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {evaluation.detailedFeedback}
            </p>
          </CardContent>
        </Card>

        {/* ── Footer CTA ── */}
        {/*
         * Sequential vs standalone:
         *
         * When this interview is one stage of a sequential flow
         * (session.sequentialInterviewId is set), the footer's primary
         * action becomes "Continue to next stage" (which routes back to
         * the overview, where the candidate clicks Continue on the
         * next stage card). The "Practise again" CTA only makes sense
         * for standalone interviews — replaying the same stage doesn't
         * progress the sequential flow.
         */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Generated {new Date(evaluation.createdAt).toLocaleString()}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {session?.sequentialInterviewId ? (
              <Button
                variant="outline"
                onClick={() =>
                  router.push(
                    `/interview/sequential/${session.sequentialInterviewId}`,
                  )
                }
                className="gap-2"
              >
                Back to pipeline
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => router.push("/dashboard")}
                className="gap-2"
              >
                Back to dashboard
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => router.push(`/interview/${interviewId}/replay`)}
              className="gap-2"
              title="Listen back with synced transcript and inline coaching notes"
            >
              <Play className="w-4 h-4" /> Replay this interview
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push("/reports/global")}
              className="gap-2"
            >
              <TrendingUp className="w-4 h-4" /> View My Full Career Analysis
            </Button>
            {session?.sequentialInterviewId ? (
              <Button
                onClick={() =>
                  router.push(
                    `/interview/sequential/${session.sequentialInterviewId}`,
                  )
                }
                className="gap-2"
              >
                Continue to next stage
              </Button>
            ) : (
              <Button
                onClick={handlePracticeAgain}
                disabled={practising}
                className="gap-2"
              >
                {practising ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Setting up…
                  </>
                ) : (
                  "Practise again"
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TypedAssessmentEvidence({
  session,
}: {
  session: InterviewSession | null;
}) {
  const aiSubmission = session?.aiUsageSubmission;
  const englishAttempt = session?.englishMcqAttempt;

  return (
    <Card className="border-border bg-card">
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <ListChecks className="h-4 w-4 text-primary" />
          Assessment evidence
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Raw typed work that fed the evaluation. Scores stay explainable by
          keeping the candidate submission close to the final report.
        </p>

        {aiSubmission && (
          <div className="mt-5 border-t border-border pt-5">
            <div className="text-sm font-semibold text-foreground">
              {aiSubmission.scenario.title}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {aiSubmission.scenario.brief}
            </p>
            <div className="mt-4 grid gap-3">
              {aiSubmission.responses.map((response, index) => {
                const task = aiSubmission.scenario.tasks.find(
                  (item) => item.id === response.taskId,
                );
                return (
                  <div
                    key={`${response.taskId}-${index}`}
                    className="rounded-sm border border-border bg-muted/20 p-4"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Task {index + 1}
                    </div>
                    <p className="mt-2 text-sm text-foreground">
                      {task?.prompt ?? "Prompt response"}
                    </p>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                      {response.response}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {englishAttempt && (
          <div className="mt-5 border-t border-border pt-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-foreground">
                  English MCQ result
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {englishAttempt.correctCount} correct answers across{" "}
                  {englishAttempt.totalCount} technical-English questions.
                </p>
              </div>
              <div className="text-2xl font-semibold tabular-nums text-foreground">
                {englishAttempt.score}
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / 100
                </span>
              </div>
            </div>
            <div className="mt-4 divide-y divide-border rounded-sm border border-border">
              {englishAttempt.results.map((result, index) => (
                <div
                  key={result.questionId}
                  className="grid gap-2 p-4 sm:grid-cols-[2rem_1fr_auto]"
                >
                  <div className="text-xs font-semibold text-muted-foreground">
                    {index + 1}
                  </div>
                  <div>
                    <p className="text-sm text-foreground">{result.prompt}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Selected:{" "}
                      {englishAttempt.questions.find(
                        (question) => question.id === result.questionId,
                      )?.options[result.selectedIndex] ?? "No answer"}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "text-xs font-semibold",
                      result.correct ? "text-emerald-500" : "text-red-500",
                    )}
                  >
                    {result.correct ? "Correct" : "Needs review"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ScoreRadial({
  label,
  value,
  description,
  highlight = false,
}: {
  label: string;
  value: number;
  description: string;
  highlight?: boolean;
}) {
  const data = [{ name: label, value, fill: scoreFill(value) }];

  return (
    <Card
      className={
        highlight
          ? "bg-card from-primary/5  border-primary/20"
          : "bg-card border-border"
      }
    >
      <CardContent className="pt-6 flex flex-col items-center gap-3">
        <div className="h-40 w-40 relative">
          <ResponsiveContainer>
            <RadialBarChart
              data={data}
              innerRadius="75%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar
                dataKey="value"
                cornerRadius={8}
                background={{ fill: "var(--muted)" }}
              />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`text-4xl font-bold tabular-nums ${scoreColor(value)}`}
            >
              {value}
            </span>
            <span className="text-xs text-muted-foreground">/ 100</span>
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm font-medium text-foreground">{label}</div>
          <div className="text-xs text-muted-foreground mt-1 max-w-[200px]">
            {description}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type Tone = "emerald" | "amber" | "red" | "neutral";

function ListCard({
  title,
  icon,
  tone,
  items,
  emptyLabel,
  hint,
}: {
  title: string;
  icon: React.ReactNode;
  tone: Tone;
  items: string[];
  emptyLabel: string;
  hint?: React.ReactNode;
}) {
  const toneBorder: Record<Tone, string> = {
    emerald: "border-emerald-500/20",
    amber: "border-amber-500/20",
    red: "border-red-500/20",
    neutral: "border-border",
  };
  const toneDot: Record<Tone, string> = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
    neutral: "bg-foreground",
  };

  return (
    <Card className={`bg-card ${toneBorder[tone]}`}>
      <CardContent className="pt-6 flex flex-col gap-3">
        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          {icon}
          {title}
          {hint ? <InfoHint content={hint} /> : null}
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">{emptyLabel}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-muted-foreground leading-snug"
              >
                <span
                  className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${toneDot[tone]}`}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function LearningPlanCard({ plan }: { plan: LearningPlanResponse }) {
  return (
    <Card className="overflow-hidden border-primary/20 bg-card from-primary/5  ">
      <CardContent className="p-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CalendarDays className="h-4 w-4 text-primary" />
                Personal learning plan
              </div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
                {plan.title}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {plan.summary}
              </p>
            </div>
            {plan.priorityAreas.length > 0 && (
              <div className="flex max-w-sm flex-wrap gap-1.5">
                {plan.priorityAreas.slice(0, 4).map((area) => (
                  <span
                    key={area}
                    className="rounded-full border border-primary/25 bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary"
                  >
                    {area}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {plan.days.map((day) => (
              <div
                key={day.day}
                className="rounded-sm border border-border/80 bg-background/45 p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-sm font-semibold text-primary">
                    {day.day}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">
                      {day.focus}
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {day.tasks.map((task) => (
                        <li
                          key={`${day.day}-${task.title}`}
                          className="text-sm"
                        >
                          <p className="font-medium text-foreground">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {task.description}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Per-question coaching section
// ---------------------------------------------------------------------------

const STRENGTH_TONE: Record<
  QuestionFeedback["strength"],
  { dot: string; label: string; chip: string; ring: string }
> = {
  strong: {
    dot: "bg-emerald-500",
    label: "Strong",
    chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    ring: "ring-emerald-500/20",
  },
  adequate: {
    dot: "bg-blue-500",
    label: "Adequate",
    chip: "bg-blue-500/10 text-blue-600 dark:text-blue-600 dark:text-blue-400 border-blue-500/30",
    ring: "ring-blue-500/20",
  },
  weak: {
    dot: "bg-amber-500",
    label: "Needs work",
    chip: "bg-amber-500/10 text-amber-600 dark:text-amber-600 dark:text-amber-400 border-amber-500/30",
    ring: "ring-amber-500/20",
  },
};

/**
 * Walks the candidate through the interview turn-by-turn. Each question is
 * collapsed by default; opening one reveals what they said, what was
 * good/bad, a stronger model answer, and an optional concrete example.
 *
 * The first item starts open as a hint that this section is interactive.
 */
function QuestionFeedbackSection({
  items,
  sourceInterviewId,
}: {
  items: QuestionFeedback[];
  sourceInterviewId: string;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [retryingIndex, setRetryingIndex] = useState<number | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  const handleRetry = async (index: number) => {
    const question = items[index]?.question;
    if (!question) return;
    setRetryError(null);
    setRetryingIndex(index);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const newId = await createPracticeRetry(
        sourceInterviewId,
        question,
        token,
      );
      router.push(`/interview/${newId}`);
    } catch (e) {
      setRetryError(
        e instanceof Error ? e.message : "Could not start retry session",
      );
      setRetryingIndex(null);
    }
  };

  return (
    <Card className="bg-card border-border">
      <CardContent className="pt-6 flex flex-col gap-1">
        <div className="flex items-baseline justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <MessageSquare className="w-4 h-4 text-primary" />
            Question-by-question coaching
          </div>
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? "question" : "questions"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
          Click a question to see what you said, where it could have gone
          deeper, and a model answer you can rehearse for next time.
        </p>

        <ul className="flex flex-col divide-y divide-border">
          {items.map((item, i) => {
            const tone = STRENGTH_TONE[item.strength];
            const isOpen = openIndex === i;
            return (
              <li key={i} className="py-1">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className={cn(
                    "w-full flex items-start gap-3 py-3 text-left transition-colors rounded-md px-2 -mx-2",
                    "hover:bg-muted/40",
                    isOpen && "bg-muted/30",
                  )}
                  aria-expanded={isOpen}
                >
                  <span
                    className={cn(
                      "mt-1.5 w-2 h-2 rounded-full flex-shrink-0",
                      tone.dot,
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground leading-snug">
                      {item.question}
                    </p>
                    <span
                      className={cn(
                        "mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                        tone.chip,
                      )}
                    >
                      {tone.label}
                    </span>
                  </div>
                  <ChevronDown
                    className={cn(
                      "mt-1 w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="pl-5 pr-2 pb-4 pt-1 flex flex-col gap-3">
                    <FeedbackBlock
                      icon={<Quote className="w-3.5 h-3.5" />}
                      label="What you said"
                      tone="muted"
                      body={item.candidateAnswer}
                    />
                    <FeedbackBlock
                      icon={<MessageSquare className="w-3.5 h-3.5" />}
                      label="Feedback"
                      tone={
                        item.strength === "strong"
                          ? "emerald"
                          : item.strength === "weak"
                            ? "amber"
                            : "blue"
                      }
                      body={item.feedback}
                    />
                    <FeedbackBlock
                      icon={<ListChecks className="w-3.5 h-3.5" />}
                      label="A stronger answer"
                      tone="neutral"
                      body={item.suggestedAnswer}
                    />
                    {item.exampleToStandOut && item.exampleToStandOut.trim() ? (
                      <FeedbackBlock
                        icon={<Lightbulb className="w-3.5 h-3.5" />}
                        label="To stand out"
                        tone="amber"
                        body={item.exampleToStandOut}
                      />
                    ) : null}

                    {/* Per-question retry — spins up a focused 1-question session */}
                    <div className="flex flex-col gap-1.5 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="self-start gap-1.5"
                        disabled={retryingIndex !== null}
                        onClick={() => handleRetry(i)}
                      >
                        {retryingIndex === i ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Setting up retry…
                          </>
                        ) : (
                          <>
                            <ListChecks className="w-3.5 h-3.5" /> Try this
                            question again
                          </>
                        )}
                      </Button>
                      {retryError && retryingIndex === null && (
                        <span className="text-xs text-red-500">
                          {retryError}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

type FeedbackBlockTone = "muted" | "emerald" | "blue" | "amber" | "neutral";

const FEEDBACK_TONE_STYLES: Record<
  FeedbackBlockTone,
  { border: string; bg: string; iconColor: string; labelColor: string }
> = {
  muted: {
    border: "border-border",
    bg: "bg-muted/40",
    iconColor: "text-muted-foreground",
    labelColor: "text-muted-foreground",
  },
  emerald: {
    border: "border-emerald-500/20",
    bg: "bg-emerald-500/5",
    iconColor: "text-emerald-500",
    labelColor: "text-emerald-600 dark:text-emerald-600 dark:text-emerald-400",
  },
  blue: {
    border: "border-blue-500/20",
    bg: "bg-blue-500/5",
    iconColor: "text-blue-500",
    labelColor: "text-blue-600 dark:text-blue-600 dark:text-blue-400",
  },
  amber: {
    border: "border-amber-500/20",
    bg: "bg-amber-500/5",
    iconColor: "text-amber-500",
    labelColor: "text-amber-600 dark:text-amber-600 dark:text-amber-400",
  },
  neutral: {
    border: "border-border",
    bg: "bg-muted/40",
    iconColor: "text-foreground",
    labelColor: "text-foreground",
  },
};

function FeedbackBlock({
  icon,
  label,
  tone,
  body,
}: {
  icon: React.ReactNode;
  label: string;
  tone: FeedbackBlockTone;
  body: string;
}) {
  const s = FEEDBACK_TONE_STYLES[tone];
  return (
    <div className={cn("rounded-lg border px-3 py-2.5", s.border, s.bg)}>
      <div
        className={cn(
          "flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider",
          s.labelColor,
        )}
      >
        <span className={s.iconColor}>{icon}</span>
        {label}
      </div>
      <p className="mt-1 text-sm text-foreground leading-relaxed whitespace-pre-line">
        {body}
      </p>
    </div>
  );
}

/**
 * Compact "how you said it" panel under the score row. Surfaces the same
 * numbers the gauge represents — wpm, filler density, total speaking time —
 * plus the human-readable notes. We intentionally keep this terse: candidates
 * scan results pages, they don't read them.
 */
function DeliveryBreakdown({ metrics }: { metrics: DeliveryMetrics }) {
  const minutes = Math.floor(metrics.candidateSpeakingSecs / 60);
  const seconds = metrics.candidateSpeakingSecs % 60;
  return (
    <Card>
      <CardContent className="p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Mic className="w-4 h-4 text-primary" />
          Delivery breakdown
          <span className="text-xs font-normal text-muted-foreground">
            · how you said it
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <DeliveryStat
            label="Pace"
            value={`${Math.round(metrics.wordsPerMinute)} wpm`}
            hint="Sweet spot 140-170"
          />
          <DeliveryStat
            label="Fillers / min"
            value={metrics.fillerWordsPerMinute.toFixed(1)}
            hint={`${metrics.fillerCount} total`}
          />
          <DeliveryStat
            label="You spoke for"
            value={minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`}
            hint={`${metrics.wordCount} words`}
          />
          <DeliveryStat
            label="Score"
            value={`${metrics.score}/100`}
            hint="Composite"
            highlight
          />
        </div>

        {metrics.notes.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {metrics.notes.map((note, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-foreground/90"
              >
                <Gauge className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function VisualDeliveryBreakdown({
  analysis,
  confidence,
}: {
  analysis: VisualAnalysis;
  confidence: number | null;
}) {
  const candidate = analysis.candidateAnswering ?? analysis.overall;
  return (
    <Card>
      <CardContent className="p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Camera className="w-4 h-4 text-primary" />
          Visual delivery
          <span className="text-xs font-normal text-muted-foreground">
            · camera-derived, no video stored
          </span>
          <InfoHint content="This is probabilistic delivery telemetry from your camera. It is used only as supporting evidence with the transcript, not as a psychological diagnosis." />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <DeliveryStat
            label="Visual confidence"
            value={`${confidence ?? candidate.confidenceScore}/100`}
            hint="Answer windows"
            highlight
          />
          <DeliveryStat
            label="Nervousness"
            value={`${candidate.nervousnessScore}/100`}
            hint="Higher = more visible tension"
          />
          <DeliveryStat
            label="Uncertainty"
            value={`${candidate.uncertaintyScore}/100`}
            hint="During answers"
          />
          <DeliveryStat
            label="Camera coverage"
            value={`${Math.round(analysis.overall.facePresentRatio * 100)}%`}
            hint={`${Math.round(analysis.coverageMs / 1000)}s analysed`}
          />
        </div>

        {analysis.notes.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {analysis.notes.map((note, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-foreground/90"
              >
                <Gauge className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DeliveryStat({
  label,
  value,
  hint,
  highlight,
}: {
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2",
        highlight
          ? "border-primary/40 bg-primary/5"
          : "border-border bg-muted/30",
      )}
    >
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "text-lg font-bold tabular-nums",
          highlight ? "text-primary" : "text-foreground",
        )}
      >
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{hint}</div>
    </div>
  );
}
