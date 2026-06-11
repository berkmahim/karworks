import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";
import {
  EvidenceKpiStrip,
  HairlinePanel,
  RubricMatrix,
  SupportModeBanner,
} from "@/components/ui/evidence-layout";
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
} from "@/lib/api"; /** * `/recruiter/candidates/[id]` — drill-down for one candidate pipeline. The * id is a SequentialInterview UUID; the backend scopes the read to the active * org, so a flow from another tenant 404s. Renders the rolled-up header plus a * scorecard per stage. */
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
      {" "}
      <Link
        href="/recruiter"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {" "}
        <ArrowLeft className="h-4 w-4" /> Back to dashboard{" "}
      </Link>{" "}
      <section className="grid gap-6 border-b border-border pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        {" "}
        <div>
          {" "}
          <p className="text-[11px] font-medium uppercase text-muted-foreground">
            {" "}
            Candidate{" "}
          </p>{" "}
          <h1 className="mt-3 max-w-4xl text-5xl font-semibold leading-none tracking-tight text-foreground">
            {" "}
            {detail.candidateLabel}{" "}
          </h1>{" "}
          <p className="mt-4 text-sm text-muted-foreground">
            {" "}
            {detail.targetRole ?? "No target role"}{" "}
            {detail.jobTitle ? ` · applied to ${detail.jobTitle}` : ""} ·{" "}
            {INTERVIEW_DIFFICULTY_LABELS[detail.difficulty]}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex flex-col items-start gap-3 sm:items-end">
          {" "}
          <PrintScorecardButton
            sequentialInterviewId={detail.sequentialInterviewId}
          />{" "}
          <SyncToAtsButton
            sequentialInterviewId={detail.sequentialInterviewId}
            providers={connectedAtsProviders}
          />{" "}
        </div>{" "}
      </section>{" "}
      <SupportModeBanner description="This scorecard is evidence support for a recruiter. Use the rubric rows, transcript-derived feedback, and collaboration trail before making a hiring decision." />{" "}
      <EvidenceKpiStrip
        items={[
          {
            label: "Overall score",
            value: detail.overallScore !== null ? detail.overallScore : "—",
            detail:
              "Combined stage score when at least one stage is evaluated.",
          },
          {
            label: "Review state",
            value: detail.pipelineStatus,
            detail: "Recruiter-controlled pipeline status.",
          },
          {
            label: "Interview status",
            value: detail.status,
            detail: "System status for this sequential interview flow.",
          },
          {
            label: "Stages",
            value: detail.stages.length,
            detail: "Configured evidence sources for this candidate.",
          },
        ]}
      />{" "}
      <CandidateReviewControls
        sequentialInterviewId={detail.sequentialInterviewId}
        initialStatus={detail.pipelineStatus}
        initialNote={detail.note}
      />{" "}
      <CopilotSummaryCard
        sequentialInterviewId={detail.sequentialInterviewId}
        initialSummary={copilotSummary}
      />{" "}
      <CandidateSchedulePanel
        sequentialInterviewId={detail.sequentialInterviewId}
        jobId={detail.jobId}
        candidateEmail={detail.candidateEmail}
        initialSchedules={schedules}
      />{" "}
      <CandidateCollaborationPanel
        sequentialInterviewId={detail.sequentialInterviewId}
        initialItems={collaboration}
      />{" "}
      {/* Per-stage scorecards */}{" "}
      {detail.stages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {" "}
          No stages have been scored for this candidate yet.{" "}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {" "}
          {detail.stages.map((stage) => (
            <StageCard
              key={stage.interviewId ?? stage.category}
              stage={stage}
            />
          ))}{" "}
        </div>
      )}{" "}
    </div>
  );
}
function StageCard({ stage }: { stage: RecruiterStageScorecard }) {
  const skillEvidence =
    stage.skillRatings.length > 0
      ? stage.skillRatings
          .map((axis) => `${axis.skill}: ${axis.score}/100`)
          .join(" · ")
      : "No per-skill ratings were produced for this stage.";
  const integrityEvidence = stage.integrity
    ? `${stage.integrity.riskLevel} risk · ${stage.integrity.pasteCount} pastes · ${stage.integrity.tabSwitches} tab switches · ${Math.round(stage.integrity.blurMs / 1000)}s focus away`
    : "No integrity telemetry for this stage.";
  return (
    <HairlinePanel
      title={INTERVIEW_CATEGORY_LABELS[stage.category]}
      meta={
        <span className="font-mono text-xs uppercase">
          {" "}
          {stage.status} ·{" "}
          {stage.score !== null ? `${stage.score}/100` : "pending"}{" "}
        </span>
      }
    >
      {" "}
      <RubricMatrix
        rows={[
          {
            criterion: "Stage score",
            evidence: `System; status: ${stage.status}`,
            score: stage.score !== null ? `${stage.score}/100` : "Pending",
            action: "Reviewer validates",
          },
          {
            criterion: "Skill ratings",
            evidence: skillEvidence,
            score: `${stage.skillRatings.length} axes`,
            action: "Map to rubric",
          },
          {
            criterion: "Strengths",
            evidence: stage.pros.length
              ? stage.pros.join(" · ")
              : "No strengths recorded.",
            score: `${stage.pros.length} notes`,
            action: "Verify evidence",
          },
          {
            criterion: "Risks / gaps",
            evidence: stage.cons.length
              ? stage.cons.join(" · ")
              : "No gaps recorded.",
            score: `${stage.cons.length} notes`,
            action: "Verify evidence",
          },
          {
            criterion: "Integrity",
            evidence: integrityEvidence,
            score: stage.integrity ? stage.integrity.riskLevel : "N/A",
            action: "Advisory only",
          },
          {
            criterion: "Detailed feedback",
            evidence: stage.detailedFeedback || "No narrative feedback yet.",
            score: "Transcript-derived",
            action: "Human-in-loop",
          },
        ]}
      />{" "}
    </HairlinePanel>
  );
}
