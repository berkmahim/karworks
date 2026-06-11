import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { JobForm } from "@/components/recruiter/job-form";
import { fetchJobTemplates } from "@/lib/api"; /** * `/recruiter/jobs/new` — create a job posting. Gated by the recruiter * layout (RECRUITER role + active org). After creation the form routes to * the job list where the candidate magic link can be copied. We also load the * org's saved templates so the form can offer a "start from a template" picker. */
export default async function NewJobPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const templates = token ? await fetchJobTemplates(token) : [];
  return (
    <div className="mx-auto w-full max-w-3xl">
      {" "}
      <Link
        href="/recruiter/jobs"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {" "}
        <ArrowLeft className="h-4 w-4" /> Back to jobs{" "}
      </Link>{" "}
      <div className="mb-8">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {" "}
          New posting{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Create a job posting{" "}
        </h1>{" "}
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          Configure the interview pipeline, then share the generated link with
          candidates.{" "}
        </p>{" "}
      </div>{" "}
      <JobForm templates={templates} />{" "}
    </div>
  );
}
