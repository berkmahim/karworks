import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { CreateRecruiterApplicationForm } from "@/components/applications/create-recruiter-application-form";
import { OrgRequired } from "@/components/recruiter/org-required";
import { fetchJobs, fetchRecruiterApplications } from "@/lib/api";

export default async function RecruiterApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    status?: string;
    source?: string;
    jobId?: string;
    page?: string;
  }>;
}) {
  const [{ search, status, source, jobId, page }, { getToken, orgId }] =
    await Promise.all([searchParams, auth()]);
  if (!orgId) return <OrgRequired />;
  const token = await getToken();
  const [applications, jobs] = token
    ? await Promise.all([
        fetchRecruiterApplications(token, {
          search,
          status: isApplicationStatus(status) ? status : undefined,
          source: isApplicationSource(source) ? source : undefined,
          jobId: jobId || undefined,
          page: page ? Number(page) : undefined,
        }),
        fetchJobs(token),
      ])
    : [{ rows: [], total: 0, page: 1, pageSize: 25 }, []];

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Applications
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Application workflow
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Track every candidate process, assignment deadline, stage status, and
          internal review timeline independently from interview scorecards.
        </p>
      </section>

      <CreateRecruiterApplicationForm jobs={jobs} />

      <form className="grid gap-2 border border-border bg-card p-4 md:grid-cols-[1fr_180px_180px_220px_auto]">
        <input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search candidate, job, company, source"
          className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
        />
        <select
          name="status"
          defaultValue={isApplicationStatus(status) ? status : ""}
          className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
        >
          <option value="">Any status</option>
          {APPLICATION_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <select
          name="source"
          defaultValue={isApplicationSource(source) ? source : ""}
          className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
        >
          <option value="">Any source</option>
          {APPLICATION_SOURCES.map((option) => (
            <option key={option} value={option}>
              {option.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <select
          name="jobId"
          defaultValue={jobId ?? ""}
          className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
        >
          <option value="">Any job</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>
        <button className="h-10 border border-primary bg-primary px-4 text-sm font-medium text-primary-foreground">
          Filter
        </button>
      </form>

      <div className="border border-border bg-card">
        <div className="grid grid-cols-[1.2fr_1fr_150px_140px] border-b border-border px-4 py-3 font-mono text-xs uppercase text-muted-foreground">
          <span>Candidate</span>
          <span>Role</span>
          <span>Stage</span>
          <span>Status</span>
        </div>
        {applications.rows.length > 0 ? (
          <div className="divide-y divide-border">
            {applications.rows.map((application) => (
              <Link
                key={application.id}
                href={`/recruiter/applications/${application.id}`}
                className="grid grid-cols-[1.2fr_1fr_150px_140px] px-4 py-4 text-sm transition-colors hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {application.candidateName ?? application.candidateEmail}
                  </span>
                  <span className="block truncate text-muted-foreground">
                    {application.candidateEmail}
                  </span>
                </span>
                <span className="truncate">
                  {application.jobTitle}
                  {application.companyName ? (
                    <span className="block truncate text-muted-foreground">
                      {application.companyName}
                    </span>
                  ) : null}
                </span>
                <span>
                  {application.currentStageName}
                  <span className="block font-mono text-xs uppercase text-muted-foreground">
                    {application.currentStageStatus}
                  </span>
                </span>
                <span className="font-mono text-xs uppercase">
                  {application.status}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="p-8 text-sm text-muted-foreground">
            No applications match this filter.
          </div>
        )}
      </div>
    </div>
  );
}

const APPLICATION_STATUSES = [
  "APPLIED",
  "IN_PROGRESS",
  "UNDER_REVIEW",
  "REJECTED",
  "HIRED",
  "WITHDRAWN",
  "ARCHIVED",
] as const;

const APPLICATION_SOURCES = [
  "PUBLIC_JOB_PAGE",
  "RECRUITER_CREATED",
  "REFERRAL",
  "IMPORTED",
  "EXTERNAL",
] as const;

function isApplicationStatus(
  value: string | undefined,
): value is (typeof APPLICATION_STATUSES)[number] {
  return APPLICATION_STATUSES.includes(
    value as (typeof APPLICATION_STATUSES)[number],
  );
}

function isApplicationSource(
  value: string | undefined,
): value is (typeof APPLICATION_SOURCES)[number] {
  return APPLICATION_SOURCES.includes(
    value as (typeof APPLICATION_SOURCES)[number],
  );
}
