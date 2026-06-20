import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";
import { RecruiterApplicationWorkspace } from "@/components/applications/recruiter-application-workspace";
import { OrgRequired } from "@/components/recruiter/org-required";
import { fetchRecruiterApplication } from "@/lib/api";

export default async function RecruiterApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { getToken, orgId }] = await Promise.all([params, auth()]);
  if (!orgId) return <OrgRequired />;
  const token = await getToken();
  const application = token ? await fetchRecruiterApplication(token, id) : null;
  if (!application) notFound();

  return (
    <div className="flex flex-col gap-7">
      <Link
        href="/recruiter/applications"
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to applications
      </Link>

      <section className="grid gap-5 border-b border-border pb-6 lg:grid-cols-[1fr_360px]">
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            {application.status} · {application.source.replaceAll("_", " ")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {application.candidateName ?? application.candidateEmail}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {application.candidateEmail}
          </p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Snapshot
          </p>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Candidate id</dt>
              <dd className="truncate font-mono">
                {application.candidateId ?? "not linked"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Created</dt>
              <dd>{new Date(application.createdAt).toLocaleDateString()}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Updated</dt>
              <dd>{new Date(application.updatedAt).toLocaleDateString()}</dd>
            </div>
          </dl>
        </div>
      </section>

      <RecruiterApplicationWorkspace application={application} />
    </div>
  );
}
