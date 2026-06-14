import Link from "next/link";
import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight, BriefcaseBusiness, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchCandidateInvitations,
  fetchPublicJobsList,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  type CandidateJobInvitation,
  type PublicJobListItem,
} from "@/lib/api";

export default async function CandidateJobsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const [{ search }, { getToken }] = await Promise.all([searchParams, auth()]);
  const token = await getToken();
  const [invitations, publicJobs] = await Promise.all([
    token ? fetchCandidateInvitations(token) : Promise.resolve([]),
    fetchPublicJobsList({ search, pageSize: 24 }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <section className="border-b border-border pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Candidate jobs
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Browse interview-ready roles
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Start from a recruiter-authored job posting. Public roles are open to
          all candidates; private roles appear here only when your email was
          invited by the hiring team.
        </p>
      </section>

      <section className="grid gap-4">
        <SectionHeader
          title="Invited to you"
          detail={`${invitations.length} private invitation${invitations.length === 1 ? "" : "s"}`}
        />
        {invitations.length > 0 ? (
          <div className="grid gap-3">
            {invitations.map((invitation) => (
              <InvitationRow key={invitation.id} invitation={invitation} />
            ))}
          </div>
        ) : (
          <EmptyState text="No private invitations are attached to this account yet." />
        )}
      </section>

      <section className="grid gap-4">
        <div className="flex flex-col gap-4 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
          <SectionHeader
            title="Open positions"
            detail={`${publicJobs.total} public posting${publicJobs.total === 1 ? "" : "s"}`}
          />
          <form className="flex w-full gap-2 md:w-[360px]">
            <label className="relative flex-1">
              <span className="sr-only">Search jobs</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                name="search"
                defaultValue={search ?? ""}
                placeholder="Search title or company"
                className="h-10 w-full rounded-sm border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-ring"
              />
            </label>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>
        </div>
        {publicJobs.rows.length > 0 ? (
          <div className="grid gap-3">
            {publicJobs.rows.map((job) => (
              <PublicJobRow key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <EmptyState text="No public postings match this search." />
        )}
      </section>
    </div>
  );
}

function SectionHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

function InvitationRow({
  invitation,
}: {
  invitation: CandidateJobInvitation;
}) {
  return (
    <JobShell
      title={invitation.title}
      companyName={invitation.companyName}
      seniority={invitation.seniority}
      stages={invitation.stages}
      statusLabel={invitation.status}
      href={`/interview/sequential/setup?jobId=${invitation.jobId}`}
      disabled={!invitation.open}
      icon={<Lock className="h-4 w-4" />}
    />
  );
}

function PublicJobRow({ job }: { job: PublicJobListItem }) {
  return (
    <JobShell
      title={job.title}
      companyName={job.companyName}
      seniority={job.seniority}
      stages={job.stages}
      statusLabel="PUBLIC"
      href={`/interview/sequential/setup?jobId=${job.id}`}
      disabled={!job.open}
      icon={<BriefcaseBusiness className="h-4 w-4" />}
    />
  );
}

function JobShell({
  title,
  companyName,
  seniority,
  stages,
  statusLabel,
  href,
  disabled,
  icon,
}: {
  title: string;
  companyName: string | null;
  seniority: string;
  stages: string[];
  statusLabel: string;
  href: string;
  disabled: boolean;
  icon: ReactNode;
}) {
  return (
    <article className="grid gap-4 border border-border bg-card p-4 md:grid-cols-[1fr_auto] md:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-border px-2 py-1 font-mono text-[11px] uppercase text-muted-foreground">
            {icon}
            {statusLabel}
          </span>
          <span className="border border-border px-2 py-1 font-mono text-[11px] uppercase text-muted-foreground">
            {INTERVIEW_DIFFICULTY_LABELS[seniority as keyof typeof INTERVIEW_DIFFICULTY_LABELS] ?? seniority}
          </span>
        </div>
        <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        {companyName && (
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            {companyName}
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {stages
            .map(
              (stage) =>
                INTERVIEW_CATEGORY_LABELS[
                  stage as keyof typeof INTERVIEW_CATEGORY_LABELS
                ] ?? stage,
            )
            .join(" · ")}
        </p>
      </div>
      <Button
        asChild={!disabled}
        variant={disabled ? "outline" : "default"}
        disabled={disabled}
      >
        {disabled ? (
          <span>Closed</span>
        ) : (
          <Link href={href} className="gap-2">
            Start interview <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </Button>
    </article>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
      {text}
    </div>
  );
}
