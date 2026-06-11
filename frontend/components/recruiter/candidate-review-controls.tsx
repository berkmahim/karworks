"use client";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  updateRecruiterCandidateNote,
  updateRecruiterCandidateStatus,
  type CandidatePipelineStatus,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { InfoHint } from "@/components/ui/info-hint";
const STATUSES: CandidatePipelineStatus[] = [
  "NEW",
  "SHORTLISTED",
  "ADVANCED",
  "REJECTED",
  "HIRED",
];
export function CandidateReviewControls({
  sequentialInterviewId,
  initialNote,
  initialStatus,
}: {
  sequentialInterviewId: string;
  initialNote: string | null;
  initialStatus: CandidatePipelineStatus;
}) {
  const { getToken } = useAuth();
  const [status, setStatus] = useState(initialStatus);
  const [note, setNote] = useState(initialNote ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const saveNote = () => {
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await updateRecruiterCandidateNote(
          token,
          sequentialInterviewId,
          note.trim() || null,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Update failed");
      }
    });
  };
  const changeStatus = (next: CandidatePipelineStatus) => {
    setStatus(next);
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await updateRecruiterCandidateStatus(
          token,
          sequentialInterviewId,
          next,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Update failed");
      }
    });
  };
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      {" "}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {" "}
        <div>
          {" "}
          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {" "}
            Pipeline status{" "}
            <InfoHint content="Where this candidate sits in your hiring funnel. Changing it moves them on the pipeline board and is shared with the hiring team." />{" "}
          </p>{" "}
          <select
            value={status}
            onChange={(event) =>
              changeStatus(event.target.value as CandidatePipelineStatus)
            }
            disabled={pending}
            className="mt-2 rounded-sm border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {" "}
            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {" "}
                {item}{" "}
              </option>
            ))}{" "}
          </select>{" "}
        </div>{" "}
      </div>{" "}
      <div className="mt-4">
        {" "}
        <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {" "}
          Recruiter note{" "}
          <InfoHint content="A private note visible only to your hiring team — never shown to the candidate. Use it to record context for the decision." />{" "}
        </p>{" "}
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Private note for the hiring team..."
          rows={4}
        />{" "}
        <Button className="mt-3" onClick={saveNote} disabled={pending}>
          {" "}
          Save note</Button>{" "}
      </div>{" "}
      {error && (
        <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}{" "}
    </div>
  );
}
