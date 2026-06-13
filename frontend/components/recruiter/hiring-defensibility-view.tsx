"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchHiringDefensibility,
  type DefensibilityGroupStats,
  type HiringDefensibility,
} from "@/lib/api";

type JobOption = { id: string; title: string };

const SEPARATION_COPY: Record<
  HiringDefensibility["separation"]["label"],
  { title: string; tone: "good" | "warn" | "bad" | "muted"; detail: string }
> = {
  strong: {
    title: "Strong alignment",
    tone: "good",
    detail:
      "Advanced candidates clearly outscore rejected ones — decisions track the interview evidence.",
  },
  moderate: {
    title: "Moderate alignment",
    tone: "good",
    detail:
      "Advanced candidates score higher than rejected ones, with some overlap.",
  },
  weak: {
    title: "Weak alignment",
    tone: "warn",
    detail:
      "Advanced and rejected candidates score similarly — decisions are only loosely tied to the scores.",
  },
  inverted: {
    title: "Inverted — review needed",
    tone: "bad",
    detail:
      "Rejected candidates scored at or above advanced ones on the median. Document the rationale for these decisions.",
  },
  insufficient: {
    title: "Not enough decisions yet",
    tone: "muted",
    detail:
      "Need at least two scored advanced and two scored rejected candidates to measure alignment.",
  },
};

const TONE_CLASS: Record<string, string> = {
  good: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-400",
  bad: "text-red-600 dark:text-red-400",
  muted: "text-muted-foreground",
};

const KIND_LABEL: Record<string, string> = {
  "rejected-high": "Rejected despite a high score",
  "advanced-low": "Advanced despite a low score",
};

function GroupTile({
  label,
  stats,
  accent,
}: {
  label: string;
  stats: DefensibilityGroupStats;
  accent: string;
}) {
  return (
    <div className="border-t border-border pt-4">
      <p className={`text-[10px] uppercase tracking-[0.16em] ${accent}`}>
        {label}
      </p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
        {stats.median ?? "—"}
        <span className="ml-1 text-sm font-normal text-muted-foreground">
          median
        </span>
      </p>
      <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <dt>Candidates</dt>
          <dd className="tabular-nums text-foreground">{stats.count}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Scored</dt>
          <dd className="tabular-nums text-foreground">{stats.scoredCount}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Mean</dt>
          <dd className="tabular-nums text-foreground">{stats.mean ?? "—"}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Range</dt>
          <dd className="tabular-nums text-foreground">
            {stats.min !== null && stats.max !== null
              ? `${stats.min}–${stats.max}`
              : "—"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function HiringDefensibilityView({
  initial,
  jobs,
}: {
  initial: HiringDefensibility;
  jobs: JobOption[];
}) {
  const { getToken } = useAuth();
  const [data, setData] = useState<HiringDefensibility>(initial);
  const [jobId, setJobId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onJobChange(nextJobId: string) {
    setJobId(nextJobId);
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("No active session token.");
      const next = await fetchHiringDefensibility(
        token,
        nextJobId || undefined,
      );
      if (!next) throw new Error("Could not load analytics.");
      setData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }

  const sep = SEPARATION_COPY[data.separation.label];
  const coverageTone =
    data.coverage.rate >= 90
      ? "good"
      : data.coverage.rate >= 60
        ? "warn"
        : "bad";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="text-sm text-muted-foreground">
          Scope
          <select
            value={jobId}
            onChange={(e) => void onJobChange(e.target.value)}
            disabled={loading}
            className="ml-3 rounded-sm border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">All postings</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </label>
        {loading ? (
          <span className="text-xs text-muted-foreground">Updating…</span>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-sm border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-border bg-card/85">
          <CardHeader className="flex flex-row items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Decision–score alignment</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-4xl font-semibold tracking-tight ${TONE_CLASS[sep.tone]}`}>
              {data.separation.value !== null
                ? `${data.separation.value > 0 ? "+" : ""}${data.separation.value} pts`
                : "—"}
            </p>
            <p className={`mt-1 text-sm font-medium ${TONE_CLASS[sep.tone]}`}>
              {sep.title}
            </p>
            <p className="mt-3 max-w-prose text-sm leading-6 text-muted-foreground">
              {sep.detail}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Separation is the gap between the median score of advanced
              (advanced + hired) and rejected candidates.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="text-base">Evidence coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-4xl font-semibold tracking-tight ${TONE_CLASS[coverageTone]}`}>
              {data.coverage.rate}%
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {data.coverage.decidedWithScore} of {data.coverage.decided}{" "}
              decisions were backed by an interview score. Decisions made
              without a score are the hardest to defend.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">Score by decision</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <GroupTile
              label="Advanced + hired"
              stats={data.advanced}
              accent="text-emerald-600 dark:text-emerald-400"
            />
            <GroupTile
              label="Rejected"
              stats={data.rejected}
              accent="text-red-600 dark:text-red-400"
            />
            <GroupTile
              label="In progress"
              stats={data.pending}
              accent="text-muted-foreground"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card/85">
        <CardHeader className="flex flex-row items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <CardTitle className="text-base">
            Decisions to document ({data.inversions.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.inversions.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No decisions contradict the score evidence.
            </p>
          ) : (
            <>
              <p className="mb-4 max-w-prose text-sm text-muted-foreground">
                These decisions run against the interview scores. A documented
                rationale (other signals, role fit, references) keeps them
                defensible.
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Candidate</TableHead>
                    <TableHead>Posting</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Decision</TableHead>
                    <TableHead>Why it stands out</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.inversions.map((inv) => (
                    <TableRow key={inv.sequentialInterviewId}>
                      <TableCell className="font-medium text-foreground">
                        {inv.candidateLabel}
                      </TableCell>
                      <TableCell>{inv.jobTitle ?? "—"}</TableCell>
                      <TableCell className="tabular-nums">{inv.score}</TableCell>
                      <TableCell className="capitalize">{inv.decision}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {KIND_LABEL[inv.kind]}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
