"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { FileText, Loader2, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type ApplicationAssignment,
  type JobApplicationDetail,
  submitApplicationAssignment,
  withdrawApplication,
} from "@/lib/api";

const CLOSED_APPLICATION_STATUSES = new Set([
  "REJECTED",
  "HIRED",
  "WITHDRAWN",
  "ARCHIVED",
]);

/**
 * Candidate-facing controls for an application timeline. It intentionally only
 * exposes candidate-visible fields: assignment requirements, submission
 * history, visible reviewer feedback, and withdrawal.
 */
export function CandidateApplicationWorkspace({
  application,
}: {
  application: JobApplicationDetail;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canWithdraw =
    application.active && !CLOSED_APPLICATION_STATUSES.has(application.status);

  const withdraw = async () => {
    if (!canWithdraw || withdrawing) return;
    setWithdrawing(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await withdrawApplication(token, application.id);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not withdraw application.",
      );
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="grid gap-7">
      <section className="border border-border bg-card p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase text-muted-foreground">
              {application.status} · {application.source.replaceAll("_", " ")}
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
              Candidate controls
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              You can submit available assignments until their deadline. If you
              withdraw, this process becomes read-only for you and remains
              visible to the hiring team.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={withdraw}
            disabled={!canWithdraw || withdrawing}
            className="gap-2"
          >
            {withdrawing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            Withdraw application
          </Button>
        </div>
        {error ? (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </section>

      <section className="grid gap-4">
        {application.stages.map((stage) => (
          <article key={stage.id} className="border border-border bg-card p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="font-mono text-xs uppercase text-muted-foreground">
                  Stage {stage.order} · {stage.status}
                </p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">
                  {stage.name}
                </h2>
                {stage.description ? (
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    {stage.description}
                  </p>
                ) : null}
              </div>
              <p className="font-mono text-xs uppercase text-muted-foreground">
                {stage.unlockMode.replaceAll("_", " ")}
              </p>
            </div>

            {stage.assignments.length > 0 ? (
              <div className="mt-5 grid gap-3">
                {stage.assignments.map((assignment) => (
                  <CandidateAssignmentPanel
                    key={assignment.id}
                    assignment={assignment}
                    applicationClosed={!canWithdraw}
                  />
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </section>

      <section className="border border-border bg-card p-5">
        <p className="font-mono text-xs uppercase text-muted-foreground">
          Activity timeline
        </p>
        <div className="mt-4 divide-y divide-border">
          {application.activities.length > 0 ? (
            application.activities.map((activity) => (
              <div key={activity.id} className="py-3 text-sm">
                <p className="font-medium">{activity.title}</p>
                {activity.body ? (
                  <p className="mt-1 text-muted-foreground">{activity.body}</p>
                ) : null}
                <p className="mt-1 font-mono text-xs uppercase text-muted-foreground">
                  {activity.type} ·{" "}
                  {new Date(activity.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No activity has been recorded yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function CandidateAssignmentPanel({
  assignment,
  applicationClosed,
}: {
  assignment: ApplicationAssignment;
  applicationClosed: boolean;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [linkUrl, setLinkUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deadlineClosed = new Date(assignment.deadlineAt) <= new Date();
  const revisionLimitReached =
    assignment.maxRevisions !== null &&
    assignment.submissions.length > assignment.maxRevisions;
  const canSubmit =
    !applicationClosed &&
    !deadlineClosed &&
    (assignment.submissions.length === 0 ||
      (assignment.revisionsAllowed && !revisionLimitReached));
  const needsFile = assignment.submissionMode === "FILE_ONLY";
  const needsLink = assignment.submissionMode === "LINK_ONLY";

  const submit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await submitApplicationAssignment(token, assignment.id, {
        linkUrl: linkUrl.trim() || undefined,
        file: file ?? undefined,
        idempotencyKey: crypto.randomUUID(),
      });
      setLinkUrl("");
      setFile(null);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit assignment.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-border bg-background p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground">
            <FileText className="h-3.5 w-3.5" />
            {assignment.deadlineState}
          </p>
          <h3 className="mt-2 font-semibold">{assignment.title}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {assignment.description}
          </p>
          {assignment.requirements ? (
            <p className="mt-3 border border-border p-3 text-sm leading-6">
              {assignment.requirements}
            </p>
          ) : null}
        </div>
        <div className="text-sm text-muted-foreground md:text-right">
          <p>Due {new Date(assignment.deadlineAt).toLocaleString()}</p>
          <p className="mt-1">
            {assignment.submissions.length} submission
            {assignment.submissions.length === 1 ? "" : "s"}
          </p>
          <p className="mt-1 font-mono text-xs uppercase">
            {assignment.submissionMode.replaceAll("_", " ")}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 text-xs text-muted-foreground">
        <p>
          Allowed files: {assignment.allowedExtensions.join(", ")} · max{" "}
          {Math.round(assignment.maxFileSizeBytes / 1024 / 1024)} MB
        </p>
        {assignment.revisionsAllowed ? (
          <p>
            Revisions allowed: up to {assignment.maxRevisions ?? "unlimited"}
          </p>
        ) : (
          <p>Revisions are not enabled for this assignment.</p>
        )}
      </div>

      {assignment.submissions.length > 0 ? (
        <div className="mt-4 divide-y divide-border border border-border">
          {assignment.submissions.map((submission) => (
            <div key={submission.id} className="p-3 text-sm">
              <p className="font-mono text-xs uppercase text-muted-foreground">
                Attempt {submission.attempt} · {submission.status} ·{" "}
                {new Date(submission.submittedAt).toLocaleString()}
              </p>
              <p className="mt-1">
                {submission.fileName ??
                  submission.linkUrl ??
                  "Submission recorded"}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {assignment.reviews.length > 0 ? (
        <div className="mt-4 grid gap-2">
          {assignment.reviews.map((review) => (
            <div key={review.id} className="border border-border p-3 text-sm">
              <p className="font-mono text-xs uppercase text-muted-foreground">
                Review · {review.decision}
              </p>
              {review.candidateFeedback ? (
                <p className="mt-2 text-muted-foreground">
                  {review.candidateFeedback}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {canSubmit ? (
        <div className="mt-5 grid gap-3 border-t border-border pt-4">
          {assignment.submissionMode !== "FILE_ONLY" ? (
            <div className="grid gap-2">
              <Label htmlFor={`assignment-link-${assignment.id}`}>
                Submission link{needsLink ? "" : " (optional)"}
              </Label>
              <Input
                id={`assignment-link-${assignment.id}`}
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://github.com/you/case-study"
              />
            </div>
          ) : null}
          {assignment.submissionMode !== "LINK_ONLY" ? (
            <div className="grid gap-2">
              <Label htmlFor={`assignment-file-${assignment.id}`}>
                File upload{needsFile ? "" : " (optional)"}
              </Label>
              <Input
                id={`assignment-file-${assignment.id}`}
                type="file"
                accept={assignment.allowedExtensions
                  .map((extension) => `.${extension}`)
                  .join(",")}
                onChange={(event) =>
                  setFile(event.target.files?.item(0) ?? null)
                }
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {error ? (
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Submissions are immutable. A new attempt is created each time.
              </p>
            )}
            <Button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="gap-2"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Submit assignment
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
          Submission is currently closed for this assignment.
        </p>
      )}
    </div>
  );
}
