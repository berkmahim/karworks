import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { HiringDefensibilityView } from "@/components/recruiter/hiring-defensibility-view";
import { fetchHiringDefensibility, fetchJobs } from "@/lib/api";
import type { HiringDefensibility } from "@/lib/api";

const EMPTY: HiringDefensibility = {
  advanced: { count: 0, scoredCount: 0, mean: null, median: null, min: null, max: null },
  rejected: { count: 0, scoredCount: 0, mean: null, median: null, min: null, max: null },
  pending: { count: 0, scoredCount: 0, mean: null, median: null, min: null, max: null },
  separation: { value: null, label: "insufficient" },
  coverage: { decided: 0, decidedWithScore: 0, rate: 0 },
  inversions: [],
};

export default async function RecruiterAnalyticsPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;

  const token = await getToken();
  const [defensibility, jobs] = token
    ? await Promise.all([fetchHiringDefensibility(token), fetchJobs(token)])
    : [null, []];

  return (
    <div className="flex flex-col gap-6">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Analytics
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Defensible hiring
        </h1>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Evidence that decisions track the interview scores — alignment
          between who you advance and who scores well, how many decisions are
          backed by a score, and the specific calls that need a documented
          rationale. All scoped to the active organization.
        </p>
      </section>
      <HiringDefensibilityView
        initial={defensibility ?? EMPTY}
        jobs={jobs.map((job) => ({ id: job.id, title: job.title }))}
      />
    </div>
  );
}
