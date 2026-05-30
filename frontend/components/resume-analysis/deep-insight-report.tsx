"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  Copy,
  Flame,
  Gauge,
  Lightbulb,
  BriefcaseBusiness,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import type {
  CvAnalysis,
  CvLinkedInOptimization,
  CvPortfolioIdea,
  CvRedFlag,
  CvStarStory,
  PortfolioIdeaDifficulty,
  RedFlagSeverity,
} from "@/lib/api";

/**
 * DeepInsightReport renders the full "Deep CV Insight" dashboard. Structure:
 *   1. Market-fit hero
 *   2. ATS pass probability + missing keywords
 *   3. Strengths / Weaknesses split
 *   4. Red-Flag Defence Shield
 *   5. STAR interview-story deck
 *   6. Personalised portfolio-idea garden
 *   7. Project architecture review
 *   8. LinkedIn optimisation package
 *   9. Interview-strategy playbook
 *
 * Every extended section is optional — if the underlying data is absent (e.g.
 * historical row produced before the expansion or a degraded Gemini response)
 * that card simply does not render rather than showing an empty shell.
 */
export function DeepInsightReport({ analysis }: { analysis: CvAnalysis }) {
  return (
    <div className="flex flex-col gap-8">
      <MarketFitHero score={analysis.overallScore} summary={analysis.marketFit} />

      {(analysis.atsScore !== undefined ||
        (analysis.atsMissingKeywords &&
          analysis.atsMissingKeywords.length > 0)) && (
        <AtsCard
          atsScore={analysis.atsScore}
          missingKeywords={analysis.atsMissingKeywords ?? []}
        />
      )}

      <section className="grid gap-6 md:grid-cols-2">
        <StrengthsCard strengths={analysis.strengths} />
        <WeaknessesCard weaknesses={analysis.weaknesses} />
      </section>

      {analysis.redFlags && analysis.redFlags.length > 0 && (
        <RedFlagsShield redFlags={analysis.redFlags} />
      )}

      {analysis.starStories && analysis.starStories.length > 0 && (
        <StarStoriesDeck stories={analysis.starStories} />
      )}

      {analysis.portfolioIdeas && analysis.portfolioIdeas.length > 0 && (
        <PortfolioIdeasGarden ideas={analysis.portfolioIdeas} />
      )}

      <ProjectArchitectureReview feedback={analysis.projectFeedback} />

      {analysis.linkedinOptimization && (
        <LinkedInPackage pkg={analysis.linkedinOptimization} />
      )}

      <InterviewStrategy
        weaknesses={analysis.weaknesses}
        growthAreas={analysis.growthAreas}
      />
    </div>
  );
}

// ── Shared: tiny copy-to-clipboard button with "Copied!" feedback ────────────
// Kept inline because it is the only callsite and pulling in a shared toast
// library would be premature abstraction. The 1800ms reset matches the rough
// blink-rate a user needs to feel the action registered.

function CopyButton({
  value,
  label = "Copy",
  size = "sm",
  variant = "outline",
  className = "",
}: {
  value: string;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "ghost" | "secondary";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API can be blocked in insecure contexts — swallow silently
      // so the UI stays calm; the user will just see no feedback.
    }
  }, [value]);

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      onClick={handleCopy}
      className={`gap-1.5 ${className}`}
      aria-live="polite"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-500" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          {label}
        </>
      )}
    </Button>
  );
}

// ── 1. Market-fit hero ───────────────────────────────────────────────────────

