import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowLeft,
  CalendarClock,
  ClipboardCheck,
  Star,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CopyLinkButton } from "@/components/recruiter/copy-link-button";
import { BulkInvitePanel } from "@/components/recruiter/bulk-invite-panel";
import { ExportCandidatesPdfButton } from "@/components/recruiter/export-candidates-pdf-button";
import { OrgRequired } from "@/components/recruiter/org-required";
import { TalentComparison } from "@/components/recruiter/talent-comparison";
import {
  fetchJob,
  fetchRecruiterCandidates,
  fetchRecruiterRadarComparison,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
} from "@/lib/api";

/**
 * Recruiter job detail page. It is the filtered candidate workspace behind
 * the postings table: one posting, all candidate pipelines tagged to it, and
 * direct links into each candidate's detailed scorecard.
 */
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
  const [job, candidates] = token
    ? await Promise.all([
        fetchJob(id, token),
        fetchRecruiterCandidates(token, id),
      ])
    : [null, []];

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
  const radarIds = scoredCandidates
    .slice(0, 2)
    .map((candidate) => candidate.sequentialInterviewId);
  const radar =
    token && radarIds.length >= 2
      ? await fetchRecruiterRadarComparison(token, radarIds)
      : null;

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/recruiter/jobs"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to postings
      </Link>

      <section className="grid gap-6 border-b border-border pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Job pipeline
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {job.title}
          </h1>
          <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-6 text-muted-foreground">
            {job.description}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-muted-foreground">
              {INTERVIEW_DIFFICULTY_LABELS[job.seniority]}
            </span>
            {job.stages.map((stage) => (
              <span
                key={stage}
                className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300"
              >
                {INTERVIEW_CATEGORY_LABELS[stage]}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 lg:justify-end">
          <ExportCandidatesPdfButton jobId={job.id} />
          <CopyLinkButton jobId={job.id} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Candidates"
          value={String(candidates.length)}
          icon={<Users className="h-4 w-4" />}
        />
        <SummaryCard
          label="Completed"
          value={String(completedCount)}
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
        <SummaryCard
          label="Average score"
          value={averageScore !== null ? `${averageScore}` : "-"}
          icon={<Star className="h-4 w-4" />}
        />
        <SummaryCard
          label="Created"
          value={new Date(job.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
          icon={<CalendarClock className="h-4 w-4" />}
        />
      </section>

      <BulkInvitePanel jobId={job.id} jobTitle={job.title} />

      <TalentComparison
        candidates={candidates}
        initialRadar={radar}
        initialSelectedIds={radarIds}
        title="Candidates for this posting"
        description="Filtered to this job. Click a candidate name to open the detailed scorecard and stage feedback."
        emptyMessage="No candidates have started this posting yet. Share the job link to collect interview results here."
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-primary">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
