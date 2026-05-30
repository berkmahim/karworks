"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ExternalLink, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  bulkUpdateRecruiterCandidateStatus,
  updateRecruiterCandidateStatus,
  type CandidatePipelineStatus,
  type JobPosting,
  type RecruiterCandidateRow,
} from "@/lib/api";

const COLUMNS: {
  status: CandidatePipelineStatus;
  label: string;
  accent: string;
}[] = [
  { status: "NEW", label: "New", accent: "border-t-muted-foreground/40" },
  {
    status: "SHORTLISTED",
    label: "Shortlisted",
    accent: "border-t-blue-500/60",
  },
  { status: "ADVANCED", label: "Advanced", accent: "border-t-amber-500/60" },
  { status: "HIRED", label: "Hired", accent: "border-t-emerald-500/60" },
  { status: "REJECTED", label: "Rejected", accent: "border-t-red-500/60" },
];

const STATUS_LABEL: Record<CandidatePipelineStatus, string> = {
  NEW: "New",
  SHORTLISTED: "Shortlisted",
  ADVANCED: "Advanced",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

interface Props {
  candidates: RecruiterCandidateRow[];
  jobs: JobPosting[];
}

/**
 * Drag-and-drop pipeline board. Each column is a CandidatePipelineStatus; cards
 * are sequential-interview flows. Two ways to move candidates:
 *  - drag a single card onto a column (native HTML5 DnD), or
 *  - tick cards and use the bulk bar to move the whole selection at once.
 * Local state updates optimistically; `router.refresh()` re-syncs the server
 * read model afterward. A per-card "move" select is the keyboard-accessible
 * fallback for drag.
 */
export function PipelineKanban({ candidates, jobs }: Props) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<RecruiterCandidateRow[]>(candidates);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [jobId, setJobId] = useState<string>("ALL");
  const [bulkTarget, setBulkTarget] = useState<CandidatePipelineStatus>(
    "SHORTLISTED",
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(
    () => (jobId === "ALL" ? rows : rows.filter((r) => r.jobId === jobId)),
    [rows, jobId],
  );

  const columns = useMemo(() => {
    const grouped = new Map<CandidatePipelineStatus, RecruiterCandidateRow[]>();
    for (const col of COLUMNS) grouped.set(col.status, []);
    for (const row of visible) grouped.get(row.pipelineStatus)?.push(row);
    return grouped;
  }, [visible]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  /** Apply a status to a set of flows in local state. */
  const applyLocal = (ids: Set<string>, status: CandidatePipelineStatus) => {
    setRows((prev) =>
      prev.map((row) =>
        ids.has(row.sequentialInterviewId)
          ? { ...row, pipelineStatus: status }
          : row,
      ),
    );
  };

  const moveOne = (id: string, status: CandidatePipelineStatus) => {
    const row = rows.find((r) => r.sequentialInterviewId === id);
    if (!row || row.pipelineStatus === status) return;
    const previous = row.pipelineStatus;
    applyLocal(new Set([id]), status); // optimistic
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await updateRecruiterCandidateStatus(token, id, status);
        router.refresh();
      } catch (err) {
        applyLocal(new Set([id]), previous); // rollback
        setError(err instanceof Error ? err.message : "Move failed");
      }
    });
  };

  const applyBulk = () => {
    const ids = new Set(selected);
    if (ids.size === 0) return;
    const snapshot = new Map(
      rows
        .filter((r) => ids.has(r.sequentialInterviewId))
        .map((r) => [r.sequentialInterviewId, r.pipelineStatus] as const),
    );
    applyLocal(ids, bulkTarget); // optimistic
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await bulkUpdateRecruiterCandidateStatus(token, [...ids], bulkTarget);
        clearSelection();
        router.refresh();
      } catch (err) {
        // rollback each to its snapshot status
        setRows((prev) =>
          prev.map((row) =>
            snapshot.has(row.sequentialInterviewId)
              ? {
                  ...row,
                  pipelineStatus: snapshot.get(row.sequentialInterviewId)!,
                }
              : row,
          ),
        );
        setError(err instanceof Error ? err.message : "Bulk move failed");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full space-y-2 sm:max-w-xs">
          <Label htmlFor="kanban-job" className="flex items-center gap-1">
            Job posting
            <InfoHint content="Filter the board to candidates from one posting, or show everyone across all jobs." />
          </Label>
          <Select value={jobId} onValueChange={setJobId}>
            <SelectTrigger id="kanban-job">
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
        <p className="text-xs text-muted-foreground">
          Drag a card between columns, or tick cards to move several at once.
        </p>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-foreground">
            {selected.size} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={bulkTarget}
              onValueChange={(v) =>
                setBulkTarget(v as CandidatePipelineStatus)
              }
            >
              <SelectTrigger className="w-40" aria-label="Move selection to">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLUMNS.map((col) => (
                  <SelectItem key={col.status} value={col.status}>
                    {col.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" onClick={applyBulk} disabled={pending}>
              Move selected
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearSelection}
              disabled={pending}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        {COLUMNS.map((col) => {
          const items = columns.get(col.status) ?? [];
          return (
            <section
              key={col.status}
              aria-label={`${col.label} column`}
              onDragOver={(event) => {
                if (dragId) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragId) moveOne(dragId, col.status);
                setDragId(null);
              }}
              className={`flex min-h-32 flex-col gap-2 rounded-xl border border-t-4 border-border bg-muted/20 p-3 ${col.accent}`}
            >
              <header className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {col.label}
                </h2>
                <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {items.length}
                </span>
              </header>

              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-xs text-muted-foreground/70">
                  No candidates
                </p>
              ) : (
                items.map((row) => (
                  <KanbanCard
                    key={row.sequentialInterviewId}
                    row={row}
                    selected={selected.has(row.sequentialInterviewId)}
                    onToggle={() => toggleSelect(row.sequentialInterviewId)}
                    onMove={(status) =>
                      moveOne(row.sequentialInterviewId, status)
                    }
                    onDragStart={() => setDragId(row.sequentialInterviewId)}
                    onDragEnd={() => setDragId(null)}
                    disabled={pending}
                  />
                ))
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function KanbanCard({
  row,
  selected,
  onToggle,
  onMove,
  onDragStart,
  onDragEnd,
  disabled,
}: {
  row: RecruiterCandidateRow;
  selected: boolean;
  onToggle: () => void;
  onMove: (status: CandidatePipelineStatus) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  disabled: boolean;
}) {
  return (
    <article
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`group rounded-lg border bg-card p-3 text-sm shadow-sm transition-colors ${
        selected ? "border-primary/60 ring-1 ring-primary/30" : "border-border"
      }`}
    >
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`Select ${row.candidateLabel}`}
          className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-primary"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground">
            {row.candidateLabel}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {row.jobTitle ?? row.targetRole ?? "—"}
          </p>
        </div>
        <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground/50 group-hover:text-muted-foreground" />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tabular-nums text-foreground">
          {row.overallScore != null ? `${row.overallScore}` : "—"}
          <span className="ml-1 font-normal text-muted-foreground">score</span>
        </span>
        <Link
          href={`/recruiter/candidates/${row.sequentialInterviewId}`}
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          Open
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      <label className="sr-only" htmlFor={`move-${row.sequentialInterviewId}`}>
        Move {row.candidateLabel} to stage
      </label>
      <select
        id={`move-${row.sequentialInterviewId}`}
        value={row.pipelineStatus}
        disabled={disabled}
        onChange={(event) =>
          onMove(event.target.value as CandidatePipelineStatus)
        }
        className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground"
      >
        {COLUMNS.map((col) => (
          <option key={col.status} value={col.status}>
            {STATUS_LABEL[col.status]}
          </option>
        ))}
      </select>
    </article>
  );
}
