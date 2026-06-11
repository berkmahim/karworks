"use client";
import { useState } from "react";
import { Columns3, LayoutList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvidenceKpiStrip } from "@/components/ui/evidence-layout";
import { InfoHint } from "@/components/ui/info-hint";
import { CandidateLeaderboard } from "./candidate-leaderboard";
import { PipelineKanban } from "./pipeline-kanban";
import type { JobPosting, RecruiterCandidateRow } from "@/lib/api";
type View =
  | "board"
  | "table"; /** * Switches the candidates surface between the drag-and-drop pipeline board and * the sortable leaderboard table. Both consume the same org-scoped read model; * the toggle is purely client-side so switching never re-fetches. */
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
  const compareReady = completed.filter(
    (row) => row.overallScore !== null,
  ).length;
  return (
    <div className="flex flex-col gap-4">
      {" "}
      <EvidenceKpiStrip
        items={[
          {
            label: "Review-ready",
            value: completed.length,
            detail: "Completed scorecards waiting for recruiter review.",
          },
          {
            label: "In progress",
            value: inProgress.length,
            detail: "Pipelines that still require candidate completion.",
          },
          {
            label: "Disparate-impact ratio",
            value: "N/A",
            detail: "Not collected; protected-class proxies are not inferred.",
          },
          {
            label: "Comparison-ready",
            value: compareReady,
            detail: "Candidates with scores available for side-by-side review.",
          },
        ]}
      />{" "}
      <div className="flex items-center gap-2 self-start">
        {" "}
        <div
          role="tablist"
          aria-label="Candidate view"
          className="flex items-center gap-1 border border-border bg-background p-1"
        >
          {" "}
          <Button
            role="tab"
            aria-selected={view === "board"}
            variant={view === "board" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("board")}
          >
            {" "}
            <Columns3 className="h-4 w-4" /> Board</Button>{" "}
          <Button
            role="tab"
            aria-selected={view === "table"}
            variant={view === "table" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("table")}
          >
            {" "}
            <LayoutList className="h-4 w-4" /> Leaderboard</Button>{" "}
        </div>{" "}
        <InfoHint content="Board is a drag-and-drop kanban for moving candidates between hiring stages. Leaderboard is a sortable, filterable table for ranking candidates by score. Both use the same data." />{" "}
      </div>{" "}
      {view === "board" ? (
        <PipelineKanban candidates={candidates} jobs={jobs} />
      ) : (
        <CandidateLeaderboard candidates={candidates} jobs={jobs} />
      )}{" "}
    </div>
  );
}
