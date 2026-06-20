"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  Download,
  FileText,
  Loader2,
  MessageSquarePlus,
  Plus,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  type ApplicationAssignment,
  type ApplicationStage,
  type ApplicationStatus,
  type AssignmentReviewDecision,
  type AssignmentSubmission,
  type AssignmentSubmissionMode,
  type JobApplicationDetail,
  createApplicationAssignment,
  createApplicationStageNote,
  extendApplicationAssignmentDeadline,
  fetchApplicationSubmissionFileUrl,
  reviewApplicationAssignmentSubmission,
  updateRecruiterApplicationStatus,
} from "@/lib/api";

const APPLICATION_STATUSES: ApplicationStatus[] = [
  "APPLIED",
  "IN_PROGRESS",
  "UNDER_REVIEW",
  "REJECTED",
  "HIRED",
  "WITHDRAWN",
  "ARCHIVED",
];

const SUBMISSION_MODES: AssignmentSubmissionMode[] = [
  "FILE_ONLY",
  "LINK_ONLY",
  "FILE_OR_LINK",
];

const REVIEW_DECISIONS: AssignmentReviewDecision[] = [
  "APPROVED",
  "REJECTED",
  "REVISION_REQUESTED",
];

/**
 * Recruiter operations for one application. This component deliberately keeps
 * internal notes, review decisions, and candidate-visible feedback separated so
 * reviewers do not accidentally expose private evaluation metadata.
 */
