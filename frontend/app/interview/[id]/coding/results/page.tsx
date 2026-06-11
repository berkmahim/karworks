"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  ListChecks,
  XCircle,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";
import {
  fetchCodingResults,
  generateCodingReview,
  type CodingCodeReview,
  type CodingIntegritySignals,
  type CodingResultsResponse,
} from "@/lib/api";
import { SkillRadarChart } from "@/components/charts/skill-radar-chart";

/**
 * Monaco lazy-loaded read-only viewer. Sharing the same component the
 * editor page uses keeps theming + bundle behaviour consistent — the
 * read-only flag is a Monaco option, no separate "viewer" component
 * needed.
 */
const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((m) => m.default),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    ),
  },
);

/**
 * `/interview/[id]/coding/results?problemId=X` — the coding-stage
 * scorecard.
 *
 * Closes the asymmetry with voice-interview scorecards:
 *   - Final code (read-only)
 *   - Per-test breakdown
 *   - AI code review (lazy-generated; cached after first request)
 *   - Hint history
 *
 * Routed to from:
 *   - The post-submit "View detailed review" CTA on the editor page
 *   - The dashboard "View scorecard" for completed coding stages
 */
export default function CodingResultsPage() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);
  const problemId = search.get("problemId") ?? "";
  const sequentialId = search.get("sequentialId");

  const [results, setResults] = useState<CodingResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // The code review is the only lazy bit — first visit triggers
  // generation, subsequent visits get the cached row instantly.
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Load results on mount.
  useEffect(() => {
    if (!isLoaded || !problemId) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) {
        setLoading(false);
        return;
      }
      const res = await fetchCodingResults(interviewId, problemId, token);
      if (cancelled) return;
      if (!res) {
        setError(
          "No final submission found for this problem. Submit your solution first, then come back.",
        );
        setLoading(false);
        return;
      }
      setResults(res);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, interviewId, problemId, getToken]);

  const triggerReview = useCallback(async () => {
    if (!results) return;
    setReviewError(null);
    setReviewLoading(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const review = await generateCodingReview(results.submissionId, token);
      setResults((prev) => (prev ? { ...prev, codeReview: review } : prev));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Review failed";
      setReviewError(msg);
    } finally {
      setReviewLoading(false);
    }
  }, [results, getToken]);

  // Auto-trigger review on first load if not already cached. We
  // intentionally do this client-side (not server-side at submit
  // time) because (a) the candidate might never visit results, and
  // (b) running on a delay means the candidate sees their pass/fail
  // first, *then* the deeper review fades in.
  useEffect(() => {
    if (results && !results.codeReview && !reviewLoading && !reviewError) {
      triggerReview();
    }
  }, [results, reviewLoading, reviewError, triggerReview]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (error || !results) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 text-foreground">
        <div className="max-w-md text-center flex flex-col gap-4">
          <AlertTriangle className="h-10 w-10 text-amber-600 dark:text-amber-400 mx-auto" />
          <p className="text-sm text-muted-foreground">
            {error ?? "Coding results unavailable."}
          </p>
          <Button
            variant="outline"
            onClick={() =>
              router.push(
                sequentialId
                  ? `/interview/sequential/${sequentialId}`
                  : "/dashboard",
              )
            }
          >
            Go back
          </Button>
        </div>
      </div>
    );
  }

  const allPassed = results.passedCount === results.totalCount;
  const backDestination = sequentialId
    ? `/interview/sequential/${sequentialId}`
    : "/dashboard";
  const backLabel = sequentialId ? "Back to pipeline" : "Back to dashboard";

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-5xl flex flex-col gap-6">
        <button
          type="button"
          onClick={() => router.push(backDestination)}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground w-fit"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>

        {/* ── Headline ─────────────────────────────────────────────────── */}
        <div>
          <Badge
            variant="outline"
            className="mb-3 border-border text-muted-foreground"
          >
            Coding scorecard
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3 flex-wrap">
            {allPassed ? (
              <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircle className="h-7 w-7 text-amber-600 dark:text-amber-400" />
            )}
            {results.passedCount} / {results.totalCount} tests passed
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Submitted {new Date(results.createdAt).toLocaleString()} ·{" "}
            {results.language} · {results.totalRuntimeMs}ms
            {results.totalMemoryKb !== null
              ? ` · ${(results.totalMemoryKb / 1024).toFixed(1)} MB`
              : ""}
            {results.hints.length > 0 && (
              <>
                {" · "}
                <span className="text-amber-600 dark:text-amber-400">
                  {results.hints.length} hint
                  {results.hints.length === 1 ? "" : "s"} used
                </span>
              </>
            )}
          </p>
        </div>

        {/* ── AI code review ───────────────────────────────────────────── */}
        <CodeReviewSection
          review={results.codeReview}
          loading={reviewLoading}
          error={reviewError}
          onRetry={triggerReview}
        />

        {/* ── Skill radar ──
            Appears once the code review (which carries skillRatings) has
            been generated; renders nothing before then. */}
        <SkillRadarChart
          skills={results.codeReview?.skillRatings}
          title="Skill breakdown"
          description="How this submission rated across core coding competencies."
          accentColor="#38bdf8"
        />

        <IntegritySummary integrity={results.integrity} audience="candidate" />

        {/* ── Per-test breakdown ───────────────────────────────────────── */}
        <Card className="p-5 border-border bg-card">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Test cases
            <InfoHint content="Each automated check your code ran against. Visible tests were shown in the editor while you worked; Hidden tests were withheld to catch edge cases and prevent hard-coding. Failed tests show the expected vs. actual output so you can see what went wrong." />
          </h2>
          <ul className="divide-y divide-border">
            {results.perTestResults.map((t) => (
              <li
                key={t.testId}
                className={cn(
                  "py-2.5 flex items-start gap-3 text-xs",
                  t.passed ? "" : "bg-red-500/5 -mx-5 px-5",
                )}
              >
                {t.passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      Test {t.ordinal}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {t.isHidden ? (
                        <EyeOff className="h-2.5 w-2.5" />
                      ) : (
                        <Eye className="h-2.5 w-2.5" />
                      )}
                      {t.isHidden ? "Hidden" : "Visible"}
                    </span>
                    <span className="text-muted-foreground">
                      · {t.runtimeMs} ms
                    </span>
                  </div>
                  {!t.passed && (
                    <div className="mt-1 font-mono text-muted-foreground space-y-0.5">
                      {t.error && (
                        <div className="text-red-700 dark:text-red-300 whitespace-pre-wrap">
                          {t.error}
                        </div>
                      )}
                      {t.expected !== null && (
                        <div>
                          <span className="text-muted-foreground">
                            expected:{" "}
                          </span>
                          {t.expected}
                        </div>
                      )}
                      {t.actual !== null && (
                        <div>
                          <span className="text-muted-foreground">got: </span>
                          {t.actual}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* ── Your submitted code (read-only Monaco) ───────────────────── */}
        <Card className="p-0 border-border bg-card overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Your submission ({results.language})
            </h2>
          </div>
          <div className="h-[400px]">
            <MonacoEditor
              height="100%"
              language={results.language}
              theme="vs-dark"
              value={results.code}
              options={{
                readOnly: true,
                fontSize: 13,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                tabSize: 2,
                wordWrap: "on",
                automaticLayout: true,
              }}
            />
          </div>
        </Card>

        {/* ── Hint history (if any) ────────────────────────────────────── */}
        {results.hints.length > 0 && (
          <Card className="p-5 border-amber-500/20 bg-amber-500/5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 flex items-center gap-2">
              <Lightbulb className="h-3.5 w-3.5" />
              Hints used ({results.hints.length})
            </h2>
            <ul className="flex flex-col gap-2">
              {results.hints.map((h) => (
                <li key={h.hintNumber} className="text-sm">
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    Hint {h.hintNumber}:
                  </span>{" "}
                  <span className="text-foreground">{h.content}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Hints don't affect your score today — they're recorded for
              transparency so you (and any recruiter reviewing this session) see
              what assistance you received.
            </p>
          </Card>
        )}

        {/* ── Footer CTA ───────────────────────────────────────────────── */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            onClick={() => router.push(backDestination)}
            className="gap-2"
          >
            {backLabel}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function IntegritySummary({
  integrity,
  audience,
}: {
  integrity: CodingIntegritySignals;
  audience: "candidate" | "recruiter";
}) {
  const tone = {
    low: "border-emerald-500/25 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300",
    medium:
      "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300",
    high: "border-rose-500/35 bg-rose-500/5 text-rose-700 dark:text-rose-300",
  }[integrity.riskLevel];

  return (
    <Card className="border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Coding integrity
            <InfoHint content="Paste, tab-switch, and focus-loss counts are used as review signals only. They are not automatic cheating decisions." />
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {audience === "candidate"
              ? "This is shown for transparency and context on your coding session."
              : "Review signal only; use it alongside the submitted code and scorecard."}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wider",
            tone,
          )}
        >
          {integrity.riskLevel} risk
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <IntegrityStat label="Pastes" value={String(integrity.pasteCount)} />
        <IntegrityStat
          label="Pasted chars"
          value={String(integrity.pastedChars)}
        />
        <IntegrityStat
          label="Focus away"
          value={`${Math.round(integrity.blurMs / 1000)}s`}
        />
        <IntegrityStat
          label="Tab switches"
          value={String(integrity.tabSwitches)}
        />
      </div>

      <ul className="mt-4 flex flex-col gap-1.5">
        {integrity.flags.map((flag) => (
          <li key={flag} className="text-sm text-muted-foreground">
            {flag}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function IntegrityStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}

/**
 * The AI code-review block. Three states:
 *   - loading: Gemini is still generating
 *   - error: generation failed; show retry button
 *   - ready: render the structured review
 */
function CodeReviewSection({
  review,
  loading,
  error,
  onRetry,
}: {
  review: CodingCodeReview | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <Card className="p-5 border-primary/30 bg-primary/5">
        <div className="flex items-center gap-3">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <p className="text-sm text-foreground">
            Generating your AI code review…
          </p>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Usually takes 2-4 seconds. Cached after first generation so re-visits
          are instant.
        </p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-5 border-amber-500/30 bg-amber-500/5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Code review failed
            </p>
            <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300/80">
              {error}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  if (!review) return null;

  const ratingStyles: Record<CodingCodeReview["codeQualityRating"], string> = {
    excellent:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    good: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    adequate:
      "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    needs_work: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  };

  return (
    <Card className="p-5 border-primary/30 bg-primary/5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary flex items-center gap-2">
          <ListChecks className="h-3.5 w-3.5" />
          AI code review
        </h2>
        <span
          className={cn(
            "rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-semibold",
            ratingStyles[review.codeQualityRating],
          )}
        >
          {review.codeQualityRating.replace("_", " ")}
        </span>
      </div>

      <p className="text-sm text-foreground leading-relaxed">
        {review.summary}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ReviewList title="Strengths" items={review.strengths} tone="emerald" />
        <ReviewList
          title="Could improve"
          items={review.weaknesses}
          tone="amber"
        />
      </div>

      {review.alternativeApproaches.length > 0 && (
        <ReviewList
          title="Alternative approaches"
          items={review.alternativeApproaches}
          tone="sky"
        />
      )}

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Complexity analysis
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {review.bigOAnalysis}
        </p>
      </div>
    </Card>
  );
}

function ReviewList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "emerald" | "amber" | "sky";
}) {
  const titleColor = {
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    sky: "text-sky-400",
  }[tone];
  if (items.length === 0) return null;
  return (
    <div>
      <h3
        className={cn(
          "text-xs font-semibold uppercase tracking-wider mb-1.5",
          titleColor,
        )}
      >
        {title}
      </h3>
      <ul className="space-y-1.5 text-sm text-foreground">
        {items.map((item, i) => (
          <li key={i} className="leading-relaxed flex gap-1.5">
            <span className={titleColor}>·</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
