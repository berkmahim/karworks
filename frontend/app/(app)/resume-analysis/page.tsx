"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowRight,
  ChevronRight,
  FileSearch,
  Loader2,
  ListChecks,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { CvUploadCard } from "@/components/resume-analysis/cv-upload-card";
import {
  fetchCvAnalyses,
  type CvAnalysis,
} from "@/lib/api"; /** * /resume-analysis — history list of every CV analysis ever produced for the * authenticated user, newest first. * * The full "Deep CV Insight" report now lives on `/resume-analysis/[id]` so * each run is preserved, comparable over time, and addressable by URL. The * top of this page carries the self-contained upload dropzone so the user * can kick off another analysis without ever leaving the surface. */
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
  // Refetch whenever the tab regains focus so a fresh upload in another tab
  // (or a background regenerate) surfaces here without a manual reload.
  useEffect(() => {
    if (!isLoaded) return;
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [isLoaded, load]);
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 pt-24">
        {" "}
        <Loader2 className="h-8 w-8 text-primary animate-spin" />{" "}
        <p className="text-sm text-muted-foreground">
          {" "}
          Loading your CV analysis history...{" "}
        </p>{" "}
      </div>
    );
  }
  if (analyses.length === 0) {
    return <EmptyState onUploaded={load} />;
  }
  return (
    <div className="mx-auto max-w-5xl flex flex-col gap-8 pb-12">
      {" "}
      <Header onUploaded={load} />{" "}
      <ul className="flex flex-col gap-3">
        {" "}
        {analyses.map((a, i) => (
          <AnalysisRow key={a.id} analysis={a} isLatest={i === 0} />
        ))}{" "}
      </ul>{" "}
    </div>
  );
}
function Header({ onUploaded }: { onUploaded: () => void | Promise<void> }) {
  return (
    <div className="flex flex-col gap-5">
      {" "}
      <div className="flex flex-col gap-2">
        {" "}
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
          {" "}
          <ListChecks className="h-3.5 w-3.5" /> Deep CV Insight{" "}
        </div>{" "}
        <h1 className="flex items-center gap-1.5 text-3xl font-bold tracking-tight text-foreground">
          {" "}
          Your CV Analyses{" "}
          <InfoHint content="A history of every CV you've analysed, newest first. The number on each row is its overall market-fit score out of 100; the colour and label (Strong fit, Competitive, Needs work, Weak fit) summarise it at a glance. Click a row for the full report." />{" "}
        </h1>{" "}
        <p className="text-sm text-muted-foreground max-w-2xl">
          {" "}
          Every CV you upload is scored, dissected and archived. Click any row
          to open its full deep-insight report, or drop a new PDF below to run a
          fresh analysis without leaving this page.{" "}
        </p>{" "}
      </div>{" "}
      <CvUploadCard tone="compact" onUploaded={onUploaded} />{" "}
    </div>
  );
}
function AnalysisRow({
  analysis,
  isLatest,
}: {
  analysis: CvAnalysis;
  isLatest: boolean;
}) {
  const tone =
    analysis.overallScore >= 80
      ? {
          text: "text-emerald-500",
          bg: "bg-emerald-500/10",
          border: "border-emerald-500/30",
          label: "Strong fit",
        }
      : analysis.overallScore >= 65
        ? {
            text: "text-zinc-500",
            bg: "bg-zinc-500/10",
            border: "border-zinc-500/30",
            label: "Competitive",
          }
        : analysis.overallScore >= 45
          ? {
              text: "text-amber-500",
              bg: "bg-amber-500/10",
              border: "border-amber-500/30",
              label: "Needs work",
            }
          : {
              text: "text-red-500",
              bg: "bg-red-500/10",
              border: "border-red-500/30",
              label: "Weak fit",
            };
  return (
    <li>
      {" "}
      <Link href={`/resume-analysis/${analysis.id}`} className="block group">
        {" "}
        <Card className="transition-colors hover:border-primary/40">
          {" "}
          <CardContent className="flex items-center gap-4 p-4">
            {" "}
            <div
              className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-sm border ${tone.border} ${tone.bg}`}
            >
              {" "}
              <span className={`text-xl font-bold tabular-nums ${tone.text}`}>
                {" "}
                {analysis.overallScore}{" "}
              </span>{" "}
            </div>{" "}
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              {" "}
              <div className="flex flex-wrap items-center gap-2">
                {" "}
                <h3 className="text-sm font-semibold text-foreground">
                  {" "}
                  {new Date(analysis.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}{" "}
                </h3>{" "}
                {isLatest && (
                  <Badge className="text-[10px] border border-primary/30 bg-primary/10 text-primary">
                    {" "}
                    Latest{" "}
                  </Badge>
                )}{" "}
                <Badge
                  className={`text-[10px] border ${tone.border} ${tone.bg} ${tone.text}`}
                >
                  {" "}
                  {tone.label}{" "}
                </Badge>{" "}
                {analysis.source === "mock" && (
                  <Badge
                    className="text-[10px] border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-600 dark:text-amber-400"
                    title="This row was produced by the deterministic mock fallback (Gemini was unavailable). Re-run analysis once the engine is back."
                  >
                    {" "}
                    Placeholder{" "}
                  </Badge>
                )}{" "}
              </div>{" "}
              <p className="text-sm text-muted-foreground line-clamp-2">
                {" "}
                {analysis.marketFit}{" "}
              </p>{" "}
            </div>{" "}
            <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary flex-shrink-0 transition-colors" />{" "}
          </CardContent>{" "}
        </Card>{" "}
      </Link>{" "}
    </li>
  );
}
function EmptyState({
  onUploaded,
}: {
  onUploaded: () => void | Promise<void>;
}) {
  return (
    <div className="mx-auto max-w-2xl pt-12 flex flex-col items-center gap-6 text-center">
      {" "}
      <div className="flex h-16 w-16 items-center justify-center rounded-sm bg-primary/10 text-primary">
        {" "}
        <FileSearch className="h-8 w-8" />{" "}
      </div>{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <h1 className="text-2xl font-bold text-foreground">
          {" "}
          Unlock your Deep CV Insight{" "}
        </h1>{" "}
        <p className="text-muted-foreground max-w-md mx-auto">
          {" "}
          Drop your resume below. Gemini scores market fit, surfaces your
          strengths, calls out weaknesses, and drafts a targeted interview
          strategy — all without leaving this page.{" "}
        </p>{" "}
      </div>{" "}
      <CvUploadCard onUploaded={onUploaded} />{" "}
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
      >
        {" "}
        Back to dashboard <ArrowRight className="h-3.5 w-3.5" />{" "}
      </Link>{" "}
    </div>
  );
}
