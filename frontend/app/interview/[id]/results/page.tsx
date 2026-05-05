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
  ChevronDown,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  Quote,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from "lucide-react";
import {
  fetchEvaluation,
  type InterviewEvaluation,
  type QuestionFeedback,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TopNav } from "@/components/layout/top-nav";
import { LinkedInShareButton } from "@/components/interview/linkedin-share-button";
import { cn } from "@/lib/utils";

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

        {/* ── Per-question coaching ── */}
        {evaluation.questionFeedback && evaluation.questionFeedback.length > 0 ? (
          <QuestionFeedbackSection items={evaluation.questionFeedback} />
        ) : null}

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
              onClick={() => router.push("/interview/new")}
              className="gap-2"
            >
              Practise again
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
    chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    ring: "ring-emerald-500/20",
  },
  adequate: {
    dot: "bg-blue-500",
    label: "Adequate",
    chip: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
    ring: "ring-blue-500/20",
  },
  weak: {
    dot: "bg-amber-500",
    label: "Needs work",
    chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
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
function QuestionFeedbackSection({ items }: { items: QuestionFeedback[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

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
                      icon={<Sparkles className="w-3.5 h-3.5" />}
                      label="A stronger answer"
                      tone="violet"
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

type FeedbackBlockTone = "muted" | "emerald" | "blue" | "amber" | "violet";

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
    labelColor: "text-emerald-600 dark:text-emerald-400",
  },
  blue: {
    border: "border-blue-500/20",
    bg: "bg-blue-500/5",
    iconColor: "text-blue-500",
    labelColor: "text-blue-600 dark:text-blue-400",
  },
  amber: {
    border: "border-amber-500/20",
    bg: "bg-amber-500/5",
    iconColor: "text-amber-500",
    labelColor: "text-amber-600 dark:text-amber-400",
  },
  violet: {
    border: "border-violet-500/20",
    bg: "bg-violet-500/5",
    iconColor: "text-violet-500",
    labelColor: "text-violet-600 dark:text-violet-400",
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
