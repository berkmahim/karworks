import { auth } from "@clerk/nextjs/server";
import { JobPostInterviewBuilder } from "@/components/candidate/job-post-interview-builder";
import { fetchCandidateJobPosts } from "@/lib/api";

export default async function JobPostInterviewBuilderPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const posts = token ? await fetchCandidateJobPosts(token) : [];

  return <JobPostInterviewBuilder initialPosts={posts} />;
}
