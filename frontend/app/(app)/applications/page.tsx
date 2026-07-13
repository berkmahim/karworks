import { auth } from "@clerk/nextjs/server";
import { ApplicationsContent } from "@/components/applications/applications-content";
import { fetchCandidateApplications } from "@/lib/api";

/**
 * Candidate applications list. Server side handles auth + data fetching;
 * presentation is delegated to the `ApplicationsContent` client component
 * (animations, status badges, stats).
 */
export default async function CandidateApplicationsPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const applications = token
    ? await fetchCandidateApplications(token, true)
    : { rows: [], total: 0, page: 1, pageSize: 0 };

  return <ApplicationsContent applications={applications.rows} />;
}