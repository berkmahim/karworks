import { auth } from "@clerk/nextjs/server";
import { fetchInterviews } from "@/lib/api";
import { InterviewsContent } from "@/components/interviews/interviews-content";

/**
 * Full interview history. Server side handles auth + data fetching;
 * presentation is delegated to the `InterviewsContent` client component.
 */
export default async function InterviewHistoryPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const interviews = token ? await fetchInterviews(token) : [];

  return <InterviewsContent interviews={interviews} />;
}