function MarketFitHero({ score, summary }: { score: number; summary: string }) {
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

  const pct = Math.min(100, Math.max(0, score));
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <Card className={`bg-gradient-to-br ${scoreTone.gradient} border-border`}>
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
            <span className={`text-5xl font-bold tabular-nums ${scoreTone.text}`}>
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

// ── 2. ATS pass probability ──────────────────────────────────────────────────

function AtsCard({
  atsScore,
  missingKeywords,
}: {
  atsScore?: number;
  missingKeywords: string[];
}) {
  const tone = useMemo(() => {
    const s = atsScore ?? 0;
    if (s >= 75)
      return {
        bar: "bg-emerald-500",
        text: "text-emerald-500",
        label: "Likely to pass",
      };
    if (s >= 55)
      return {
        bar: "bg-blue-500",
        text: "text-blue-500",
        label: "Borderline",
      };
    if (s >= 35)
      return {
        bar: "bg-amber-500",
        text: "text-amber-500",
        label: "Likely filtered",
      };
    return {
      bar: "bg-red-500",
      text: "text-red-500",
      label: "Will be filtered",
    };
  }, [atsScore]);

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-1.5">
          <Gauge className="h-4 w-4 text-primary" />
          ATS Pass Probability
          <InfoHint content="An ATS (Applicant Tracking System) is the software most companies use to auto-screen CVs before a human sees them. This estimates how likely your CV is to clear that filter for your target role, and flags the keywords it expects to find." />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {atsScore !== undefined && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Score vs. target role
              </span>
              <div className="flex items-center gap-2">
                <span className={`text-2xl font-bold tabular-nums ${tone.text}`}>
                  {atsScore}
                </span>
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-border overflow-hidden">
              <div
                className={`h-full ${tone.bar} transition-all duration-500`}
                style={{ width: `${Math.min(100, Math.max(0, atsScore))}%` }}
              />
            </div>
            <span className={`text-xs font-medium ${tone.text}`}>
              {tone.label}
            </span>
          </div>
        )}

        {missingKeywords.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h4 className="text-sm font-semibold text-foreground">
                  Missing critical keywords
                </h4>
                <p className="text-xs text-muted-foreground">
                  These are real, role-defining terms the ATS is likely scanning
                  for. Work them into the CV where honest to do so — never keyword-stuff.
                </p>
              </div>
              <CopyButton
                value={missingKeywords.join(", ")}
                label="Copy all"
                variant="outline"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {missingKeywords.map((k) => (
                <Badge
                  key={k}
                  className="border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-700 dark:text-amber-300 font-medium"
                >
                  {k}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── 3. Strengths / Weaknesses split ──────────────────────────────────────────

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
                <Badge className="gap-1 flex-shrink-0 text-[10px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-600 dark:text-emerald-400">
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
                <Badge className="gap-1 flex-shrink-0 text-[10px] border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-600 dark:text-red-400">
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

// ── 4. Red-Flag Defence Shield ───────────────────────────────────────────────

const SEVERITY_STYLES: Record<
  RedFlagSeverity,
  { border: string; bg: string; text: string; label: string }
> = {
  high: {
    border: "border-red-500/30",
    bg: "bg-red-500/5",
    text: "text-red-600 dark:text-red-600 dark:text-red-400",
    label: "High",
  },
  medium: {
    border: "border-amber-500/30",
    bg: "bg-amber-500/5",
    text: "text-amber-600 dark:text-amber-600 dark:text-amber-400",
    label: "Medium",
  },
  low: {
    border: "border-blue-500/30",
    bg: "bg-blue-500/5",
    text: "text-blue-600 dark:text-blue-600 dark:text-blue-400",
    label: "Low",
  },
};

function RedFlagsShield({ redFlags }: { redFlags: CvRedFlag[] }) {
  return (
    <Card className="bg-gradient-to-br from-red-500/5 via-card to-card border-red-500/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-red-500" />
          Red-Flag Defence Shield
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          These are the patterns a senior HR screener will probe. Each one pairs
          the risk with a first-person scripted answer you can rehearse verbatim
          — do not improvise on the day.
        </p>

        <ul className="flex flex-col gap-3">
          {redFlags.map((f, i) => {
            const tone = SEVERITY_STYLES[f.severity];
            return (
              <li
                key={i}
                className={`rounded-xl border ${tone.border} ${tone.bg} p-4 flex flex-col gap-3`}
              >
                <div className="flex items-start gap-3 justify-between">
                  <div className="flex items-start gap-2.5">
                    <Flame className={`h-4 w-4 mt-0.5 flex-shrink-0 ${tone.text}`} />
                    <p className="text-sm font-semibold text-foreground leading-relaxed">
                      {f.flag}
                    </p>
                  </div>
                  <Badge
                    className={`border ${tone.border} bg-transparent ${tone.text} text-[10px] flex-shrink-0`}
                  >
                    {tone.label}
                  </Badge>
                </div>
                <div className="rounded-lg bg-background/60 border border-border p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Your scripted defence
                    </span>
                    <CopyButton value={f.defense} label="Copy" variant="ghost" />
                  </div>
                  <p className="text-sm text-foreground leading-relaxed italic">
                    &ldquo;{f.defense}&rdquo;
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

// ── 5. STAR interview-story deck ─────────────────────────────────────────────

function StarStoriesDeck({ stories }: { stories: CvStarStory[] }) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          STAR Story Deck
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-sm text-muted-foreground">
          Ready-to-rehearse Situation · Task · Action · Result narratives drawn
          straight from your CV. Copy any card to your notes and practise
          narrating it out loud — behavioural rounds reward crisp delivery.
        </p>

        <ol className="flex flex-col gap-4">
          {stories.map((s, i) => {
            const plain =
              `Project: ${s.project}\n\n` +
              `Situation: ${s.situation}\n\n` +
              `Task: ${s.task}\n\n` +
              `Action: ${s.action}\n\n` +
              `Result: ${s.result}`;
            return (
              <li
                key={i}
                className="rounded-xl border border-border bg-gradient-to-br from-primary/[0.03] to-transparent p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                      {i + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-foreground">
                      {s.project}
                    </h4>
                  </div>
                  <CopyButton value={plain} label="Copy story" />
                </div>
                <dl className="grid gap-2 md:grid-cols-2">
                  <StarRow label="Situation" value={s.situation} />
                  <StarRow label="Task" value={s.task} />
                  <StarRow label="Action" value={s.action} />
                  <StarRow label="Result" value={s.result} tone="success" />
                </dl>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

function StarRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "success";
}) {
  return (
    <div
      className={`rounded-lg border px-3 py-2 flex flex-col gap-1 ${
        tone === "success"
          ? "border-emerald-500/25 bg-emerald-500/5"
          : "border-border bg-background/50"
      }`}
    >
      <dt
        className={`text-[10px] font-semibold uppercase tracking-widest ${
          tone === "success" ? "text-emerald-600 dark:text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
        }`}
      >
        {label}
      </dt>
      <dd className="text-sm text-foreground leading-relaxed">{value}</dd>
    </div>
  );
}

// ── 6. Portfolio idea garden ─────────────────────────────────────────────────

const DIFFICULTY_STYLES: Record<
  PortfolioIdeaDifficulty,
  { border: string; text: string; label: string }
> = {
  easy: {
    border: "border-emerald-500/30",
    text: "text-emerald-600 dark:text-emerald-600 dark:text-emerald-400",
    label: "Easy",
  },
  medium: {
    border: "border-blue-500/30",
    text: "text-blue-600 dark:text-blue-600 dark:text-blue-400",
    label: "Medium",
  },
  hard: {
    border: "border-purple-500/30",
    text: "text-purple-600 dark:text-purple-400",
    label: "Hard",
  },
};

function PortfolioIdeasGarden({ ideas }: { ideas: CvPortfolioIdea[] }) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <Wrench className="h-4 w-4 text-primary" />
          Portfolio Projects Built for You
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Each idea is personalised to attack one of your declared weaknesses or
          growth areas. Pick the highest-leverage one, timebox a weekend, and
          ship a README that explains <em>why</em> you made each trade-off.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {ideas.map((idea, i) => {
            const tone = DIFFICULTY_STYLES[idea.difficulty];
            return (
              <article
                key={i}
                className="rounded-xl border border-border bg-background/40 p-4 flex flex-col gap-3"
              >
                <header className="flex items-start justify-between gap-3">
                  <h4 className="text-sm font-semibold text-foreground leading-snug">
                    {idea.title}
                  </h4>
                  <Badge
                    className={`border ${tone.border} bg-transparent ${tone.text} text-[10px] flex-shrink-0`}
                  >
                    {tone.label}
                  </Badge>
                </header>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {idea.description}
                </p>
                {idea.skillsPracticed.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {idea.skillsPracticed.map((skill) => (
                      <Badge
                        key={skill}
                        className="border border-border bg-background text-foreground font-normal text-[10px]"
                      >
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="rounded-lg border border-primary/20 bg-primary/[0.04] px-3 py-2">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-primary">
                      Why it helps:{" "}
                    </span>
                    {idea.whyItHelps}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── 7. Project architecture review ───────────────────────────────────────────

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

// ── 8. LinkedIn optimisation package ─────────────────────────────────────────

function LinkedInPackage({ pkg }: { pkg: CvLinkedInOptimization }) {
  const fullPackage =
    `Headline:\n${pkg.headline}\n\n` +
    `About:\n${pkg.aboutSection}\n\n` +
    `Experience bullets:\n${pkg.experienceBullets.map((b) => `• ${b}`).join("\n")}`;

  return (
    <Card className="bg-gradient-to-br from-blue-500/5 via-card to-card border-blue-500/20">
      <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3">
        <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
          <BriefcaseBusiness className="h-4 w-4 text-blue-500" />
          One-Click LinkedIn Optimisation
        </CardTitle>
        <CopyButton value={fullPackage} label="Copy full package" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Copy-ready content derived straight from your CV. Paste the headline
          and About section into LinkedIn today — the longer it sits on the
          platform, the more search signal it accumulates.
        </p>

        <PackageBlock
          label="Headline"
          value={pkg.headline}
          subtitle="Pops up right under your name — make this the single sharpest sentence on your profile."
        />

        <PackageBlock
          label="About section"
          value={pkg.aboutSection}
          subtitle="Paste into the About editor. First-person voice, 1-3 short paragraphs, zero buzzword salad."
          multiline
        />

        <div className="rounded-xl border border-border bg-background/50 p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Experience bullets
              </span>
              <span className="text-xs text-muted-foreground">
                Drop each under the relevant role. Lead with the outcome, back
                it with the mechanism.
              </span>
            </div>
            <CopyButton
              value={pkg.experienceBullets.map((b) => `• ${b}`).join("\n")}
              label="Copy bullets"
              variant="ghost"
            />
          </div>
          <ul className="flex flex-col gap-2">
            {pkg.experienceBullets.map((b, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2"
              >
                <ClipboardCopy className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground leading-relaxed flex-1">
                  {b}
                </span>
                <CopyButton value={b} label="Copy" variant="ghost" />
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function PackageBlock({
  label,
  value,
  subtitle,
  multiline = false,
}: {
  label: string;
  value: string;
  subtitle?: string;
  multiline?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/50 p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {label}
          </span>
          {subtitle && (
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          )}
        </div>
        <CopyButton value={value} label="Copy" variant="ghost" />
      </div>
      <p
        className={`text-sm text-foreground leading-relaxed ${
          multiline ? "whitespace-pre-line" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

// ── 9. Interview strategy playbook ───────────────────────────────────────────

function InterviewStrategy({
  weaknesses,
  growthAreas,
}: {
  weaknesses: string[];
  growthAreas: string[];
}) {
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
          The ElevenLabs interviewer has access to this analysis and will probe
          the weaknesses below. Rehearse the answers <em>before</em> you start —
          don&apos;t let the AI find you off-guard.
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
