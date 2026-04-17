"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  Loader2,
  Sparkles,
  Target,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Lightbulb,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TopNav } from "@/components/layout/top-nav";
import {
  fetchGlobalReport,
  generateGlobalReport,
  createInterview,
  type GlobalReport,
  type SkillMatrixEntry,
} from "@/lib/api";

function statusIcon(status: string) {
  switch (status) {
    case "VERIFIED":
      return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    case "EXCEEDS_CLAIM":
      return <TrendingUp className="h-4 w-4 text-blue-500" />;
    case "PARTIALLY_VERIFIED":
      return <AlertTriangle className="h-4 w-4 text-amber-500" />;
    default:
      return <XCircle className="h-4 w-4 text-red-500" />;
  }
}

function statusBadge(status: string) {
  const map: Record<string, { cls: string; label: string }> = {
    VERIFIED: { cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", label: "Verified" },
    EXCEEDS_CLAIM: { cls: "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400", label: "Exceeds" },
    PARTIALLY_VERIFIED: { cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400", label: "Partial" },
    NOT_VERIFIED: { cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400", label: "Not Verified" },
  };
  const m = map[status] ?? map.NOT_VERIFIED;
  return <Badge className={`text-[10px] ${m.cls}`}>{m.label}</Badge>;
}

export default function GlobalReportPage() {
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const [report, setReport] = useState<GlobalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startingInterview, setStartingInterview] = useState(false);

  const loadReport = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const r = await fetchGlobalReport(token);
    setReport(r);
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

  const handleStartInterview = async () => {
    setStartingInterview(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const id = await createInterview(token);
      router.push(`/interview/${id}`);
    } catch {
      setStartingInterview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="flex flex-col items-center justify-center gap-4 pt-32">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Loading your career analysis...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav />
        <div className="mx-auto max-w-2xl px-4 pt-20 flex flex-col items-center gap-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Target className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Global Career Analysis</h1>
          <p className="text-muted-foreground max-w-md">
            This report synthesises your CV, profile, and every completed interview into one
            comprehensive career analysis. You need at least one evaluated interview.
          </p>
          {error && (
            <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => router.push("/dashboard")} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </Button>
            <Button onClick={handleGenerate} disabled={generating} className="gap-2">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "Generating..." : "Generate Report"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Report exists — render the executive view ──

  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <div className="mx-auto max-w-5xl px-4 py-10 flex flex-col gap-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Global Career Analysis
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {report.technicalIdentity}
            </h1>
            <p className="text-sm text-muted-foreground">
              Based on {report.interviewCount} interview{report.interviewCount > 1 ? "s" : ""} &middot; Last updated {new Date(report.updatedAt).toLocaleDateString()}
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")} className="gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Button>
            <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating} className="gap-1.5">
              <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        </div>

        {/* Score summary */}
        <div className="grid grid-cols-3 gap-4">
          <ScorePill label="CV Score" value={report.averageCvScore} />
          <ScorePill label="Interview Score" value={report.averageInterviewScore} />
          <ScorePill label="Overall" value={report.averageOverallScore} highlight />
        </div>

        {/* Executive summary */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" /> Executive Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {report.executiveSummary}
            </p>
          </CardContent>
        </Card>

        {/* Skill Verification Matrix */}
        <Card className="bg-card border-border overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" /> Skill Verification Matrix
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Skill</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Claimed</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Verified</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.skillMatrix.map((entry: SkillMatrixEntry, i: number) => (
                    <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2.5 font-medium text-foreground flex items-center gap-2">
                        {statusIcon(entry.status)}
                        {entry.skill}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{entry.claimedLevel}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{entry.verifiedLevel}</td>
                      <td className="px-4 py-2.5">{statusBadge(entry.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Growth Gap */}
        {report.growthGap.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Growth Gap Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {report.growthGap.map((gap, i) => (
                <div key={i} className="rounded-lg border border-border bg-muted/20 p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h4 className="text-sm font-semibold text-foreground">{gap.area}</h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-2">
                    <div>
                      <span className="text-muted-foreground">Self-assessment: </span>
                      <span className="text-foreground font-medium">{gap.selfAssessment}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Observed: </span>
                      <span className="text-foreground font-medium">{gap.observed}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-xs text-primary">
                    <Lightbulb className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                    <span>{gap.recommendation}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* The Roadmap */}
        <Card className="bg-gradient-to-br from-primary/5 to-card border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> The Roadmap
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-3">
              {report.roadmap.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-muted-foreground leading-relaxed">{item}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* Footer CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Generated {new Date(report.updatedAt).toLocaleString()}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/dashboard")} className="gap-2">
              Back to dashboard
            </Button>
            <Button onClick={handleStartInterview} disabled={startingInterview} className="gap-2">
              {startingInterview ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {startingInterview ? "Starting..." : "Take another interview"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScorePill({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  const color =
    value >= 80 ? "text-emerald-500 dark:text-emerald-400"
    : value >= 60 ? "text-blue-500 dark:text-blue-400"
    : value >= 40 ? "text-amber-500 dark:text-amber-400"
    : "text-red-500 dark:text-red-400";

  return (
    <Card className={highlight ? "bg-gradient-to-br from-primary/5 to-card border-primary/20" : "bg-card border-border"}>
      <CardContent className="pt-5 flex flex-col items-center gap-1">
        <span className={`text-3xl font-bold tabular-nums ${color}`}>{value}</span>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </CardContent>
    </Card>
  );
}
