import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";
import { CandidateApplicationWorkspace } from "@/components/applications/candidate-application-workspace";
import { fetchCandidateApplication } from "@/lib/api";

export default async function CandidateApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { getToken }] = await Promise.all([params, auth()]);
  const token = await getToken();
  const application = token ? await fetchCandidateApplication(token, id) : null;
  if (!application) notFound();

  return (
    <div className="flex flex-col gap-7">
      <Link
        href="/applications"
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to applications
      </Link>

      <section className="border-b border-border pb-6">
        <p className="font-mono text-xs uppercase text-muted-foreground">
          {application.status}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Application process
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          This page shows the candidate-visible timeline. Internal recruiter
          notes, private scorecards, and audit metadata are intentionally
          hidden.
        </p>
      </section>

      <CandidateApplicationWorkspace application={application} />
    </div>
  );
}
