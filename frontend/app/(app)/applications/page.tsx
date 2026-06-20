import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { BriefcaseBusiness } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchCandidateApplications } from "@/lib/api";

export default async function CandidateApplicationsPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const applications = token
    ? await fetchCandidateApplications(token, true)
    : { rows: [], total: 0, page: 1, pageSize: 0 };

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Applications
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Your application timeline
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Track every role you have applied to, see the current stage, and open
          assignments or review notes without losing the process history.
        </p>
      </section>

      {applications.rows.length > 0 ? (
        <div className="divide-y divide-border border border-border bg-card">
          {applications.rows.map((application) => (
            <Link
              key={application.id}
              href={`/applications/${application.id}`}
              className="grid gap-3 p-4 transition-colors hover:bg-muted/40 md:grid-cols-[1fr_auto] md:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 border border-border px-2 py-1 font-mono text-[11px] uppercase text-muted-foreground">
                    <BriefcaseBusiness className="h-3.5 w-3.5" />
                    {application.status}
                  </span>
                  <span className="font-mono text-[11px] uppercase text-muted-foreground">
                    {application.currentStageStatus}
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-semibold tracking-tight">
                  {application.jobTitle}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[application.companyName, application.location]
                    .filter(Boolean)
                    .join(" · ") || "Company details pending"}
                </p>
              </div>
              <div className="text-left md:text-right">
                <p className="text-sm font-medium">
                  {application.currentStageName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Updated {new Date(application.updatedAt).toLocaleDateString()}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="border border-dashed border-border bg-card p-8">
          <h2 className="text-lg font-semibold">No applications yet</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Browse public roles or open a private invitation to create a
            structured application timeline.
          </p>
          <Button asChild className="mt-5">
            <Link href="/jobs">Browse jobs</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
