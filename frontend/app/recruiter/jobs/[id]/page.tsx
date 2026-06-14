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
import { CopyLinkButton } from "@/components/recruiter/copy-link-button";
import { BulkInvitePanel } from "@/components/recruiter/bulk-invite-panel";
import { ExportCandidatesPdfButton } from "@/components/recruiter/export-candidates-pdf-button";
import { JobInvitationsPanel } from "@/components/recruiter/job-invitations-panel";
import { JobShortlistCard } from "@/components/recruiter/job-shortlist-card";
import { OrgRequired } from "@/components/recruiter/org-required";
import { TalentComparison } from "@/components/recruiter/talent-comparison";
import { RecruiterAnalyticsPanel } from "@/components/recruiter/recruiter-analytics-panel";
import {
  fetchJob,
  fetchJobInvitations,
  fetchRecruiterAnalytics,
  fetchRecruiterCandidates,
  fetchRecruiterRadarComparison,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  JOB_WORK_MODE_LABELS,
} from "@/lib/api"; /** * Recruiter job detail page. It is the filtered candidate workspace behind * the postings table: one posting, all candidate pipelines tagged to it, and * direct links into each candidate's detailed scorecard. */
export default async function RecruiterJobDetailPage({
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
  const [job, candidates, analytics, invitations] = token
    ? await Promise.all([
        fetchJob(id, token),
        fetchRecruiterCandidates(token, id),
        fetchRecruiterAnalytics(token, id),
        fetchJobInvitations(token, id),
      ])
    : [null, [], null, []];
  if (!job) {
    notFound();
  }
  const scoredCandidates = candidates.filter(
    (candidate) => candidate.overallScore !== null,
  );
  const averageScore =
    scoredCandidates.length > 0
      ? Math.round(
          scoredCandidates.reduce(
            (sum, candidate) => sum + (candidate.overallScore ?? 0),
            0,
          ) / scoredCandidates.length,
        )
      : null;
  const completedCount = candidates.filter(
    (candidate) => candidate.status === "COMPLETED",
  ).length;
  const inProgressCount = candidates.filter(
    (candidate) => candidate.status !== "COMPLETED",
  ).length;
  const radarIds = scoredCandidates
    .slice(0, 2)
    .map((candidate) => candidate.sequentialInterviewId);
  const radar =
    token && radarIds.length >= 2
      ? await fetchRecruiterRadarComparison(token, radarIds)
      : null;
  const rubricRows = candidates.slice(0, 6).map((candidate) => ({
    criterion: candidate.candidateLabel,
    evidence:
      candidate.stages.length > 0
        ? candidate.stages
            .map(
              (stage) =>
                `${INTERVIEW_CATEGORY_LABELS[stage.category]}: ${stage.score === null ? stage.status : `${stage.score}/100`}`,
            )
            .join(" · ")
        : "No stage evidence has been recorded yet.",
    score:
      candidate.overallScore === null ? "Pending" : `${candidate.overallScore}`,
    action: (
      <Link
        href={`/recruiter/candidates/${candidate.sequentialInterviewId}`}
        className="underline-offset-4 hover:underline"
      >
        {" "}
        Open scorecard{" "}
      </Link>
    ),
  }));
  return (
    <div className="flex flex-col gap-8">
      {" "}
      <Link
        href="/recruiter/jobs"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {" "}
        <ArrowLeft className="h-4 w-4" /> Back to postings{" "}
      </Link>{" "}
      <section className="grid gap-8 border-b border-border pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        {" "}
        <div>
          {" "}
          <p className="text-[11px] font-medium uppercase text-muted-foreground">
            {" "}
            Job pipeline{" "}
          </p>{" "}
          <h1 className="mt-3 max-w-5xl text-5xl font-semibold leading-none tracking-tight text-foreground">
            {" "}
            {job.title}{" "}
          </h1>{" "}
          {job.companyName && (
            <p className="mt-2 text-sm font-medium text-foreground">
              {job.companyName}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {job.location && (
              <span className="border border-border px-2.5 py-1">
                {job.location}
              </span>
            )}
            {job.workMode && (
              <span className="border border-border px-2.5 py-1">
                {JOB_WORK_MODE_LABELS[job.workMode]}
              </span>
            )}
            {job.skills.slice(0, 8).map((skill) => (
              <span
                key={skill}
                className="border border-border px-2.5 py-1 font-mono text-[11px]"
              >
                {skill}
              </span>
            ))}
          </div>
          <p className="mt-5 max-w-4xl whitespace-pre-line text-sm leading-6 text-muted-foreground">
            {" "}
            {job.description}{" "}
          </p>{" "}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {" "}
            <span className="border border-border px-2.5 py-1 font-mono text-[11px] uppercase text-muted-foreground">
              {" "}
              {INTERVIEW_DIFFICULTY_LABELS[job.seniority]}{" "}
            </span>{" "}
            <span className="border border-border px-2.5 py-1 font-mono text-[11px] uppercase text-muted-foreground">
              {job.visibility === "PUBLIC" ? "Public listing" : "Private invite-only"}
            </span>
            {job.stages.map((stage) => (
              <span
                key={stage}
                className="border border-border px-2.5 py-1 font-mono text-[11px] uppercase text-muted-foreground"
              >
                {" "}
                {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
              </span>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center gap-2 lg:justify-end">
          {" "}
          <ExportCandidatesPdfButton jobId={job.id} />{" "}
          {job.visibility === "PUBLIC" ? (
            <CopyLinkButton jobId={job.id} />
          ) : (
            <span className="border border-border px-3 py-2 text-xs text-muted-foreground">
              Only invited candidates can apply
            </span>
          )}{" "}
        </div>{" "}
      </section>{" "}
      <SupportModeBanner description="This recruiter view is a decision-support workspace. Scores summarize evidence; hiring decisions remain human-reviewed and auditable." />{" "}
      <EvidenceKpiStrip
        items={[
          {
            label: "Review-ready",
            value: completedCount,
            detail: "Completed candidate scorecards scoped to this posting.",
          },
          {
            label: "In progress",
            value: inProgressCount,
            detail: "Candidate pipelines that have not completed every stage.",
          },
          {
            label: "Disparate-impact ratio",
            value: "N/A",
            detail:
              "Not collected; Karworks does not infer protected-class proxies.",
          },
          {
            label: "Average score",
            value: averageScore !== null ? averageScore : "—",
            detail: "Mean score across evaluated candidates only.",
          },
        ]}
      />{" "}
      <HairlinePanel
        title="Rubric evidence matrix"
        meta={`${candidates.length} candidates · created ${new Date(job.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
      >
        {" "}
        <RubricMatrix
          rows={rubricRows}
          empty="No candidates have started this posting yet. Share the job link to collect auditable interview evidence."
        />{" "}
      </HairlinePanel>{" "}
      <section className="flex flex-col gap-4">
        {" "}
        <header>
          {" "}
          <p className="text-[11px] font-medium uppercase text-muted-foreground">
            {" "}
            Job analytics{" "}
          </p>{" "}
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            {" "}
            Funnel & activity for this posting{" "}
          </h2>{" "}
          <p className="mt-1 text-sm text-muted-foreground">
            {" "}
            Pipeline counts, score distribution, stage completion and the
            12-week activity trend — scoped to this job only.{" "}
          </p>{" "}
        </header>{" "}
        <RecruiterAnalyticsPanel analytics={analytics} />{" "}
      </section>{" "}
      {job.visibility === "PRIVATE" ? (
        <JobInvitationsPanel jobId={job.id} invitations={invitations} />
      ) : (
        <BulkInvitePanel jobId={job.id} jobTitle={job.title} />
      )}{" "}
      <JobShortlistCard jobId={job.id} />{" "}
      <TalentComparison
        candidates={candidates}
        initialRadar={radar}
        initialSelectedIds={radarIds}
        title="Candidates for this posting"
        description="Filtered to this job. Click a candidate name to open the detailed scorecard and stage feedback."
        emptyMessage="No candidates have started this posting yet. Share the job link to collect interview results here."
      />{" "}
    </div>
  );
}
