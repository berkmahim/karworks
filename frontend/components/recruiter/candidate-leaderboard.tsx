"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  CandidatePipelineStatus,
  JobPosting,
  RecruiterCandidateRow,
} from "@/lib/api";

type SortKey =
  | "candidate"
  | "job"
  | "pipeline"
  | "score"
  | "status"
  | "startedAt"
  | "completedAt";

type SortDir = "asc" | "desc";

const PIPELINE_OPTIONS: {
  value: CandidatePipelineStatus | "ALL";
  label: string;
}[] = [
  { value: "ALL", label: "All statuses" },
  { value: "NEW", label: "New" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "ADVANCED", label: "Advanced" },
  { value: "REJECTED", label: "Rejected" },
  { value: "HIRED", label: "Hired" },
];

const PIPELINE_LABEL: Record<CandidatePipelineStatus, string> =
  Object.fromEntries(
    PIPELINE_OPTIONS.filter((o) => o.value !== "ALL").map(
      (o) => [o.value, o.label] as const,
    ),
  ) as Record<CandidatePipelineStatus, string>;

const PIPELINE_BADGE: Record<CandidatePipelineStatus, string> = {
  NEW: "bg-muted text-muted-foreground",
  SHORTLISTED:
    "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20",
  ADVANCED:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  HIRED:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
  REJECTED:
    "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20",
};

interface Props {
  candidates: RecruiterCandidateRow[];
  jobs: JobPosting[];
}

/**
 * Standalone, sortable, filterable candidate leaderboard. The dashboard's
 * TalentComparison is for picking two candidates to radar-compare; this
 * view is for browsing the whole pipeline with sort + filter.
 */
