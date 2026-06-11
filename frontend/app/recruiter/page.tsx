import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import { getDisplayName } from "@/lib/user";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Briefcase, PlusCircle, Star, Users } from "lucide-react";
import { TalentComparison } from "@/components/recruiter/talent-comparison";
import { OrgRequired } from "@/components/recruiter/org-required";
import { ExportAnalyticsCsvButton } from "@/components/recruiter/export-analytics-csv-button";
import { RecruiterAnalyticsPanel } from "@/components/recruiter/recruiter-analytics-panel";
import {
  fetchRecruiterAnalytics,
  fetchRecruiterCandidates,
  fetchRecruiterRadarComparison,
} from "@/lib/api"; /** * RecruiterDashboard — landing page for authenticated recruiters/companies. * Shows aggregate stats, a CTA to create a job posting, and a placeholder * data table of candidates who have completed interviews. */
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
      {" "}
      {/* ── Header ── */}{" "}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        {" "}
        <div>
          {" "}
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {" "}
            Recruiter Dashboard{" "}
          </p>{" "}
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {" "}
            Talent Pool, {displayName}{" "}
          </h1>{" "}
          <p className="mt-2 text-sm text-muted-foreground">
            {" "}
            Browse AI-vetted candidates or create a new job posting.{" "}
          </p>{" "}
        </div>{" "}
        {/* Primary CTA */}{" "}
        <Button size="lg" className="gap-2 self-start sm:self-auto" asChild>
          <Link href="/recruiter/jobs/new">
            {" "}
            <PlusCircle className="h-4 w-4" /> Create Job Posting{" "}
          </Link>
        </Button>{" "}
      </section>{" "}
      {/* ── Stats row ── */}{" "}
      <section className="grid gap-4 sm:grid-cols-3">
        {" "}
        <StatCard
          icon={<Briefcase className="h-4 w-4 text-muted-foreground" />}
          label="Active Job Postings"
          value={String(activeJobs)}
          hint="Postings that are currently open and accepting candidates. Closed and draft postings are not counted here."
        />{" "}
        <StatCard
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          label="Candidates in Pool"
          value={String(totalCandidates)}
          hint="Total number of candidates who have started an interview for any posting in this organization."
        />{" "}
        <StatCard
          icon={<Star className="h-4 w-4 text-muted-foreground" />}
          label="Avg. Candidate Score"
          value={averageScore !== null ? String(averageScore) : "—"}
          hint="The mean overall interview score (0–100) across all evaluated candidates. Shows “—” until at least one interview is scored."
        />{" "}
      </section>{" "}
      <div className="flex justify-end">
        {" "}
        <ExportAnalyticsCsvButton />{" "}
      </div>{" "}
      <RecruiterAnalyticsPanel analytics={analytics} />{" "}
      <section>
        {" "}
        <TalentComparison
          candidates={candidates}
          initialRadar={radar}
          initialSelectedIds={radarIds}
        />{" "}
      </section>{" "}
    </div>
  );
}
/* ── Sub-components ── */ function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: React.ReactNode;
}) {
  return (
    <Card className="bg-card border-border">
      {" "}
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        {" "}
        <CardTitle className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {" "}
          {label}{" "}
          {hint ? (
            <InfoHint content={hint} label={`About ${label}`} />
          ) : null}{" "}
        </CardTitle>{" "}
        {icon}{" "}
      </CardHeader>{" "}
      <CardContent>
        {" "}
        <p className="text-2xl font-semibold tracking-tight text-foreground">
          {" "}
          {value}{" "}
        </p>{" "}
      </CardContent>{" "}
    </Card>
  );
}
