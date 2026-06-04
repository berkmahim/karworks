"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, Columns3, LayoutList, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { CandidateLeaderboard } from "./candidate-leaderboard";
import { PipelineKanban } from "./pipeline-kanban";
import type { JobPosting, RecruiterCandidateRow } from "@/lib/api";

type View = "board" | "table";

/**
 * Switches the candidates surface between the drag-and-drop pipeline board and
 * the sortable leaderboard table. Both consume the same org-scoped read model;
 * the toggle is purely client-side so switching never re-fetches.
 */
export function CandidatesView({
  candidates,
  jobs,
}: {
  candidates: RecruiterCandidateRow[];
  jobs: JobPosting[];
}) {
  const [view, setView] = useState<View>("board");
  const completed = candidates.filter((row) => row.status === "COMPLETED");
  const inProgress = candidates.filter((row) => row.status !== "COMPLETED");
  const highScoreNew = candidates.filter(
    (row) =>
      row.pipelineStatus === "NEW" &&
      row.overallScore !== null &&
      row.overallScore >= 75,
  );
  const compareReady = completed.filter(
    (row) => row.overallScore !== null,
  ).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-4">
        <WorkflowMetric
          icon={<Users className="h-4 w-4" />}
          label="Review-ready"
          value={completed.length}
          helper="Completed scorecards waiting in this workspace"
        />
        <WorkflowMetric
          icon={<AlertCircle className="h-4 w-4" />}
          label="In progress"
          value={inProgress.length}
          helper="Pipelines that still need candidate completion"
        />
        <WorkflowMetric
          icon={<Trophy className="h-4 w-4" />}
          label="High-score new"
          value={highScoreNew.length}
          helper="Score ≥75 but still sitting in New"
        />
        <WorkflowMetric
          icon={<Columns3 className="h-4 w-4" />}
          label="Comparison-ready"
          value={compareReady}
          helper="Candidates with scores for shortlist comparison"
        />
      </div>

      <div className="flex items-center gap-2 self-start">
        <div
          role="tablist"
          aria-label="Candidate view"
          className="flex items-center gap-1 rounded-lg border border-border bg-card p-1"
        >
          <Button
            role="tab"
            aria-selected={view === "board"}
            variant={view === "board" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("board")}
          >
            <Columns3 className="h-4 w-4" />
            Board
          </Button>
          <Button
            role="tab"
            aria-selected={view === "table"}
            variant={view === "table" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("table")}
          >
            <LayoutList className="h-4 w-4" />
            Leaderboard
          </Button>
        </div>
        <InfoHint content="Board is a drag-and-drop kanban for moving candidates between hiring stages. Leaderboard is a sortable, filterable table for ranking candidates by score. Both use the same data." />
      </div>

      {view === "board" ? (
        <PipelineKanban candidates={candidates} jobs={jobs} />
      ) : (
        <CandidateLeaderboard candidates={candidates} jobs={jobs} />
      )}
    </div>
  );
}

function WorkflowMetric({
  icon,
  label,
  value,
  helper,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  helper: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </span>
        <span className="text-2xl font-semibold tabular-nums text-foreground">
          {value}
        </span>
      </div>
      <p className="mt-3 text-sm font-medium text-foreground">{label}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{helper}</p>
    </div>
  );
}
