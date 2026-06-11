"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  Loader2,
  ListChecks,
  Target,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Lightbulb,
  RefreshCw,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchGlobalReport,
  fetchSkillRadarHistory,
  generateGlobalReport,
  type GlobalReport,
  type SkillMatrixEntry,
  type SkillRadarAxis,
  type SkillRadarHistory,
} from "@/lib/api";
import { SkillRadarChart } from "@/components/charts/skill-radar-chart";
function statusIcon(status: string) {
  switch (status) {
    case "VERIFIED":
      return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    case "EXCEEDS_CLAIM":
      return <TrendingUp className="h-4 w-4 text-zinc-500" />;
    case "PARTIALLY_VERIFIED":
      return <AlertTriangle className="h-4 w-4 text-amber-500" />;
    default:
      return <XCircle className="h-4 w-4 text-red-500" />;
  }
}
function statusBadge(status: string) {
  const map: Record<string, { cls: string; label: string }> = {
    VERIFIED: {
      cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-600 dark:text-emerald-400",
      label: "Verified",
    },
    EXCEEDS_CLAIM: {
      cls: "border-zinc-500/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-600 dark:text-zinc-400",
      label: "Exceeds",
    },
    PARTIALLY_VERIFIED: {
      cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-600 dark:text-amber-400",
      label: "Partial",
    },
    NOT_VERIFIED: {
      cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-600 dark:text-red-400",
      label: "Not Verified",
    },
  };
  const m = map[status] ?? map.NOT_VERIFIED;
  return <Badge className={`text-[10px] ${m.cls}`}>{m.label}</Badge>;
}
export default function GlobalReportPage() {
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const [report, setReport] = useState<GlobalReport | null>(null);
  // Career-level skill radars are computed deterministically server-side
  // (no Gemini call) so they load alongside the Gemini-generated report
  // and show even before the report has been regenerated to include
  // recent sessions.
  const [radarHistory, setRadarHistory] = useState<SkillRadarHistory | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadReport = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const [r, radar] = await Promise.all([
      fetchGlobalReport(token),
      fetchSkillRadarHistory(token),
    ]);
    setReport(r);
    setRadarHistory(radar);
    setLoading(false);
  }, [getToken]);
  useEffect(() => {
    if (!isLoaded) return;
    void loadReport();
  }, [isLoaded, loadReport]);
  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const r = await generateGlobalReport(token);
      setReport(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };
  const handleStartInterview = () => {
    router.push("/interview/new");
  };
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 pt-24">
        {" "}
        <Loader2 className="h-8 w-8 text-primary animate-spin" />{" "}
        <p className="text-sm text-muted-foreground">
          Loading your career analysis...
        </p>{" "}
      </div>
    );
  }
  if (!report) {
    return (
      <div className="mx-auto max-w-2xl pt-16 flex flex-col items-center gap-6 text-center">
        {" "}
        <div className="flex h-16 w-16 items-center justify-center rounded-sm bg-primary/10 text-primary">
          {" "}
          <Target className="h-8 w-8" />{" "}
        </div>{" "}
        <h1 className="text-2xl font-bold text-foreground">
          Global Career Analysis
        </h1>{" "}
        <p className="text-muted-foreground max-w-md">
          {" "}
          This report synthesises your CV, profile, and every completed
          interview into one comprehensive career analysis. You need at least
          one evaluated interview.{" "}
        </p>{" "}
        {error && (
          <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-sm px-4 py-2">
            {" "}
            {error}{" "}
          </p>
        )}{" "}
        <Button
          onClick={handleGenerate}
          disabled={generating}
          className="gap-2"
        >
          {" "}
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ListChecks className="h-4 w-4" />
          )}{" "}
          {generating ? "Generating..." : "Generate Report"}
        </Button>{" "}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-5xl flex flex-col gap-8">
      {" "}
      {/* Header */}{" "}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {" "}
        <div className="flex flex-col gap-2">
          {" "}
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
            {" "}
            <ListChecks className="h-3.5 w-3.5" /> Global Career Analysis{" "}
          </div>{" "}
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {" "}
            {report.technicalIdentity}{" "}
          </h1>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Based on {report.interviewCount} interview
            {report.interviewCount > 1 ? "s" : ""} &middot; Last updated{" "}
            {new Date(report.updatedAt).toLocaleDateString()}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0 print:hidden">
          {" "}
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
            title="Open the print dialog — choose 'Save as PDF' to download"
          >
            {" "}
            <Download className="h-3.5 w-3.5" /> Download PDF
          </Button>{" "}
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerate}
            disabled={generating}
            className="gap-1.5"
          >
            {" "}
            <RefreshCw
              className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`}
            />{" "}
            Refresh
          </Button>{" "}
        </div>{" "}
      </div>{" "}
      {/* Score summary */}{" "}
      <div className="grid grid-cols-3 gap-4">
        {" "}
        <ScorePill
          label="CV Score"
          value={report.averageCvScore}
          hint="Your average CV analysis score (0–100) across all evaluated interviews."
        />{" "}
        <ScorePill
          label="Interview Score"
          value={report.averageInterviewScore}
          hint="Your average live-interview performance score (0–100) across all evaluated sessions."
        />{" "}
        <ScorePill
          label="Overall"
          value={report.averageOverallScore}
          highlight
          hint="Your average combined score (0–100) blending CV and interview performance across all sessions."
        />{" "}
      </div>{" "}
      {/* Executive summary */}{" "}
      <Card className="bg-card border-border">
        {" "}
        <CardHeader className="pb-3">
          {" "}
          <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
            {" "}
            <Target className="h-4 w-4 text-primary" /> Executive Summary{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
            {" "}
            {report.executiveSummary}{" "}
          </p>{" "}
        </CardContent>{" "}
      </Card>{" "}
      {/* Skill Verification Matrix */}{" "}
      <Card className="bg-card border-border overflow-hidden">
        {" "}
        <CardHeader className="pb-3">
          {" "}
          <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
            {" "}
            <CheckCircle2 className="h-4 w-4 text-primary" /> Skill Verification
            Matrix{" "}
            <InfoHint content="Compares the skill level you claimed (CV/profile) against what your interviews actually demonstrated, then flags each as verified, partial, exceeding, or unverified." />{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="p-0">
          {" "}
          <div className="overflow-x-auto">
            {" "}
            <table className="w-full text-sm">
              
              <thead>
                
                <tr className="border-b border-border bg-muted/30">
                  
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">
                    Skill
                  </th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">
                    {" "}
                    <span className="inline-flex items-center gap-1">
                      {" "}
                      Claimed{" "}
                      <InfoHint content="The proficiency level you stated for this skill in your CV or profile." />{" "}
                    </span>{" "}
                  </th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">
                    {" "}
                    <span className="inline-flex items-center gap-1">
                      {" "}
                      Verified{" "}
                      <InfoHint content="The proficiency level your interviews actually demonstrated for this skill." />{" "}
                    </span>{" "}
                  </th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">
                    {" "}
                    <span className="inline-flex items-center gap-1">
                      {" "}
                      Status{" "}
                      <InfoHint content="Verified = claim matched. Exceeds = you outperformed your claim. Partial = some evidence. Not Verified = no supporting evidence yet." />{" "}
                    </span>{" "}
                  </th>
                </tr>
              </thead>
              <tbody>
                
                {report.skillMatrix.map(
                  (entry: SkillMatrixEntry, i: number) => (
                    <tr
                      key={i}
                      className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors"
                    >
                      
                      <td className="px-4 py-2.5 font-medium text-foreground flex items-center gap-2">
                        {" "}
                        {statusIcon(entry.status)} {entry.skill}{" "}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {entry.claimedLevel}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {entry.verifiedLevel}
                      </td>
                      <td className="px-4 py-2.5">
                        {statusBadge(entry.status)}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>{" "}
          </div>{" "}
        </CardContent>{" "}
      </Card>{" "}
      {/* Career-level skill radars — averages every per-interview skillRating across the candidate's history, bucketed by category. Empty categories are hidden; the whole section is hidden when no category has enough data to plot. */}{" "}
      {radarHistory &&
        (radarHistory.technical.length >= 3 ||
          radarHistory.hr.length >= 3 ||
          radarHistory.coding.length >= 3 ||
          radarHistory.systemDesign.length >= 3) && (
          <section className="flex flex-col gap-4">
            {" "}
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              {" "}
              <ListChecks className="h-4 w-4 text-primary" /> Career-level skill
              radars{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {" "}
                · averaged across every interview you&apos;ve completed{" "}
              </span>{" "}
            </div>{" "}
            {radarHistory.technical.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.technical)}
                title="Technical interviews"
                description={`Average across ${maxSessions(radarHistory.technical)} Technical voice session${maxSessions(radarHistory.technical) === 1 ? "" : "s"}.`}
                accentColor="#34d399"
              />
            )}{" "}
            {radarHistory.hr.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.hr)}
                title="HR / behavioural interviews"
                description={`Average across ${maxSessions(radarHistory.hr)} behavioural session${maxSessions(radarHistory.hr) === 1 ? "" : "s"}.`}
                accentColor="#e879f9"
              />
            )}{" "}
            {radarHistory.coding.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.coding)}
                title="Live coding sessions"
                description={`Average across ${maxSessions(radarHistory.coding)} coding submission${maxSessions(radarHistory.coding) === 1 ? "" : "s"}.`}
                accentColor="#38bdf8"
              />
            )}{" "}
            {radarHistory.systemDesign.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.systemDesign)}
                title="System Design interviews"
                description={`Average across ${maxSessions(radarHistory.systemDesign)} design session${maxSessions(radarHistory.systemDesign) === 1 ? "" : "s"}.`}
                accentColor="#a78bfa"
              />
            )}{" "}
          </section>
        )}{" "}
      {/* Growth Gap */}{" "}
      {report.growthGap.length > 0 && (
        <Card className="bg-card border-border">
          {" "}
          <CardHeader className="pb-3">
            {" "}
            <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
              {" "}
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Growth Gap
              Analysis{" "}
            </CardTitle>{" "}
          </CardHeader>{" "}
          <CardContent className="flex flex-col gap-4">
            {" "}
            {report.growthGap.map((gap, i) => (
              <div
                key={i}
                className="rounded-sm border border-border bg-muted/20 p-4"
              >
                {" "}
                <div className="flex items-start justify-between gap-2 mb-2">
                  {" "}
                  <h4 className="text-sm font-semibold text-foreground">
                    {gap.area}
                  </h4>{" "}
                </div>{" "}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-2">
                  {" "}
                  <div>
                    {" "}
                    <span className="text-muted-foreground">
                      Self-assessment:{" "}
                    </span>{" "}
                    <span className="text-foreground font-medium">
                      {gap.selfAssessment}
                    </span>{" "}
                  </div>{" "}
                  <div>
                    {" "}
                    <span className="text-muted-foreground">
                      Observed:{" "}
                    </span>{" "}
                    <span className="text-foreground font-medium">
                      {gap.observed}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
                <div className="flex items-start gap-2 text-xs text-primary">
                  {" "}
                  <Lightbulb className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />{" "}
                  <span>{gap.recommendation}</span>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </CardContent>{" "}
        </Card>
      )}{" "}
      {/* The Roadmap */}{" "}
      <Card className=" border-primary/20">
        {" "}
        <CardHeader className="pb-3">
          {" "}
          <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
            {" "}
            <TrendingUp className="h-4 w-4 text-primary" /> The Roadmap{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <ol className="flex flex-col gap-3">
            {" "}
            {report.roadmap.map((item, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                {" "}
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold flex-shrink-0 mt-0.5">
                  {" "}
                  {i + 1}{" "}
                </span>{" "}
                <span className="text-muted-foreground leading-relaxed">
                  {item}
                </span>{" "}
              </li>
            ))}{" "}
          </ol>{" "}
        </CardContent>{" "}
      </Card>{" "}
      {/* Footer CTAs */}{" "}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
        {" "}
        <p className="text-xs text-muted-foreground">
          {" "}
          Generated {new Date(report.updatedAt).toLocaleString()}{" "}
        </p>{" "}
        <Button onClick={handleStartInterview} className="gap-2">
          {" "}
          <ArrowRight className="h-4 w-4" /> Take another interview
        </Button>{" "}
      </div>{" "}
    </div>
  );
} /** Adapter from the career-history axis shape to what SkillRadarChart wants. */
function toRadarDatums(axes: SkillRadarAxis[]) {
  return axes.map((a) => ({
    skill: a.skill,
    score: a.averageScore,
    summary: `Across ${a.sessionCount} session${a.sessionCount === 1 ? "" : "s"}`,
  }));
} /** Highest sessionCount among a radar's axes — used in the subtitle. */
function maxSessions(axes: SkillRadarAxis[]): number {
  return axes.reduce((max, a) => Math.max(max, a.sessionCount), 0);
}
function ScorePill({
  label,
  value,
  highlight = false,
  hint,
}: {
  label: string;
  value: number;
  highlight?: boolean;
  hint?: React.ReactNode;
}) {
  const color =
    value >= 80
      ? "text-emerald-500 dark:text-emerald-600 dark:text-emerald-400"
      : value >= 60
        ? "text-zinc-500 dark:text-zinc-600 dark:text-zinc-400"
        : value >= 40
          ? "text-amber-500 dark:text-amber-600 dark:text-amber-400"
          : "text-red-500 dark:text-red-600 dark:text-red-400";
  return (
    <Card
      className={highlight ? " border-primary/20" : "bg-card border-border"}
    >
      {" "}
      <CardContent className="pt-5 flex flex-col items-center gap-1">
        {" "}
        <span className={`text-3xl font-bold tabular-nums ${color}`}>
          {value}
        </span>{" "}
        <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          {" "}
          {label}{" "}
          {hint ? (
            <InfoHint content={hint} label={`About ${label}`} />
          ) : null}{" "}
        </span>{" "}
      </CardContent>{" "}
    </Card>
  );
}
