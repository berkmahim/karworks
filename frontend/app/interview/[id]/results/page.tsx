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
  TrendingUp,
} from "lucide-react";
import { fetchEvaluation, createInterview, type InterviewEvaluation } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TopNav } from "@/components/layout/top-nav";

function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-500 dark:text-emerald-400";
  if (score >= 60) return "text-blue-500 dark:text-blue-400";
  if (score >= 40) return "text-amber-500 dark:text-amber-400";
  return "text-red-500 dark:text-red-400";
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

  const interviewId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;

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

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="flex flex-col items-center justify-center gap-6 px-4 pt-32">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <div className="text-center">
            <h1 className="text-xl font-semibold text-foreground">Analysing your interview...</h1>
            <p className="text-sm text-muted-foreground mt-2 max-w-md">
              Cross-referencing your CV with the conversation. This usually takes 10-20 seconds.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !evaluation) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="flex flex-col items-center justify-center gap-4 px-4 pt-32">
          <AlertTriangle className="w-10 h-10 text-amber-500" />
          <h1 className="text-xl font-semibold text-foreground">Evaluation unavailable</h1>
          <p className="text-sm text-muted-foreground max-w-md text-center">
            {error ?? "We couldn't find the scorecard for this interview."}
          </p>
          <Button variant="outline" onClick={() => router.push("/dashboard")} className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back to dashboard
          </Button>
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
              <Sparkles className="w-3.5 h-3.5" /> Deep Evaluation Scorecard
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Your interview results
            </h1>
            <p className="text-sm text-muted-foreground">
              Generated from your CV, your declared profile and the live conversation transcript.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard")}
            className="gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Button>
        </div>

        {/* ── Scores row ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ScoreRadial label="CV Score" value={evaluation.cvScore} description="How strong your CV reads on its own." />
          <ScoreRadial label="Interview Score" value={evaluation.interviewScore} description="How well you performed in the conversation." />
          <ScoreRadial label="Overall" value={evaluation.overallScore} description="Weighted synthesis of both signals." highlight />
        </div>

        {/* ── Pros / Cons row ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ListCard
            title="Strengths"
            icon={<ThumbsUp className="w-4 h-4 text-emerald-500" />}
            tone="emerald"
            items={evaluation.pros}
            emptyLabel="No standout strengths identified."
          />
          <ListCard
            title="Areas to Improve"
            icon={<ThumbsDown className="w-4 h-4 text-amber-500" />}
            tone="amber"
            items={evaluation.cons}
            emptyLabel="No major weaknesses flagged."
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
          />
          <ListCard
            title="Hidden Strengths"
            icon={<Sparkles className="w-4 h-4 text-violet-500" />}
            tone="violet"
            items={evaluation.hiddenStrengths}
            emptyLabel="No bonus signals found beyond the CV."
          />
        </div>

        {/* ── Detailed feedback ── */}
        <Card className="bg-card border-border">
          <CardContent className="pt-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <FileText className="w-4 h-4 text-primary" />
              Detailed feedback
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {evaluation.detailedFeedback}
            </p>
          </CardContent>
        </Card>

        {/* ── Footer CTA ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Generated {new Date(evaluation.createdAt).toLocaleString()}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => router.push("/dashboard")} className="gap-2">
              Back to dashboard
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push("/reports/global")}
              className="gap-2"
            >
              <TrendingUp className="w-4 h-4" /> View My Full Career Analysis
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
              className="gap-2"
            >
              {isStarting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isStarting ? "Starting..." : "Practise again"}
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
      className={
        highlight
          ? "bg-gradient-to-br from-primary/5 to-card border-primary/20"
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
              <RadialBar dataKey="value" cornerRadius={8} background={{ fill: "hsl(var(--muted))" }} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-4xl font-bold tabular-nums ${scoreColor(value)}`}>
              {value}
            </span>
            <span className="text-xs text-muted-foreground">/ 100</span>
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm font-medium text-foreground">{label}</div>
          <div className="text-xs text-muted-foreground mt-1 max-w-[200px]">{description}</div>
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
    emerald: "border-emerald-500/20",
    amber: "border-amber-500/20",
    red: "border-red-500/20",
    violet: "border-violet-500/20",
  };
  const toneDot: Record<Tone, string> = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
    violet: "bg-violet-500",
  };

  return (
    <Card className={`bg-card ${toneBorder[tone]}`}>
      <CardContent className="pt-6 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {icon}
          {title}
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">{emptyLabel}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground leading-snug">
                <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${toneDot[tone]}`} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
