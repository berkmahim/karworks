"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { Loader2, GitCompareArrows } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CandidateRadarComparison } from "@/components/recruiter/candidate-radar-comparison";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchRecruiterRadarComparison,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  updateRecruiterCandidateStatus,
  type CandidatePipelineStatus,
  type RecruiterCandidateRow,
  type RecruiterRadarResponse,
} from "@/lib/api";
const MAX_SELECTION = 3;
const MIN_SELECTION = 2;
const PIPELINE_STATUSES: CandidatePipelineStatus[] = [
  "NEW",
  "SHORTLISTED",
  "ADVANCED",
  "REJECTED",
  "HIRED",
]; /** * Interactive recruiter talent panel: an org-scoped candidate leaderboard with * selection checkboxes, wired to the comparison radar. Recruiters tick 2-3 * candidates and overlay their skill radars on shared axes. * * A candidate is only selectable once it has an overall score — radar axes are * derived from scored stages, so an unscored pipeline has nothing to plot. * * Seeded with a server-rendered radar (`initialRadar` for `initialSelectedIds`) * so the panel isn't empty on first paint; re-selection refetches client-side. */
export function TalentComparison({
  candidates,
  initialRadar,
  initialSelectedIds,
  title = "Candidate leaderboard",
  description = `Org-scoped, sorted by overall score. Tick ${MIN_SELECTION}-${MAX_SELECTION} scored candidates to compare.`,
  emptyMessage = "No tagged candidate pipelines yet. Share a job link to populate this leaderboard.",
}: {
  candidates: RecruiterCandidateRow[];
  initialRadar: RecruiterRadarResponse | null;
  initialSelectedIds: string[];
  title?: string;
  description?: string;
  emptyMessage?: string;
}) {
  const { getToken } = useAuth();
  const [selected, setSelected] = useState<string[]>(initialSelectedIds);
  const [radar, setRadar] = useState<RecruiterRadarResponse | null>(
    initialRadar,
  );
  // The selection the current `radar` reflects — lets us disable "Compare"
  // until the user actually changes something.
  const [renderedIds, setRenderedIds] = useState<string[]>(initialSelectedIds);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState(candidates);
  const isSelectable = (c: RecruiterCandidateRow) => c.overallScore !== null;
  const toggle = (id: string) => {
    setError(null);
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_SELECTION) return prev;
      // cap at 3
      return [...prev, id];
    });
  };
  const sameAsRendered =
    selected.length === renderedIds.length &&
    selected.every((id) => renderedIds.includes(id));
  const canCompare =
    selected.length >= MIN_SELECTION &&
    (!sameAsRendered || radar === null) &&
    !loading;
  const handleCompare = async () => {
    if (selected.length < MIN_SELECTION) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const result = await fetchRecruiterRadarComparison(token, selected);
      if (!result) throw new Error("Could not load the comparison.");
      setRadar(result);
      setRenderedIds(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      {" "}
      <div className="border-y border-border bg-background">
        {" "}
        <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <div>
            {" "}
            <h2 className="text-sm font-semibold text-foreground">
              {" "}
              {title}{" "}
            </h2>{" "}
            <p className="text-xs text-muted-foreground">
              {" "}
              {description}{" "}
            </p>{" "}
          </div>{" "}
          <div className="flex items-center gap-3">
            {" "}
            <span className="text-xs text-muted-foreground">
              {" "}
              {selected.length} selected{" "}
            </span>{" "}
            <Button
              size="sm"
              onClick={handleCompare}
              disabled={!canCompare}
              className="gap-1.5"
            >
              {" "}
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GitCompareArrows className="h-3.5 w-3.5" />
              )}{" "}
              Compare</Button>{" "}
          </div>{" "}
        </div>{" "}
        {error && (
          <p className="px-4 pt-3 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}{" "}
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center">
            {" "}
            <p className="text-sm text-muted-foreground">
              {" "}
              {emptyMessage}{" "}
            </p>{" "}
          </div>
        ) : (
          <Table>
            
            <TableHeader>
              
              <TableRow className="hover:bg-transparent">
                
                <TableHead className="w-10" /> <TableHead>Candidate</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Stages{" "}
                    <InfoHint content="The interview stages this candidate has in their pipeline, each with its score once evaluated." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>Level</TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Pipeline{" "}
                    <InfoHint content="The candidate's current hiring stage. Change it inline to move them through your funnel." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Overall{" "}
                    <InfoHint content="The candidate's combined score (0–100) across all evaluated stages. Shows “Pending” until at least one stage is scored." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>Started</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              
              {rows.map((candidate) => {
                const selectable = isSelectable(candidate);
                const checked = selected.includes(
                  candidate.sequentialInterviewId,
                );
                const atCap = !checked && selected.length >= MAX_SELECTION;
                return (
                  <TableRow key={candidate.sequentialInterviewId}>
                    
                    <TableCell>
                      {" "}
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        checked={checked}
                        disabled={!selectable || atCap}
                        onChange={() => toggle(candidate.sequentialInterviewId)}
                        aria-label={`Select ${candidate.candidateLabel} for comparison`}
                        title={
                          !selectable
                            ? "No score yet — nothing to compare"
                            : atCap
                              ? `Compare at most ${MAX_SELECTION} candidates`
                              : undefined
                        }
                      />{" "}
                    </TableCell>
                    <TableCell>
                      {" "}
                      <Link
                        href={`/recruiter/candidates/${candidate.sequentialInterviewId}`}
                        className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        {" "}
                        {candidate.candidateLabel}{" "}
                      </Link>{" "}
                      <div className="mt-1 text-xs text-muted-foreground">
                        {" "}
                        {candidate.targetRole ?? "No target role"}{" "}
                      </div>{" "}
                    </TableCell>
                    <TableCell>{candidate.jobTitle ?? "Unassigned"}</TableCell>
                    <TableCell>
                      {" "}
                      <div className="flex flex-wrap gap-1.5">
                        {" "}
                        {candidate.stages.map((stage) => (
                          <span
                            key={`${candidate.sequentialInterviewId}-${stage.category}`}
                            className="border border-border px-2 py-0.5 font-mono text-[11px] uppercase text-muted-foreground"
                          >
                            {" "}
                            {INTERVIEW_CATEGORY_LABELS[stage.category]}{" "}
                            {stage.score !== null
                              ? ` · ${stage.score}`
                              : ""}{" "}
                          </span>
                        ))}{" "}
                      </div>{" "}
                    </TableCell>
                    <TableCell>
                      {" "}
                      {INTERVIEW_DIFFICULTY_LABELS[candidate.difficulty]}{" "}
                    </TableCell>
                    <TableCell>
                      {" "}
                      <select
                        value={candidate.pipelineStatus}
                        className="border border-border bg-background px-2 py-1 text-xs text-foreground"
                        onChange={async (event) => {
                          const next = event.target
                            .value as CandidatePipelineStatus;
                          setRows((prev) =>
                            prev.map((row) =>
                              row.sequentialInterviewId ===
                              candidate.sequentialInterviewId
                                ? { ...row, pipelineStatus: next }
                                : row,
                            ),
                          );
                          const token = await getToken();
                          if (token) {
                            await updateRecruiterCandidateStatus(
                              token,
                              candidate.sequentialInterviewId,
                              next,
                            );
                          }
                        }}
                      >
                        {" "}
                        {PIPELINE_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {" "}
                            {status}{" "}
                          </option>
                        ))}{" "}
                      </select>{" "}
                    </TableCell>
                    <TableCell>
                      {" "}
                      <span className="font-semibold tabular-nums text-foreground">
                        {" "}
                        {candidate.overallScore !== null
                          ? `${candidate.overallScore}/100`
                          : "Pending"}{" "}
                      </span>{" "}
                    </TableCell>
                    <TableCell>
                      {" "}
                      {new Date(candidate.startedAt).toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric", year: "numeric" },
                      )}{" "}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}{" "}
      </div>{" "}
      <CandidateRadarComparison radar={radar} />{" "}
    </div>
  );
}
