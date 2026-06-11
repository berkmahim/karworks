"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  RefreshCw,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CvUploadCard } from "@/components/resume-analysis/cv-upload-card";
import { DeepInsightReport } from "@/components/resume-analysis/deep-insight-report";
import {
  fetchCvAnalysisById,
  regenerateCvAnalysis,
  type CvAnalysis,
} from "@/lib/api"; /** * /resume-analysis/[id] — dedicated detail page for one CV analysis run. * * Fetches the specific analysis by id (the backend enforces ownership so a * mismatched id simply 404s) and renders the full "Deep CV Insight" report. * The header provides a back link to the history list, a compact re-upload * dropzone and a "Re-run analysis" button that produces a new row rather * than mutating the one on screen. */
export default function ResumeAnalysisDetailPage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : (params.id as string);
  const { getToken, isLoaded } = useAuth();
  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const a = await fetchCvAnalysisById(id, token);
    setAnalysis(a);
    setLoading(false);
  }, [getToken, id]);
  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);
  const handleRegenerate = async () => {
    setRegenerating(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      // Regenerate produces a NEW row — surface the fresh one in place so the
      // user immediately sees the re-scored output. The list page picks up
      // both entries on its next focus refetch.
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
        {" "}
        <Loader2 className="h-8 w-8 text-primary animate-spin" />{" "}
        <p className="text-sm text-muted-foreground">
          {" "}
          {regenerating
            ? "Gemini is analysing your potential..."
            : "Loading your deep CV insight..."}{" "}
        </p>{" "}
      </div>
    );
  }
  if (!analysis) {
    return (
      <div className="mx-auto max-w-2xl pt-16 flex flex-col items-center gap-4 text-center">
        {" "}
        <h1 className="text-2xl font-bold text-foreground">
          {" "}
          Analysis not found{" "}
        </h1>{" "}
        <p className="text-sm text-muted-foreground">
          {" "}
          This CV analysis no longer exists, or it does not belong to your
          account. Head back to your history to pick another.{" "}
        </p>{" "}
        <Link
          href="/resume-analysis"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          {" "}
          <ArrowLeft className="h-3.5 w-3.5" /> Back to CV analyses{" "}
        </Link>{" "}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-8 pb-12">
      {" "}
      <Header
        createdAt={analysis.createdAt}
        onRegenerate={handleRegenerate}
        regenerating={regenerating}
        onUploaded={load}
      />{" "}
      {error && (
        <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-sm px-4 py-2">
          {" "}
          {error}{" "}
        </p>
      )}{" "}
      {analysis.source === "mock" && (
        <MockFallbackBanner
          onRegenerate={handleRegenerate}
          regenerating={regenerating}
        />
      )}{" "}
      <DeepInsightReport analysis={analysis} />{" "}
    </div>
  );
}
function Header({
  createdAt,
  onRegenerate,
  regenerating,
  onUploaded,
}: {
  createdAt: string;
  onRegenerate: () => void;
  regenerating: boolean;
  onUploaded: () => void | Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-4">
      {" "}
      <Link
        href="/resume-analysis"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary w-fit"
      >
        {" "}
        <ArrowLeft className="h-3.5 w-3.5" /> All CV analyses{" "}
      </Link>{" "}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {" "}
        <div className="flex flex-col gap-2">
          {" "}
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
            {" "}
            <ListChecks className="h-3.5 w-3.5" /> Deep CV Insight{" "}
          </div>{" "}
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {" "}
            Your Resume, Decoded{" "}
          </h1>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            A brutally honest breakdown of what your CV signals to senior hiring
            managers &middot; Analysed{" "}
            {new Date(createdAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {" "}
          <CvUploadCard tone="compact" onUploaded={onUploaded} />{" "}
          <Button
            variant="outline"
            size="sm"
            onClick={onRegenerate}
            disabled={regenerating}
            className="gap-1.5"
          >
            {" "}
            <RefreshCw
              className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`}
            />{" "}
            {regenerating ? "Gemini analysing..." : "Re-run analysis"}
          </Button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
} /** * Banner shown when the rendered analysis was produced by the deterministic * mock fallback (Gemini was unavailable at the time of upload). Without it, * a candidate could mistake the placeholder copy for a real evaluation. * * The CTA is the same "Re-run analysis" action as in the header, lifted up * here so the user doesn't have to hunt for it. */
function MockFallbackBanner({
  onRegenerate,
  regenerating,
}: {
  onRegenerate: () => void;
  regenerating: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3">
      {" "}
      <div className="flex items-start gap-3">
        {" "}
        <AlertTriangle className="h-4 w-4 mt-0.5 text-amber-600 dark:text-amber-600 dark:text-amber-400 flex-shrink-0" />{" "}
        <div className="flex flex-col gap-0.5">
          {" "}
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-700 dark:text-amber-300">
            {" "}
            This is a placeholder analysis{" "}
          </p>{" "}
          <p className="text-xs text-amber-700/80 dark:text-amber-700 dark:text-amber-300/80">
            {" "}
            Gemini was unavailable when this row was generated, so we filled it
            in with deterministic mock content. Re-run to get a real
            evaluation.{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <Button
        variant="outline"
        size="sm"
        onClick={onRegenerate}
        disabled={regenerating}
        className="gap-1.5 border-amber-500/60 text-amber-700 hover:text-amber-800 hover:bg-amber-500/15 dark:text-amber-700 dark:text-amber-300"
      >
        {" "}
        <RefreshCw
          className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`}
        />{" "}
        {regenerating ? "Re-running..." : "Re-run with Gemini"}
      </Button>{" "}
    </div>
  );
}