export function CandidateLeaderboard({ candidates, jobs }: Props) {
  const [jobId, setJobId] = useState<string>("ALL");
  const [pipeline, setPipeline] = useState<CandidatePipelineStatus | "ALL">(
    "ALL",
  );
  const [minScore, setMinScore] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    const min = Number(minScore);
    const hasMin = Number.isFinite(min) && minScore !== "";
    const term = search.trim().toLowerCase();
    return candidates.filter((row) => {
      if (jobId !== "ALL" && row.jobId !== jobId) return false;
      if (pipeline !== "ALL" && row.pipelineStatus !== pipeline) return false;
      if (hasMin && (row.overallScore ?? -1) < min) return false;
      if (term) {
        const haystack = [
          row.candidateLabel,
          row.targetRole ?? "",
          row.jobTitle ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [candidates, jobId, pipeline, minScore, search]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => compare(a, b, sortKey));
    return sortDir === "asc" ? arr : arr.reverse();
  }, [filtered, sortKey, sortDir]);

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      // Score and dates default to descending (most useful default for
      // "best first" / "newest first"); textual fields default to asc.
      setSortDir(
        key === "score" || key === "startedAt" || key === "completedAt"
          ? "desc"
          : "asc",
      );
    }
  };

  const onReset = () => {
    setJobId("ALL");
    setPipeline("ALL");
    setMinScore("");
    setSearch("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 rounded-sm border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="lb-job" className="flex items-center gap-1">
            Job posting
            <InfoHint content="Limit the table to candidates who applied to a specific posting. “All jobs” shows every candidate in the organization." />
          </Label>
          <Select value={jobId} onValueChange={setJobId}>
            <SelectTrigger id="lb-job">
              <SelectValue placeholder="All jobs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All jobs</SelectItem>
              {jobs.map((job) => (
                <SelectItem key={job.id} value={job.id}>
                  {job.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="lb-pipeline" className="flex items-center gap-1">
            Pipeline status
            <InfoHint content="Where the candidate sits in your hiring funnel: New, Shortlisted, Advanced, Hired, or Rejected. You set this on each candidate's card." />
          </Label>
          <Select
            value={pipeline}
            onValueChange={(v) =>
              setPipeline(v as CandidatePipelineStatus | "ALL")
            }
          >
            <SelectTrigger id="lb-pipeline">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PIPELINE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="lb-min-score" className="flex items-center gap-1">
            Minimum score
            <InfoHint content="Only show candidates whose overall interview score (0–100) is at or above this number. Leave empty to include everyone." />
          </Label>
          <Input
            id="lb-min-score"
            type="number"
            min={0}
            max={100}
            placeholder="e.g. 70"
            value={minScore}
            onChange={(event) => setMinScore(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lb-search" className="flex items-center gap-1">
            Search
            <InfoHint content="Free-text filter that matches against the candidate name, their target role, and the job title." />
          </Label>
          <Input
            id="lb-search"
            placeholder="candidate, role, or job"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-4">
          <Button type="button" variant="ghost" onClick={onReset}>
            Reset filters
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <p>
          {sorted.length === 0
            ? "No matching candidates"
            : `Showing ${sorted.length} of ${candidates.length}`}
        </p>
      </div>

      <div className="overflow-hidden rounded-sm border border-border bg-card">
        {sorted.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            No candidates matched the active filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <Th
                    label="Candidate"
                    onSort={() => onSort("candidate")}
                    active={sortKey === "candidate"}
                    dir={sortDir}
                    hint="The applicant's name (or anonymized label) and their target role. Click to sort alphabetically."
                  />
                  <Th
                    label="Job"
                    onSort={() => onSort("job")}
                    active={sortKey === "job"}
                    dir={sortDir}
                    hint="The posting this candidate applied to. Self-serve practice interviews show “—”."
                  />
                  <Th
                    label="Pipeline"
                    onSort={() => onSort("pipeline")}
                    active={sortKey === "pipeline"}
                    dir={sortDir}
                    hint="The candidate's current hiring stage (New, Shortlisted, Advanced, Hired, Rejected)."
                  />
                  <Th
                    label="Score"
                    onSort={() => onSort("score")}
                    active={sortKey === "score"}
                    dir={sortDir}
                    align="right"
                    hint="Overall AI-evaluated interview score from 0–100, averaged across all completed stages. “—” means not yet evaluated."
                  />
                  <Th
                    label="Status"
                    onSort={() => onSort("status")}
                    active={sortKey === "status"}
                    dir={sortDir}
                    hint="The interview's progress: in progress, completed, or awaiting evaluation."
                  />
                  <Th
                    label="Started"
                    onSort={() => onSort("startedAt")}
                    active={sortKey === "startedAt"}
                    dir={sortDir}
                    hint="When the candidate began the interview."
                  />
                  <Th
                    label="Completed"
                    onSort={() => onSort("completedAt")}
                    active={sortKey === "completedAt"}
                    dir={sortDir}
                    hint="When the candidate finished all stages. “—” means the interview is still in progress."
                  />
                  <th className="px-4 py-3 text-right" />
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <tr
                    key={row.sequentialInterviewId}
                    className="border-t border-border align-top hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {row.candidateLabel}
                      </div>
                      {row.targetRole ? (
                        <div className="text-xs text-muted-foreground">
                          {row.targetRole}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.jobTitle ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${PIPELINE_BADGE[row.pipelineStatus]}`}
                      >
                        {PIPELINE_LABEL[row.pipelineStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-foreground tabular-nums">
                      {row.overallScore ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.status}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {new Date(row.startedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {row.completedAt
                        ? new Date(row.completedAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="gap-1"
                      >
                        <Link
                          href={`/recruiter/candidates/${row.sequentialInterviewId}`}
                        >
                          Open
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Th({
  label,
  onSort,
  active,
  dir,
  align = "left",
  hint,
}: {
  label: string;
  onSort: () => void;
  active: boolean;
  dir: SortDir;
  align?: "left" | "right";
  hint?: string;
}) {
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      className={`px-4 py-3 ${align === "right" ? "text-right" : "text-left"}`}
    >
      <span
        className={`inline-flex items-center gap-1 ${align === "right" ? "justify-end" : ""}`}
      >
        <button
          type="button"
          onClick={onSort}
          className="inline-flex items-center gap-1 text-xs uppercase tracking-wider hover:text-foreground"
        >
          {label}
          <Icon className="h-3 w-3" />
        </button>
        {hint ? <InfoHint content={hint} /> : null}
      </span>
    </th>
  );
}

function compare(
  a: RecruiterCandidateRow,
  b: RecruiterCandidateRow,
  key: SortKey,
): number {
  switch (key) {
    case "candidate":
      return a.candidateLabel.localeCompare(b.candidateLabel);
    case "job":
      return (a.jobTitle ?? "").localeCompare(b.jobTitle ?? "");
    case "pipeline":
      return a.pipelineStatus.localeCompare(b.pipelineStatus);
    case "score":
      return (a.overallScore ?? -1) - (b.overallScore ?? -1);
    case "status":
      return a.status.localeCompare(b.status);
    case "startedAt":
      return new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
    case "completedAt":
      return (
        (a.completedAt ? new Date(a.completedAt).getTime() : 0) -
        (b.completedAt ? new Date(b.completedAt).getTime() : 0)
      );
  }
}