export function RecruiterApplicationWorkspace({
  application,
}: {
  application: JobApplicationDetail;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [status, setStatus] = useState<ApplicationStatus>(application.status);
  const [reason, setReason] = useState("");
  const [pendingStatus, setPendingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateStatus = async () => {
    setPendingStatus(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await updateRecruiterApplicationStatus(token, application.id, {
        status,
        reason: reason.trim() || undefined,
        idempotencyKey: crypto.randomUUID(),
      });
      setReason("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update application.",
      );
    } finally {
      setPendingStatus(false);
    }
  };

  return (
    <div className="grid gap-7">
      <section className="border border-border bg-card p-5">
        <div className="grid gap-4 lg:grid-cols-[220px_1fr_auto] lg:items-end">
          <div className="grid gap-2">
            <Label htmlFor="application-status">Application status</Label>
            <select
              id="application-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ApplicationStatus)
              }
              className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            >
              {APPLICATION_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {option.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="application-status-reason">
              Reason or feedback note
            </Label>
            <Input
              id="application-status-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional candidate-visible process note"
            />
          </div>
          <Button
            type="button"
            onClick={updateStatus}
            disabled={pendingStatus}
            className="gap-2"
          >
            {pendingStatus ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Update
          </Button>
        </div>
        {error ? (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </section>

      <section className="grid gap-4">
        {application.stages.map((stage) => (
          <RecruiterStagePanel
            key={stage.id}
            applicationId={application.id}
            stage={stage}
          />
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

function RecruiterStagePanel({
  applicationId,
  stage,
}: {
  applicationId: string;
  stage: ApplicationStage;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [note, setNote] = useState("");
  const [notePending, setNotePending] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [deadlineAt, setDeadlineAt] = useState("");
  const [submissionMode, setSubmissionMode] =
    useState<AssignmentSubmissionMode>("FILE_OR_LINK");
  const [allowedExtensions, setAllowedExtensions] = useState("pdf, zip");
  const [maxFileSizeMb, setMaxFileSizeMb] = useState("10");
  const [revisionsAllowed, setRevisionsAllowed] = useState(false);
  const [maxRevisions, setMaxRevisions] = useState("1");
  const [reviewerUserId, setReviewerUserId] = useState(
    stage.reviewerUserId ?? "",
  );
  const [assignmentPending, setAssignmentPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addNote = async () => {
    if (!note.trim()) return;
    setNotePending(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await createApplicationStageNote(token, applicationId, stage.id, {
        body: note.trim(),
      });
      setNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add note.");
    } finally {
      setNotePending(false);
    }
  };

  const createAssignment = async () => {
    setAssignmentPending(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await createApplicationAssignment(token, applicationId, stage.id, {
        title: title.trim(),
        description: description.trim(),
        requirements: requirements.trim() || null,
        deadlineAt: localDateTimeToIso(deadlineAt),
        submissionMode,
        allowedExtensions: parseCsv(allowedExtensions),
        maxFileSizeBytes:
          Math.max(1, Math.min(50, Number(maxFileSizeMb) || 10)) * 1024 * 1024,
        revisionsAllowed,
        maxRevisions: revisionsAllowed
          ? Math.max(1, Math.min(10, Number(maxRevisions) || 1))
          : null,
        reviewerUserId: reviewerUserId.trim() || null,
        idempotencyKey: crypto.randomUUID(),
      });
      setTitle("");
      setDescription("");
      setRequirements("");
      setDeadlineAt("");
      setAssignmentOpen(false);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create assignment.",
      );
    } finally {
      setAssignmentPending(false);
    }
  };

  return (
    <article className="border border-border bg-card p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Stage {stage.order} · {stage.kind.replaceAll("_", " ")}
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">
            {stage.name}
          </h2>
          <p className="mt-1 font-mono text-xs uppercase text-muted-foreground">
            {stage.status} · reviewer {stage.reviewerUserId ?? "unassigned"}
          </p>
        </div>
        <p className="font-mono text-xs uppercase text-muted-foreground">
          {stage.progressionTrigger.replaceAll("_", " ")}
        </p>
      </div>

      <div className="mt-5 grid gap-3">
        {stage.assignments.map((assignment) => (
          <RecruiterAssignmentPanel
            key={assignment.id}
            assignment={assignment}
          />
        ))}
      </div>

      <div className="mt-5 grid gap-3 border-t border-border pt-4">
        <div className="grid gap-2">
          <Label htmlFor={`stage-note-${stage.id}`}>Internal stage note</Label>
          <Textarea
            id={`stage-note-${stage.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            placeholder="Only visible to recruiters."
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Internal notes stay separate from candidate-visible feedback.
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignmentOpen((value) => !value)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Assignment
            </Button>
            <Button
              type="button"
              onClick={addNote}
              disabled={notePending || !note.trim()}
              className="gap-2"
            >
              {notePending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MessageSquarePlus className="h-4 w-4" />
              )}
              Add note
            </Button>
          </div>
        </div>
      </div>

      {assignmentOpen ? (
        <div className="mt-5 grid gap-3 border border-border bg-background p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="grid gap-2">
              <Label>Assignment title</Label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Role case study"
              />
            </div>
            <div className="grid gap-2">
              <Label>Deadline</Label>
              <Input
                type="datetime-local"
                value={deadlineAt}
                onChange={(event) => setDeadlineAt(event.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </div>
          <div className="grid gap-2">
            <Label>Requirements</Label>
            <Input
              value={requirements}
              onChange={(event) => setRequirements(event.target.value)}
              placeholder="Optional acceptance criteria"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="grid gap-2">
              <Label>Submission</Label>
              <select
                value={submissionMode}
                onChange={(event) =>
                  setSubmissionMode(
                    event.target.value as AssignmentSubmissionMode,
                  )
                }
                className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
              >
                {SUBMISSION_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>Extensions</Label>
              <Input
                value={allowedExtensions}
                onChange={(event) => setAllowedExtensions(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Max MB</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={maxFileSizeMb}
                onChange={(event) => setMaxFileSizeMb(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Reviewer user id</Label>
              <Input
                value={reviewerUserId}
                onChange={(event) => setReviewerUserId(event.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={revisionsAllowed}
              onChange={(event) => setRevisionsAllowed(event.target.checked)}
            />
            Allow revisions
          </label>
          {revisionsAllowed ? (
            <div className="grid max-w-[180px] gap-2">
              <Label>Max revisions</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={maxRevisions}
                onChange={(event) => setMaxRevisions(event.target.value)}
              />
            </div>
          ) : null}
          <Button
            type="button"
            onClick={createAssignment}
            disabled={assignmentPending}
            className="w-fit gap-2"
          >
            {assignmentPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Create assignment
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function RecruiterAssignmentPanel({
  assignment,
}: {
  assignment: ApplicationAssignment;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [newDeadlineAt, setNewDeadlineAt] = useState("");
  const [extensionReason, setExtensionReason] = useState("");
  const [pendingDeadline, setPendingDeadline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extendDeadline = async () => {
    setPendingDeadline(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await extendApplicationAssignmentDeadline(token, assignment.id, {
        newDeadlineAt: localDateTimeToIso(newDeadlineAt),
        reason: extensionReason.trim(),
        idempotencyKey: crypto.randomUUID(),
      });
      setNewDeadlineAt("");
      setExtensionReason("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not extend deadline.",
      );
    } finally {
      setPendingDeadline(false);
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
        </div>
        <div className="text-sm text-muted-foreground md:text-right">
          <p>Due {new Date(assignment.deadlineAt).toLocaleString()}</p>
          <p className="mt-1">
            {assignment.submissions.length} submission
            {assignment.submissions.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {assignment.submissions.length > 0 ? (
        <div className="mt-4 divide-y divide-border border border-border">
          {assignment.submissions.map((submission) => (
            <SubmissionReviewPanel
              key={submission.id}
              assignmentId={assignment.id}
              submission={submission}
            />
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 border-t border-border pt-4 md:grid-cols-[210px_1fr_auto] md:items-end">
        <div className="grid gap-2">
          <Label>New deadline</Label>
          <Input
            type="datetime-local"
            value={newDeadlineAt}
            onChange={(event) => setNewDeadlineAt(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label>Extension reason</Label>
          <Input
            value={extensionReason}
            onChange={(event) => setExtensionReason(event.target.value)}
            placeholder="Candidate requested more time"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={extendDeadline}
          disabled={
            pendingDeadline ||
            !newDeadlineAt ||
            extensionReason.trim().length < 3
          }
          className="gap-2"
        >
          {pendingDeadline ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Extend
        </Button>
      </div>
      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}

function SubmissionReviewPanel({
  assignmentId,
  submission,
}: {
  assignmentId: string;
  submission: AssignmentSubmission;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [decision, setDecision] =
    useState<AssignmentReviewDecision>("APPROVED");
  const [score, setScore] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [candidateFeedback, setCandidateFeedback] = useState("");
  const [candidateFeedbackVisible, setCandidateFeedbackVisible] =
    useState(false);
  const [pendingReview, setPendingReview] = useState(false);
  const [pendingDownload, setPendingDownload] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openFile = async () => {
    setPendingDownload(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const url = await fetchApplicationSubmissionFileUrl(token, submission.id);
      if (!url) throw new Error("File URL is not available.");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open file.");
    } finally {
      setPendingDownload(false);
    }
  };

  const review = async () => {
    setPendingReview(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await reviewApplicationAssignmentSubmission(
        token,
        assignmentId,
        submission.id,
        {
          decision,
          score: score ? Math.max(0, Math.min(100, Number(score))) : null,
          internalNotes: internalNotes.trim() || null,
          candidateFeedback: candidateFeedback.trim() || null,
          candidateFeedbackVisible,
          idempotencyKey: crypto.randomUUID(),
        },
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review.");
    } finally {
      setPendingReview(false);
    }
  };

  return (
    <div className="grid gap-3 p-3 text-sm">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Attempt {submission.attempt} · {submission.status} ·{" "}
            {new Date(submission.submittedAt).toLocaleString()}
          </p>
          <p className="mt-1">
            {submission.fileName ?? submission.linkUrl ?? "Submission record"}
          </p>
        </div>
        {submission.fileName ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openFile}
            disabled={pendingDownload}
            className="gap-2"
          >
            {pendingDownload ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Open file
          </Button>
        ) : null}
      </div>
      {submission.linkUrl ? (
        <a
          href={submission.linkUrl}
          target="_blank"
          rel="noreferrer"
          className="w-fit text-sm underline underline-offset-4"
        >
          Open submitted link
        </a>
      ) : null}
      <div className="grid gap-3 border-t border-border pt-3 md:grid-cols-[180px_110px_1fr]">
        <div className="grid gap-2">
          <Label>Decision</Label>
          <select
            value={decision}
            onChange={(event) =>
              setDecision(event.target.value as AssignmentReviewDecision)
            }
            className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
          >
            {REVIEW_DECISIONS.map((option) => (
              <option key={option} value={option}>
                {option.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label>Score</Label>
          <Input
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(event) => setScore(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label>Internal notes</Label>
          <Input
            value={internalNotes}
            onChange={(event) => setInternalNotes(event.target.value)}
            placeholder="Recruiter-only rationale"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label>Candidate feedback</Label>
        <Textarea
          value={candidateFeedback}
          onChange={(event) => setCandidateFeedback(event.target.value)}
          rows={2}
          placeholder="Optional feedback shown only when enabled"
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={candidateFeedbackVisible}
            onChange={(event) =>
              setCandidateFeedbackVisible(event.target.checked)
            }
          />
          Show feedback to candidate
        </label>
        <Button
          type="button"
          onClick={review}
          disabled={pendingReview}
          className="gap-2"
        >
          {pendingReview ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save review
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}

function localDateTimeToIso(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Choose a valid future date and time.");
  }
  return parsed.toISOString();
}

function parseCsv(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((item) => item.trim().replace(/^\./, "").toLowerCase())
        .filter(Boolean),
    ),
  );
}
