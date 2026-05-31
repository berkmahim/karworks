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
import { InfoHint } from "@/components/ui/info-hint";
import { CopyLinkButton } from "@/components/recruiter/copy-link-button";
import { BulkInvitePanel } from "@/components/recruiter/bulk-invite-panel";
import { ExportCandidatesPdfButton } from "@/components/recruiter/export-candidates-pdf-button";
import { JobShortlistCard } from "@/components/recruiter/job-shortlist-card";
import { OrgRequired } from "@/components/recruiter/org-required";
import { TalentComparison } from "@/components/recruiter/talent-comparison";
import { RecruiterAnalyticsPanel } from "@/components/recruiter/recruiter-analytics-panel";
import {
  fetchJob,
  fetchRecruiterAnalytics,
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
  const [job, candidates, analytics] = token
    ? await Promise.all([
        fetchJob(id, token),
        fetchRecruiterCandidates(token, id),
        fetchRecruiterAnalytics(token, id),
      ])
    : [null, [], null];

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
            <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
              {INTERVIEW_DIFFICULTY_LABELS[job.seniority]}
            </span>
            {job.stages.map((stage) => (
              <span
                key={stage}
                className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300"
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
          hint="Everyone who has started an interview for this specific posting."
        />
        <SummaryCard
          label="Completed"
          value={String(completedCount)}
          icon={<ClipboardCheck className="h-4 w-4" />}
          hint="Candidates who have finished every interview stage for this posting."
        />
        <SummaryCard
          label="Average score"
          value={averageScore !== null ? `${averageScore}` : "-"}
          icon={<Star className="h-4 w-4" />}
          hint="Mean overall score (0–100) across candidates who have been evaluated for this posting."
        />
        <SummaryCard
          label="Created"
          value={new Date(job.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
          icon={<CalendarClock className="h-4 w-4" />}
          hint="The date this posting was created."
        />
      </section>

      <section className="flex flex-col gap-4">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Job analytics
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            Funnel & activity for this posting
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pipeline counts, score distribution, stage completion and the
            12-week activity trend — scoped to this job only.
          </p>
        </header>
        <RecruiterAnalyticsPanel analytics={analytics} />
      </section>

      <BulkInvitePanel jobId={job.id} jobTitle={job.title} />

      <JobShortlistCard jobId={job.id} />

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
  hint,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
            {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
          </p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-primary">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
