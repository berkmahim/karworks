"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  Loader2,
  Sparkles,
  Target,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Rocket,
  RefreshCw,
  FileSearch,
  ArrowRight,
  ShieldAlert,
  Lightbulb,
  Compass,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  fetchCvAnalysis,
  regenerateCvAnalysis,
  type CvAnalysis,
} from "@/lib/api";

/**
 * /resume-analysis — interactive "Deep Insight" web report.
 *
 * Not a PDF export. This page is the primary surface for the CV Analysis
 * feature: a breathtaking dashboard that shows the candidate their market-fit
 * score, side-by-side strengths vs. weaknesses, deep project review, and a
 * suggested interview strategy the ElevenLabs AI will drill them on.
 */
export default function ResumeAnalysisPage() {
  const { getToken, isLoaded } = useAuth();
  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const a = await fetchCvAnalysis(token);
    setAnalysis(a);
    setLoading(false);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);

  // Refetch whenever the tab regains focus so a fresh upload in another
  // tab (or on the profile page) surfaces here without a manual reload.
  useEffect(() => {
    if (!isLoaded) return;
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [isLoaded, load]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const fresh = await regenerateCvAnalysis(token);
      setAnalysis(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Regeneration failed");
    } finally {
      setRegenerating(false);
    }
  };

  if (loading || regenerating) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 pt-24">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">
          {regenerating
            ? "Gemini is analysing your potential..."
            : "Loading your deep CV insight..."}
        </p>
      </div>
    );
  }

  if (!analysis) {
    return <EmptyState />;
  }

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-8 pb-12">
      <Header
        createdAt={analysis.createdAt}
        onRegenerate={handleRegenerate}
        regenerating={regenerating}
      />

      {error && (
        <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2">
          {error}
        </p>
      )}

      <MarketFitHero score={analysis.overallScore} summary={analysis.marketFit} />

      <section className="grid gap-6 md:grid-cols-2">
        <StrengthsCard strengths={analysis.strengths} />
        <WeaknessesCard weaknesses={analysis.weaknesses} />
      </section>

      <ProjectArchitectureReview feedback={analysis.projectFeedback} />

      <InterviewStrategy
        weaknesses={analysis.weaknesses}
        growthAreas={analysis.growthAreas}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subsections
// ---------------------------------------------------------------------------

