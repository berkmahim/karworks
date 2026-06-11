import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { CandidatesView } from "@/components/recruiter/candidates-view";
import {
  fetchJobs,
  fetchRecruiterCandidates,
} from "@/lib/api"; /** * Standalone candidate pipeline surface. Offers a drag-and-drop kanban board * and a sortable leaderboard table over the same org-scoped read model. * Complements the dashboard's radar-comparison widget (which is for picking two * candidates to compare). */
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
      {" "}
      <section className="border-b border-border pb-6">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {" "}
          Candidates{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Candidate pipeline{" "}
        </h1>{" "}
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          Drag candidates across stages on the board, or switch to the sortable
          leaderboard. Open a card to review the scorecard. Tick cards to move
          several at once.{" "}
        </p>{" "}
      </section>{" "}
      <CandidatesView candidates={candidates} jobs={jobs} />{" "}
    </div>
  );
}
