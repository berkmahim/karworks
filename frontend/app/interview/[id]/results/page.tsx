"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  RadialBar,
  RadialBarChart,
  PolarAngleAxis,
  ResponsiveContainer,
} from "recharts";
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Loader2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { fetchEvaluation, createInterview, type InterviewEvaluation } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

// ---------------------------------------------------------------------------
// Styling helpers
// ---------------------------------------------------------------------------

function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-blue-400";
  if (score >= 40) return "text-amber-400";
  return "text-red-400";
}

function scoreFill(score: number): string {
  if (score >= 80) return "#34d399"; // emerald-400
  if (score >= 60) return "#60a5fa"; // blue-400
  if (score >= 40) return "#fbbf24"; // amber-400
  return "#f87171"; // red-400
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

/**
 * Deep Evaluation Scorecard results page.
 *
 * Rendered after an interview ends and `POST /interviews/:id/evaluate` succeeds.
 * Fetches the persisted scorecard, with a short polling loop for the race where
 * the user lands here before the backend has finished persisting.
 */
export default function InterviewResultsPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const interviewId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;

    // Poll up to 10 times (20s) to handle the race where the user lands here
    // before the evaluate request has persisted the row.
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;

      for (let attempt = 0; attempt < 10; attempt++) {
        const result = await fetchEvaluation(interviewId, token);
        if (cancelled) return;
        if (result) {
          setEvaluation(result);
          setLoading(false);
          return;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }

      if (!cancelled) {
        setError("Could not load your evaluation. Please check back shortly.");
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, getToken, interviewId]);

  // ── Loading ─────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-6 px-4">
        <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
        <div className="text-center">
          <h1 className="text-xl font-semibold text-white">
            Analysing your interview…
          </h1>
          <p className="text-sm text-zinc-500 mt-2 max-w-md">
            Cross-referencing your CV with the conversation. This usually takes
            10–20 seconds.
          </p>
        </div>
      </div>
    );
  }

  // ── Error ───────────────────────────────────────────────────────────────

  if (error || !evaluation) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 px-4">
        <AlertTriangle className="w-10 h-10 text-amber-400" />
        <h1 className="text-xl font-semibold text-white">Evaluation unavailable</h1>
        <p className="text-sm text-zinc-500 max-w-md text-center">
          {error ?? "We couldn't find the scorecard for this interview."}
        </p>
        <Button
          variant="outline"
          onClick={() => router.push("/dashboard")}
          className="gap-2 border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </Button>
      </div>
    );
  }

  // ── Success ─────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-5xl px-4 py-12 flex flex-col gap-10">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-400">
              <Sparkles className="w-3.5 h-3.5" /> Deep Evaluation Scorecard
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Your interview results
            </h1>
            <p className="text-sm text-zinc-500">
              Generated from your CV, your declared profile and the live
              conversation transcript.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard")}
            className="gap-2 border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Button>
        </div>

        {/* ── Scores row ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          <ScoreRadial
            label="Overall"
            value={evaluation.overallScore}
            description="Weighted synthesis of both signals."
            highlight
          />
        </div>

        {/* ── Pros / Cons row ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ListCard
            title="Strengths"
            icon={<ThumbsUp className="w-4 h-4 text-emerald-400" />}
            tone="emerald"
            items={evaluation.pros}
            emptyLabel="No standout strengths identified."
          />
          <ListCard
            title="Areas to Improve"
            icon={<ThumbsDown className="w-4 h-4 text-amber-400" />}
            tone="amber"
            items={evaluation.cons}
            emptyLabel="No major weaknesses flagged."
          />
        </div>

        {/* ── Discrepancies / Hidden Strengths — the signature signal ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ListCard
            title="CV vs. Interview Gaps"
            icon={<AlertTriangle className="w-4 h-4 text-red-400" />}
            tone="red"
            items={evaluation.cvDiscrepancies}
            emptyLabel="No discrepancies detected — your CV matched your performance."
          />
          <ListCard
            title="Hidden Strengths"
            icon={<Sparkles className="w-4 h-4 text-violet-400" />}
            tone="violet"
            items={evaluation.hiddenStrengths}
            emptyLabel="No bonus signals found beyond the CV."
          />
        </div>

        {/* ── Detailed feedback ── */}
        <Card className="bg-zinc-900/60 border-zinc-800">
          <CardContent className="pt-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
              <FileText className="w-4 h-4 text-blue-400" />
              Detailed feedback
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
              {evaluation.detailedFeedback}
            </p>
          </CardContent>
        </Card>

        {/* ── Footer CTA ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-zinc-800">
          <p className="text-xs text-zinc-600">
            Generated {new Date(evaluation.createdAt).toLocaleString()}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => router.push("/dashboard")}
              className="gap-2 border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            >
              Back to dashboard
            </Button>
            <Button
              onClick={async () => {
                setIsStarting(true);
                try {
                  const token = await getToken();
                  if (!token) throw new Error("Not authenticated");
                  const newId = await createInterview(token);
                  router.push(`/interview/${newId}`);
                } catch {
                  setIsStarting(false);
                }
              }}
              disabled={isStarting}
              className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isStarting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : null}
              {isStarting ? "Starting…" : "Practise again"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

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
      className={[
        "border",
        highlight
          ? "bg-gradient-to-br from-blue-950/50 to-zinc-900 border-blue-900/50"
          : "bg-zinc-900/60 border-zinc-800",
      ].join(" ")}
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
              <RadialBar dataKey="value" cornerRadius={8} background={{ fill: "#27272a" }} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-4xl font-bold tabular-nums ${scoreColor(value)}`}>
              {value}
            </span>
            <span className="text-xs text-zinc-500">/ 100</span>
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm font-medium text-zinc-200">{label}</div>
          <div className="text-xs text-zinc-500 mt-1 max-w-[200px]">
            {description}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type Tone = "emerald" | "amber" | "red" | "violet";

function ListCard({
  title,
  icon,
  tone,
  items,
  emptyLabel,
}: {
  title: string;
  icon: React.ReactNode;
  tone: Tone;
  items: string[];
  emptyLabel: string;
}) {
  const toneBorder: Record<Tone, string> = {
    emerald: "border-emerald-900/40",
    amber: "border-amber-900/40",
    red: "border-red-900/40",
    violet: "border-violet-900/40",
  };
  const toneDot: Record<Tone, string> = {
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    red: "bg-red-400",
    violet: "bg-violet-400",
  };

  return (
    <Card className={`bg-zinc-900/60 ${toneBorder[tone]}`}>
      <CardContent className="pt-6 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-200">
          {icon}
          {title}
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-zinc-500 italic">{emptyLabel}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-zinc-300 leading-snug"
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

