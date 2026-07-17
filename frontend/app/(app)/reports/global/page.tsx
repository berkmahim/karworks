"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { motion, useInView } from "framer-motion";
import {
  Award,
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
  FileText,
  Mic,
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

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

function statusIcon(status: string) {
  switch (status) {
    case "VERIFIED":
      return <CheckCircle2 className="h-4 w-4 text-success" />;
    case "EXCEEDS_CLAIM":
      return <TrendingUp className="h-4 w-4 text-foreground" />;
    case "PARTIALLY_VERIFIED":
      return <AlertTriangle className="h-4 w-4 text-warning" />;
    default:
      return <XCircle className="h-4 w-4 text-destructive" />;
  }
}

function statusBadge(status: string) {
  const map: Record<string, { cls: string; label: string }> = {
    VERIFIED: {
      cls: "border-success/30 bg-success/10 text-success",
      label: "Verified",
    },
    EXCEEDS_CLAIM: {
      cls: "border-border bg-muted/60 text-foreground",
      label: "Exceeds",
    },
    PARTIALLY_VERIFIED: {
      cls: "border-warning/30 bg-warning/10 text-warning",
      label: "Partial",
    },
    NOT_VERIFIED: {
      cls: "border-destructive/30 bg-destructive/10 text-destructive",
      label: "Not Verified",
    },
  };
  const m = map[status] ?? map.NOT_VERIFIED;
  return (
    <Badge variant="outline" className={`rounded-md text-[10px] ${m.cls}`}>
      {m.label}
    </Badge>
  );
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
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl"
          style={{
            background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
          }}
        >
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: ACCENT }} />
        </div>
        <p className="text-sm text-muted-foreground">
          Loading your career analysis…
        </p>
      </div>
    );
  }

  if (!report) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mx-auto flex max-w-2xl flex-col items-center gap-6 pt-16 text-center"
        style={{
          ["--kw-accent" as string]: ACCENT,
          ["--kw-accent-2" as string]: ACCENT_2,
        }}
      >
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{
            background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
          }}
        >
          <Target className="h-8 w-8" style={{ color: ACCENT }} />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Your{" "}
            <span className="kw-gradient-text">Global Career Analysis</span>
          </h1>
          <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
            This report synthesises your CV, profile, and every completed
            interview into one comprehensive career analysis. You need at
            least one evaluated interview.
          </p>
        </div>
        {error && (
          <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          onClick={handleGenerate}
          disabled={generating}
          className="gap-2 rounded-lg"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ListChecks className="h-4 w-4" />
          )}
          {generating ? "Generating..." : "Generate Report"}
        </Button>
      </motion.div>
    );
  }

  return (
    <div
      className="mx-auto flex max-w-5xl flex-col gap-8"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div
          className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
          style={{
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
          }}
          aria-hidden
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <ListChecks className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Global Career Analysis
              </p>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              <span className="kw-gradient-text">
                {report.technicalIdentity}
              </span>
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Based on {report.interviewCount} interview
              {report.interviewCount > 1 ? "s" : ""} · Last updated{" "}
              {new Date(report.updatedAt).toLocaleDateString()}
            </p>
          </div>
          <div className="flex flex-shrink-0 flex-wrap items-center gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 rounded-lg"
              title="Open the print dialog — choose 'Save as PDF' to download"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerate}
              disabled={generating}
              className="gap-1.5 rounded-lg"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Score summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid grid-cols-3 gap-4"
      >
        <ScoreTile
          icon={FileText}
          label="CV Score"
          value={report.averageCvScore}
          hint="Your average CV analysis score (0–100) across all evaluated interviews."
        />
        <ScoreTile
          icon={Mic}
          label="Interview Score"
          value={report.averageInterviewScore}
          hint="Your average live-interview performance score (0–100) across all evaluated sessions."
        />
        <ScoreTile
          icon={Award}
          label="Overall"
          value={report.averageOverallScore}
          highlight
          hint="Your average combined score (0–100) blending CV and interview performance across all sessions."
        />
      </motion.div>

      {/* Executive summary */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.16 }}
      >
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Target className="h-3.5 w-3.5" style={{ color: ACCENT }} />
              </div>
              Executive Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {report.executiveSummary}
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Skill Verification Matrix */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.22 }}
      >
        <Card className="overflow-hidden rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <CheckCircle2
                  className="h-3.5 w-3.5"
                  style={{ color: ACCENT }}
                />
              </div>
              Skill Verification Matrix
              <InfoHint content="Compares the skill level you claimed (CV/profile) against what your interviews actually demonstrated, then flags each as verified, partial, exceeding, or unverified." />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                      Skill
                    </th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        Claimed
                        <InfoHint content="The proficiency level you stated for this skill in your CV or profile." />
                      </span>
                    </th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        Verified
                        <InfoHint content="The proficiency level your interviews actually demonstrated for this skill." />
                      </span>
                    </th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        Status
                        <InfoHint content="Verified = claim matched. Exceeds = you outperformed your claim. Partial = some evidence. Not Verified = no supporting evidence yet." />
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.skillMatrix.map(
                    (entry: SkillMatrixEntry, i: number) => (
                      <tr
                        key={i}
                        className="border-b border-border/50 transition-colors last:border-0 hover:bg-muted/20"
                      >
                        <td className="flex items-center gap-2 px-4 py-2.5 font-medium text-foreground">
                          {statusIcon(entry.status)} {entry.skill}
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
              </table>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Career-level skill radars — averages every per-interview skillRating
          across the candidate's history, bucketed by category. Empty
          categories are hidden; the whole section is hidden when no category
          has enough data to plot. */}
      {radarHistory &&
        (radarHistory.technical.length >= 3 ||
          radarHistory.hr.length >= 3 ||
          radarHistory.coding.length >= 3 ||
          radarHistory.systemDesign.length >= 3) && (
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <ListChecks
                  className="h-3.5 w-3.5"
                  style={{ color: ACCENT }}
                />
              </div>
              Career-level skill radars
              <span className="text-xs font-normal text-muted-foreground">
                · averaged across every interview you&apos;ve completed
              </span>
            </div>
            {radarHistory.technical.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.technical)}
                title="Technical interviews"
                description={`Average across ${maxSessions(radarHistory.technical)} Technical voice session${maxSessions(radarHistory.technical) === 1 ? "" : "s"}.`}
                accentColor="#34d399"
              />
            )}
            {radarHistory.hr.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.hr)}
                title="HR / behavioural interviews"
                description={`Average across ${maxSessions(radarHistory.hr)} behavioural session${maxSessions(radarHistory.hr) === 1 ? "" : "s"}.`}
                accentColor="#e879f9"
              />
            )}
            {radarHistory.coding.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.coding)}
                title="Live coding sessions"
                description={`Average across ${maxSessions(radarHistory.coding)} coding submission${maxSessions(radarHistory.coding) === 1 ? "" : "s"}.`}
                accentColor="#38bdf8"
              />
            )}
            {radarHistory.systemDesign.length >= 3 && (
              <SkillRadarChart
                skills={toRadarDatums(radarHistory.systemDesign)}
                title="Architecture interviews"
                description={`Average across ${maxSessions(radarHistory.systemDesign)} design session${maxSessions(radarHistory.systemDesign) === 1 ? "" : "s"}.`}
                accentColor="#a78bfa"
              />
            )}
          </motion.section>
        )}

      {/* Growth Gap */}
      {report.growthGap.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.34 }}
        >
          <Card className="rounded-xl">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-warning/10">
                  <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                </div>
                Growth Gap Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {report.growthGap.map((gap, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-border bg-muted/20 p-4"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-foreground">
                      {gap.area}
                    </h4>
                  </div>
                  <div className="mb-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-muted-foreground">
                        Self-assessment:{" "}
                      </span>
                      <span className="font-medium text-foreground">
                        {gap.selfAssessment}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        Observed:{" "}
                      </span>
                      <span className="font-medium text-foreground">
                        {gap.observed}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-xs text-primary">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                    <span>{gap.recommendation}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* The Roadmap */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
      >
        <Card className="rounded-xl border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <TrendingUp className="h-3.5 w-3.5" style={{ color: ACCENT }} />
              </div>
              The Roadmap
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-3">
              {report.roadmap.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed text-muted-foreground">
                    {item}
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </motion.div>

      {/* Footer CTAs */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-4 sm:flex-row">
        <p className="text-xs text-muted-foreground">
          Generated {new Date(report.updatedAt).toLocaleString()}
        </p>
        <Button onClick={handleStartInterview} className="gap-2 rounded-lg">
          <ArrowRight className="h-4 w-4" /> Take another interview
        </Button>
      </div>
    </div>
  );
}

/** Adapter from the career-history axis shape to what SkillRadarChart wants. */
function toRadarDatums(axes: SkillRadarAxis[]) {
  return axes.map((a) => ({
    skill: a.skill,
    score: a.averageScore,
    summary: `Across ${a.sessionCount} session${a.sessionCount === 1 ? "" : "s"}`,
  }));
}

/** Highest sessionCount among a radar's axes — used in the subtitle. */
function maxSessions(axes: SkillRadarAxis[]): number {
  return axes.reduce((max, a) => Math.max(max, a.sessionCount), 0);
}

function ScoreTile({
  icon: Icon,
  label,
  value,
  highlight = false,
  hint,
}: {
  icon: typeof Award;
  label: string;
  value: number;
  highlight?: boolean;
  hint?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const start = performance.now();
    const duration = 1000;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, value]);

  return (
    <div ref={ref}>
      <Card
        className={`rounded-xl ${highlight ? "border-primary/20 bg-primary/5" : ""}`}
      >
        <CardContent className="flex flex-col items-center gap-2 pt-6">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <Icon className="h-4 w-4" style={{ color: ACCENT }} />
          </div>
          <span className="text-3xl font-bold tabular-nums">
            {displayValue}
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {label}
            {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
          </span>
        </CardContent>
      </Card>
    </div>
  );
}
