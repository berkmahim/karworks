import { auth } from "@clerk/nextjs/server";
import { JobsContent } from "@/components/jobs/jobs-content";
import {
  fetchCandidateInvitations,
  fetchPublicJobsList,
  type JobWorkMode,
} from "@/lib/api";

const WORK_MODE_FILTERS: JobWorkMode[] = ["REMOTE", "HYBRID", "ON_SITE"];

function isJobWorkMode(value: unknown): value is JobWorkMode {
  return (
    typeof value === "string" &&
    WORK_MODE_FILTERS.includes(value as JobWorkMode)
  );
}

/**
 * Candidate job browser. Server side handles auth, search-param parsing, and
 * data fetching; presentation is delegated to the `JobsContent` client
 * component (animations + search form interactivity).
 */
export default async function CandidateJobsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    location?: string;
    workMode?: JobWorkMode;
  }>;
}) {
  const [{ search, location, workMode }, { getToken }] = await Promise.all([
    searchParams,
    auth(),
  ]);
  const normalizedWorkMode = isJobWorkMode(workMode) ? workMode : undefined;
  const token = await getToken();
  const [invitations, publicJobs] = await Promise.all([
    token ? fetchCandidateInvitations(token) : Promise.resolve([]),
    fetchPublicJobsList({
      search,
      location,
      workMode: normalizedWorkMode,
      pageSize: 24,
    }),
  ]);

  return (
    <JobsContent
      invitations={invitations}
      publicJobs={publicJobs}
      search={search}
      location={location}
      workMode={normalizedWorkMode}
    />
  );
}