function Header({
  createdAt,
  onRegenerate,
  regenerating,
}: {
  createdAt: string;
  onRegenerate: () => void;
  regenerating: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Deep CV Insight
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Your Resume, Decoded
        </h1>
        <p className="text-sm text-muted-foreground">
          A brutally honest breakdown of what your CV signals to senior hiring
          managers &middot; Last analysed{" "}
          {new Date(createdAt).toLocaleDateString()}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={onRegenerate}
        disabled={regenerating}
        className="gap-1.5 flex-shrink-0"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`}
        />
        {regenerating ? "Gemini analysing..." : "Re-run analysis"}
      </Button>
    </div>
  );
}

function MarketFitHero({
  score,
  summary,
}: {
  score: number;
  summary: string;
}) {
  const scoreTone = useMemo(() => {
    if (score >= 80)
      return {
        ring: "stroke-emerald-500",
        text: "text-emerald-500",
        label: "Strong fit",
        gradient: "from-emerald-500/10 via-card to-card",
      };
    if (score >= 65)
      return {
        ring: "stroke-blue-500",
        text: "text-blue-500",
        label: "Competitive",
        gradient: "from-blue-500/10 via-card to-card",
      };
    if (score >= 45)
      return {
        ring: "stroke-amber-500",
        text: "text-amber-500",
        label: "Needs work",
        gradient: "from-amber-500/10 via-card to-card",
      };
    return {
      ring: "stroke-red-500",
      text: "text-red-500",
      label: "Weak fit",
      gradient: "from-red-500/10 via-card to-card",
    };
  }, [score]);

  // Clamp for the SVG math, but show the raw score in the centre.
  const pct = Math.min(100, Math.max(0, score));
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <Card
      className={`bg-gradient-to-br ${scoreTone.gradient} border-border`}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" /> Overall Market Fit
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-8 md:grid-cols-[auto,1fr] items-center">
        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 180 180"
            className="h-44 w-44 -rotate-90"
            aria-label={`Overall market fit score ${score} out of 100`}
          >
            <circle
              cx="90"
              cy="90"
              r={radius}
              className="stroke-border"
              strokeWidth="12"
              fill="none"
            />
            <circle
              cx="90"
              cy="90"
              r={radius}
              className={scoreTone.ring}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: "stroke-dashoffset 600ms ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`text-5xl font-bold tabular-nums ${scoreTone.text}`}
            >
              {score}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              / 100
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Badge
            className={`w-fit text-[11px] border ${scoreTone.text.replace(
              "text-",
              "border-",
            )}/30 bg-transparent ${scoreTone.text}`}
          >
            {scoreTone.label}
          </Badge>
          <h3 className="text-xl font-semibold text-foreground">
            Where you stand today
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
            {summary}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function StrengthsCard({ strengths }: { strengths: string[] }) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          Technical Strengths
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {strengths.length === 0 ? (
            <li className="text-sm text-muted-foreground italic">
              No strengths detected yet — re-run the analysis once your CV is more complete.
            </li>
          ) : (
            strengths.map((s, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-lg border border-emerald-500/15 bg-emerald-500/5 px-3 py-2.5"
              >
                <Badge className="gap-1 flex-shrink-0 text-[10px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Strength
                </Badge>
                <p className="text-sm text-foreground leading-relaxed">{s}</p>
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}

function WeaknessesCard({ weaknesses }: { weaknesses: string[] }) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-red-500" />
          Critical Weaknesses
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {weaknesses.length === 0 ? (
            <li className="text-sm text-muted-foreground italic">
              No critical weaknesses surfaced — impressive baseline.
            </li>
          ) : (
            weaknesses.map((w, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-lg border border-red-500/15 bg-red-500/5 px-3 py-2.5"
              >
                <Badge className="gap-1 flex-shrink-0 text-[10px] border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-3 w-3" /> Gap
                </Badge>
                <p className="text-sm text-foreground leading-relaxed">{w}</p>
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}

function ProjectArchitectureReview({ feedback }: { feedback: string }) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <Compass className="h-4 w-4 text-primary" />
          Project Architecture Review
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5">
          <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">
            {feedback}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function InterviewStrategy({
  weaknesses,
  growthAreas,
}: {
  weaknesses: string[];
  growthAreas: string[];
}) {
  // The "suggested strategy" fuses the top weakness with the top growth area.
  // Presented as an ordered playbook the candidate can take straight into
  // their next practice interview.
  const plays = useMemo(() => {
    const items: { title: string; body: string; tone: "warn" | "grow" }[] = [];
    weaknesses.slice(0, 3).forEach((w) => {
      items.push({
        title: "Expect an adversarial probe",
        body: `The AI interviewer will hunt for this exact gap: "${w}" — prepare a crisp, evidence-backed answer before you start.`,
        tone: "warn",
      });
    });
    growthAreas.slice(0, 3).forEach((g) => {
      items.push({
        title: "Invest before the next session",
        body: `Spend focused practice time on "${g}" — a single concrete example you can narrate end-to-end is worth more than ten shallow mentions.`,
        tone: "grow",
      });
    });
    return items;
  }, [weaknesses, growthAreas]);

  return (
    <Card className="bg-gradient-to-br from-primary/5 to-card border-primary/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <Rocket className="h-4 w-4 text-primary" />
          Suggested Interview Strategy
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          The ElevenLabs interviewer has access to this analysis and will
          probe the weaknesses below. Rehearse the answers <em>before</em> you
          start — don&apos;t let the AI find you off-guard.
        </p>

        <ol className="flex flex-col gap-3">
          {plays.map((play, i) => (
            <li
              key={i}
              className="flex items-start gap-4 rounded-xl border border-border bg-card px-4 py-3"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold flex-shrink-0">
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  {play.tone === "warn" ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  ) : (
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  )}
                  <h4 className="text-sm font-semibold text-foreground">
                    {play.title}
                  </h4>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {play.body}
                </p>
              </div>
            </li>
          ))}
          {plays.length === 0 && (
            <li className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lightbulb className="h-4 w-4 text-primary mt-0.5" />
              <span>
                Not enough signal to build a targeted strategy — upload a more
                detailed CV to unlock personalised coaching.
              </span>
            </li>
          )}
        </ol>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-primary/10">
          <p className="text-xs text-muted-foreground">
            Ready to test yourself against these exact probes?
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Start a practice interview
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto max-w-2xl pt-16 flex flex-col items-center gap-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <FileSearch className="h-8 w-8" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">
        No CV Analysis yet
      </h1>
      <p className="text-muted-foreground max-w-md">
        Upload a resume on your profile to unlock the Deep Insight report —
        market fit score, strengths, weaknesses, project review and a
        targeted interview strategy.
      </p>
      <Link
        href="/profile/setup"
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Upload your CV
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
