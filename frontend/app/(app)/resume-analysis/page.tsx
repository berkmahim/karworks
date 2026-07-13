"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronRight,
  FileSearch,
  Loader2,
  ListChecks,
  Sparkles,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { InfoHint } from "@/components/ui/info-hint";
import { CvUploadCard } from "@/components/resume-analysis/cv-upload-card";
import {
  fetchCvAnalyses,
  type CvAnalysis,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

/**
 * /resume-analysis — history list of every CV analysis produced for the
 * authenticated user, newest first. The full Deep CV Insight report lives
 * on `/resume-analysis/[id]`. This page carries the upload dropzone + the
 * list of past analyses.
 */
export default function ResumeAnalysisPage() {
  const { getToken, isLoaded } = useAuth();
  const [analyses, setAnalyses] = useState<CvAnalysis[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const list = await fetchCvAnalyses(token);
    setAnalyses(list);
    setLoading(false);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);

  useEffect(() => {
    if (!isLoaded) return;
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [isLoaded, load]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 pt-24">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl"
          style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
        >
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: ACCENT }} />
        </div>
        <p className="text-sm text-muted-foreground">
          Loading your CV analysis history…
        </p>
      </div>
    );
  }

  if (analyses.length === 0) {
    return <EmptyState onUploaded={load} />;
  }

  const stats = {
    total: analyses.length,
    best: Math.max(...analyses.map((a) => a.overallScore)),
    latest: analyses[0]?.overallScore ?? 0,
    avg: Math.round(
      analyses.reduce((s, a) => s + a.overallScore, 0) / analyses.length,
    ),
  };

  return (
    <div
      className="mx-auto flex max-w-5xl flex-col gap-6 pb-12"
      style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}
    >
      <Header stats={stats} onUploaded={load} />
      <AnalysisList analyses={analyses} />
    </div>
  );
}

/* ── Header ─────────────────────────────────────────────────────────── */

function Header({
  stats,
  onUploaded,
}: {
  stats: { total: number; best: number; latest: number; avg: number };
  onUploaded: () => void | Promise<void>;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      <div
        className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})` }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
            >
              <ListChecks className="h-4 w-4" style={{ color: ACCENT }} />
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Deep CV Insight
            </p>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            Your <span className="kw-gradient-text">CV Analyses</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Every CV you upload is scored, dissected, and archived. Click any
            row for the full deep-insight report, or drop a new PDF to run a
            fresh analysis.{" "}
            <InfoHint
              content="A history of every CV you've analysed, newest first. The number on each row is its overall market-fit score out of 100; the colour and label (Strong fit, Competitive, Needs work, Weak fit) summarise it at a glance."
              label="About CV analyses"
            />
          </p>
        </div>
        <div className="grid min-w-[260px] gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:grid-cols-3">
          <StatTile label="Latest" value={stats.latest} />
          <StatTile label="Best" value={stats.best} />
          <StatTile label="Average" value={stats.avg} />
        </div>
      </div>
      <div className="relative mt-6">
        <CvUploadCard tone="compact" onUploaded={onUploaded} />
      </div>
    </motion.div>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-center">
      <p className="text-2xl font-bold tabular-nums tracking-tight">{value}</p>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

/* ── Analysis list ──────────────────────────────────────────────────── */

function AnalysisList({ analyses }: { analyses: CvAnalysis[] }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">History</h2>
        <span className="text-sm text-muted-foreground">
          {analyses.length} {analyses.length === 1 ? "analysis" : "analyses"}
        </span>
      </div>
      <ul className="flex flex-col gap-3">
        {analyses.map((a, i) => (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.05 }}
          >
            <AnalysisRow analysis={a} isLatest={i === 0} />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function AnalysisRow({
  analysis,
  isLatest,
}: {
  analysis: CvAnalysis;
  isLatest: boolean;
}) {
  const tone = getScoreTone(analysis.overallScore);

  return (
    <Link
      href={`/resume-analysis/${analysis.id}`}
      className="group block rounded-xl border border-border bg-card p-5 transition-all hover:border-foreground/20 hover:shadow-md"
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl border ${tone.border} ${tone.bg}`}
        >
          <span className={`text-xl font-bold tabular-nums ${tone.text}`}>
            {analysis.overallScore}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {new Date(analysis.createdAt).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </h3>
            {isLatest && (
              <span className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                <Sparkles className="h-2.5 w-2.5" />
                Latest
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] ${tone.border} ${tone.bg} ${tone.text}`}
            >
              {tone.icon}
              {tone.label}
            </span>
            {analysis.source === "mock" && (
              <span
                className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-warning"
                title="This row was produced by the deterministic mock fallback (Gemini was unavailable). Re-run analysis once the engine is back."
              >
                <AlertCircle className="h-2.5 w-2.5" />
                Placeholder
              </span>
            )}
          </div>
          <p className="mt-2 line-clamp-2 text-sm leading-5 text-muted-foreground">
            {analysis.marketFit}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 flex-shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-foreground" />
      </div>
    </Link>
  );
}

/* ── Empty state ────────────────────────────────────────────────────── */

function EmptyState({
  onUploaded,
}: {
  onUploaded: () => void | Promise<void>;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="mx-auto flex max-w-2xl flex-col items-center gap-6 pt-12 text-center"
      style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}
    >
      <div
        className="flex h-16 w-16 items-center justify-center rounded-2xl"
        style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
      >
        <FileSearch className="h-8 w-8" style={{ color: ACCENT }} />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Unlock your <span className="kw-gradient-text">Deep CV Insight</span>
        </h1>
        <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
          Drop your resume below. Gemini scores market fit, surfaces your
          strengths, calls out weaknesses, and drafts a targeted interview
          strategy — all without leaving this page.
        </p>
      </div>
      <CvUploadCard onUploaded={onUploaded} />
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Back to dashboard <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </motion.div>
  );
}

/* ── Score tone helper ──────────────────────────────────────────────── */

function getScoreTone(score: number): {
  text: string;
  bg: string;
  border: string;
  label: string;
  icon: React.ReactNode;
} {
  if (score >= 80) {
    return {
      text: "text-success",
      bg: "bg-success/10",
      border: "border-success/30",
      label: "Strong fit",
      icon: <TrendingUp className="h-2.5 w-2.5" />,
    };
  }
  if (score >= 65) {
    return {
      text: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/30",
      label: "Competitive",
      icon: <Sparkles className="h-2.5 w-2.5" />,
    };
  }
  if (score >= 45) {
    return {
      text: "text-warning",
      bg: "bg-warning/10",
      border: "border-warning/30",
      label: "Needs work",
      icon: <AlertCircle className="h-2.5 w-2.5" />,
    };
  }
  return {
    text: "text-destructive",
    bg: "bg-destructive/10",
    border: "border-destructive/30",
    label: "Weak fit",
    icon: <AlertCircle className="h-2.5 w-2.5" />,
  };
}