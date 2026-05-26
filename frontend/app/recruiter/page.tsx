import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import { getDisplayName } from "@/lib/user";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Briefcase, PlusCircle, Star, Target, Users } from "lucide-react";
import { TalentComparison } from "@/components/recruiter/talent-comparison";
import { OrgRequired } from "@/components/recruiter/org-required";
import {
  fetchRecruiterAnalytics,
  fetchRecruiterCandidates,
  fetchRecruiterRadarComparison,
  INTERVIEW_CATEGORY_LABELS,
  type RecruiterAnalyticsSummary,
} from "@/lib/api";

/**
 * RecruiterDashboard — landing page for authenticated recruiters/companies.
 * Shows aggregate stats, a CTA to create a job posting, and a placeholder
 * data table of candidates who have completed interviews.
 */
export default async function RecruiterDashboardPage() {
  const [user, { getToken, orgId }] = await Promise.all([
    currentUser(),
    auth(),
  ]);
  const displayName = getDisplayName(user);

  // No active organization → the tenant-scoped panel has nothing to show and
  // every API call would 403. Guide the recruiter to create one first.
  if (!orgId) {
    return <OrgRequired />;
  }

  const token = await getToken();
  const [analytics, candidates] = await Promise.all([
    token ? fetchRecruiterAnalytics(token) : Promise.resolve(null),
    token ? fetchRecruiterCandidates(token) : Promise.resolve([]),
  ]);
  const radarIds = candidates
    .filter((candidate) => candidate.overallScore !== null)
    .slice(0, 2)
    .map((candidate) => candidate.sequentialInterviewId);
  const radar =
    token && radarIds.length >= 2
      ? await fetchRecruiterRadarComparison(token, radarIds)
      : null;
  const scoredCandidates = candidates.filter((c) => c.overallScore !== null);
  const averageScore = analytics?.averageScore ?? null;
  const activeJobs = analytics?.activeJobs ?? 0;
  const totalCandidates = analytics?.totalCandidates ?? candidates.length;

  return (
    <div className="flex flex-col gap-10">
      {/* ── Header ── */}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Recruiter Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            Talent Pool, {displayName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Browse AI-vetted candidates or create a new job posting.
          </p>
        </div>

        {/* Primary CTA */}
        <Button size="lg" className="gap-2 self-start sm:self-auto" asChild>
          <Link href="/recruiter/jobs/new">
            <PlusCircle className="h-4 w-4" />
            Create Job Posting
          </Link>
        </Button>
      </section>

      {/* ── Stats row ── */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Briefcase className="h-4 w-4 text-muted-foreground" />}
          label="Active Job Postings"
          value={String(activeJobs)}
        />
        <StatCard
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          label="Candidates in Pool"
          value={String(totalCandidates)}
        />
        <StatCard
          icon={<Star className="h-4 w-4 text-muted-foreground" />}
          label="Avg. Candidate Score"
          value={averageScore !== null ? String(averageScore) : "—"}
        />
      </section>

      <RecruiterAnalyticsPanel analytics={analytics} />

      <section>
        <TalentComparison
          candidates={candidates}
          initialRadar={radar}
          initialSelectedIds={radarIds}
        />
      </section>
    </div>
  );
}

/* ── Sub-components ── */

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function RecruiterAnalyticsPanel({
  analytics,
}: {
  analytics: RecruiterAnalyticsSummary | null;
}) {
  const maxBucket =
    analytics?.scoreBuckets.reduce((max, bucket) => Math.max(max, bucket.count), 0) ??
    0;

  return (
    <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="h-4 w-4 text-primary" />
            Funnel Health
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <MetricTile
            icon={<Target className="h-4 w-4" />}
            label="Completion Rate"
            value={analytics ? `${analytics.completionRate}%` : "—"}
          />
          <MetricTile
            icon={<Users className="h-4 w-4" />}
            label="Completed"
            value={
              analytics
                ? `${analytics.completedCandidates}/${analytics.totalCandidates}`
                : "—"
            }
          />
          <MetricTile
            icon={<Briefcase className="h-4 w-4" />}
            label="Expired Jobs"
            value={analytics ? String(analytics.expiredJobs) : "—"}
          />
        </CardContent>
        <CardContent className="grid gap-5 border-t border-border pt-5 md:grid-cols-2">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Pipeline
            </p>
            <div className="space-y-2">
              {(analytics?.pipeline ?? []).map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between rounded-lg border border-border bg-background/40 px-3 py-2"
                >
                  <span className="text-sm text-muted-foreground">
                    {formatPipelineStatus(item.status)}
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Score Distribution
            </p>
            <div className="space-y-3">
              {(analytics?.scoreBuckets ?? []).map((bucket) => (
                <div key={bucket.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{bucket.label}</span>
                    <span className="font-medium text-foreground">
                      {bucket.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{
                        width:
                          maxBucket > 0
                            ? `${Math.max(8, (bucket.count / maxBucket) * 100)}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm">Stage Completion</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(analytics?.stages ?? []).map((stage) => {
            const completion =
              stage.total > 0 ? Math.round((stage.completed / stage.total) * 100) : 0;
            return (
              <div
                key={stage.category}
                className="rounded-lg border border-border bg-background/40 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {INTERVIEW_CATEGORY_LABELS[stage.category]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {stage.completed}/{stage.total} complete
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {stage.averageScore ?? "—"}
                  </p>
                </div>
                <div className="mt-3 h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}

function MetricTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-4">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-medium">{label}</span>
        {icon}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
    </div>
  );
}

function formatPipelineStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
