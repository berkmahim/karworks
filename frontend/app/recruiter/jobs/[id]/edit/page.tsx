import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";
import { JobForm } from "@/components/recruiter/job-form";
import { OrgRequired } from "@/components/recruiter/org-required";
import {
  fetchActiveApplicationWorkflow,
  fetchJob,
} from "@/lib/api"; /** * `/recruiter/jobs/[id]/edit` — edit an existing posting. The backend scopes * the fetch to the active org, so a posting from another tenant (or a bad id) * comes back null → 404. Re-uses the same JobForm as the create flow. */
export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { getToken, orgId } = await auth();
  if (!orgId) {
    return <OrgRequired />;
  }
  const token = await getToken();
  const [job, workflow] = token
    ? await Promise.all([
        fetchJob(id, token),
        fetchActiveApplicationWorkflow(token, id),
      ])
    : [null, []];
  if (!job) {
    notFound();
  }
  return (
    <div className="mx-auto w-full max-w-5xl">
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
          Edit posting{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          {job.title}{" "}
        </h1>{" "}
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          Changes apply to new candidates who open the link. Existing in-flight
          interviews keep the configuration they started with.{" "}
        </p>{" "}
      </div>{" "}
      <JobForm job={job} initialWorkflow={workflow} />{" "}
    </div>
  );
}
