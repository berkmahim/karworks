import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { CandidateLeaderboard } from "@/components/recruiter/candidate-leaderboard";
import { fetchJobs, fetchRecruiterCandidates } from "@/lib/api";

/**
 * Standalone candidate leaderboard. Complements the dashboard's
 * radar-comparison widget — that one's for picking two candidates to
 * compare; this one's for browsing the whole pipeline with sort/filter.
 */
export default async function RecruiterCandidatesPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;
  const token = await getToken();

  const [candidates, jobs] = await Promise.all([
    token ? fetchRecruiterCandidates(token) : Promise.resolve([]),
    token ? fetchJobs(token) : Promise.resolve([]),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Candidates
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Pipeline leaderboard
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sortable, filterable view of every candidate in the active
          organization. Open a row to review the scorecard and update pipeline
          status.
        </p>
      </section>

      <CandidateLeaderboard candidates={candidates} jobs={jobs} />
    </div>
  );
}
