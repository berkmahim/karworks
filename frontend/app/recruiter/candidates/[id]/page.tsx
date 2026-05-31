import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft, ShieldAlert, ThumbsDown, ThumbsUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { CandidateReviewControls } from "@/components/recruiter/candidate-review-controls";
import { CandidateCollaborationPanel } from "@/components/recruiter/candidate-collaboration-panel";
import { CandidateSchedulePanel } from "@/components/recruiter/candidate-schedule-panel";
import { CopilotSummaryCard } from "@/components/recruiter/copilot-summary-card";
import { OrgRequired } from "@/components/recruiter/org-required";
import { PrintScorecardButton } from "@/components/recruiter/print-scorecard-button";
import { SyncToAtsButton } from "@/components/recruiter/sync-to-ats-button";
import {
  fetchAtsIntegrations,
  fetchCandidateCollaboration,
  fetchInterviewSchedules,
  fetchRecruiterCandidateCopilot,
  fetchRecruiterCandidateDetail,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  type RecruiterStageScorecard,
} from "@/lib/api";

/**
 * `/recruiter/candidates/[id]` — drill-down for one candidate pipeline. The
 * id is a SequentialInterview UUID; the backend scopes the read to the active
 * org, so a flow from another tenant 404s. Renders the rolled-up header plus a
 * scorecard per stage.
 */
export default async function RecruiterCandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { getToken, orgId } = await auth();
  if (!orgId) {
    return <OrgRequired />;
  }

  const token = await getToken();
  const [detail, collaboration, integrations, schedules, copilotSummary] = token
    ? await Promise.all([
        fetchRecruiterCandidateDetail(token, id),
        fetchCandidateCollaboration(token, id),
        fetchAtsIntegrations(token),
        fetchInterviewSchedules(token, { sequentialInterviewId: id }),
        fetchRecruiterCandidateCopilot(token, id),
      ])
    : [null, [], [], [], null];
  if (!detail) {
    notFound();
  }

  // Only providers with stored credentials can receive a candidate push.
  const connectedAtsProviders = integrations
    .filter((row) => row.hasCredentials)
    .map((row) => row.provider);

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/recruiter"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      {/* Header */}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Candidate
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {detail.candidateLabel}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {detail.targetRole ?? "No target role"}
            {detail.jobTitle ? ` · applied to ${detail.jobTitle}` : ""} ·{" "}
            {INTERVIEW_DIFFICULTY_LABELS[detail.difficulty]}
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <PrintScorecardButton
            sequentialInterviewId={detail.sequentialInterviewId}
          />
          <SyncToAtsButton
            sequentialInterviewId={detail.sequentialInterviewId}
            providers={connectedAtsProviders}
          />
          <div className="text-left sm:text-right">
            <p className="flex items-center gap-1 text-xs uppercase tracking-wider text-muted-foreground sm:justify-end">
              Overall
              <InfoHint content="The candidate's combined interview score out of 100, averaged across all completed stages. Shows “—” until at least one stage is evaluated." />
            </p>
            <p className="text-3xl font-bold tabular-nums text-foreground">
              {detail.overallScore !== null ? `${detail.overallScore}` : "—"}
              <span className="text-base font-normal text-muted-foreground">
                {detail.overallScore !== null ? " / 100" : ""}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {detail.status}
            </p>
          </div>
        </div>
      </section>

      <CandidateReviewControls
        sequentialInterviewId={detail.sequentialInterviewId}
        initialStatus={detail.pipelineStatus}
        initialNote={detail.note}
      />

      <CopilotSummaryCard
        sequentialInterviewId={detail.sequentialInterviewId}
        initialSummary={copilotSummary}
      />

      <CandidateSchedulePanel
        sequentialInterviewId={detail.sequentialInterviewId}
        jobId={detail.jobId}
        candidateEmail={detail.candidateEmail}
        initialSchedules={schedules}
      />

      <CandidateCollaborationPanel
        sequentialInterviewId={detail.sequentialInterviewId}
        initialItems={collaboration}
      />

      {/* Per-stage scorecards */}
      {detail.stages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No stages have been scored for this candidate yet.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {detail.stages.map((stage) => (
            <StageCard
              key={stage.interviewId ?? stage.category}
              stage={stage}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StageCard({ stage }: { stage: RecruiterStageScorecard }) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="flex flex-col gap-5 p-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="flex items-center gap-1.5 text-lg font-semibold text-foreground">
              {INTERVIEW_CATEGORY_LABELS[stage.category]}
              <InfoHint content="One stage of the interview (for example screening, technical, or coding). The number on the right is the AI's 0–100 score for this stage alone." />
            </h2>
            <p className="text-xs text-muted-foreground">{stage.status}</p>
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {stage.score !== null ? stage.score : "—"}
            </span>
            {stage.score !== null && (
              <span className="text-sm text-muted-foreground"> / 100</span>
            )}
          </div>
        </div>

        {/* Skill axes */}
        {stage.skillRatings.length > 0 && (
          <div className="grid gap-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Skill breakdown
              <InfoHint content="Per-skill ratings (0–100) the AI assigned within this stage, such as problem solving or communication. The bar length reflects the score." />
            </h3>
            {stage.skillRatings.map((axis) => (
              <div key={axis.skill} className="flex items-center gap-3">
                <span className="w-40 shrink-0 truncate text-xs text-muted-foreground">
                  {axis.skill}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted/50">
                  <div
                    className="h-full rounded-full bg-emerald-400/70"
                    style={{
                      width: `${Math.max(0, Math.min(100, axis.score))}%`,
                    }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-xs tabular-nums text-foreground">
                  {axis.score}
                </span>
              </div>
            ))}
          </div>
        )}

        {stage.integrity && (
          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <ShieldAlert className="h-3.5 w-3.5 text-primary" />
                  Integrity
                  <InfoHint content="Paste, tab-switch, and focus-loss counts from the coding room. This is a review signal, not an automatic cheating verdict." />
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stage.integrity.flags.join(" ")}
                </p>
              </div>
              <span
                className={[
                  "rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
                  stage.integrity.riskLevel === "high"
                    ? "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : stage.integrity.riskLevel === "medium"
                      ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                ].join(" ")}
              >
                {stage.integrity.riskLevel} risk
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <IntegrityMetric
                label="Pastes"
                value={String(stage.integrity.pasteCount)}
              />
              <IntegrityMetric
                label="Pasted chars"
                value={String(stage.integrity.pastedChars)}
              />
              <IntegrityMetric
                label="Focus away"
                value={`${Math.round(stage.integrity.blurMs / 1000)}s`}
              />
              <IntegrityMetric
                label="Tab switches"
                value={String(stage.integrity.tabSwitches)}
              />
            </div>
          </div>
        )}

        {/* Strengths + weaknesses */}
        {(stage.pros.length > 0 || stage.cons.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {stage.pros.length > 0 && (
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <ThumbsUp className="h-3.5 w-3.5" /> Strengths
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {stage.pros.map((p, i) => (
                    <li key={i} className="text-sm text-muted-foreground">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {stage.cons.length > 0 && (
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <ThumbsDown className="h-3.5 w-3.5" /> Areas to improve
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {stage.cons.map((c, i) => (
                    <li key={i} className="text-sm text-muted-foreground">
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Detailed feedback */}
        {stage.detailedFeedback && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Detailed feedback
            </h3>
            <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">
              {stage.detailedFeedback}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function IntegrityMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/70 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}
