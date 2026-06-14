import Link from "next/link";
import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  Users,
  PlusCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DataPanel,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CopyLinkButton } from "@/components/recruiter/copy-link-button";
import { JobRowActions } from "@/components/recruiter/job-row-actions";
import { OrgRequired } from "@/components/recruiter/org-required";
import {
  fetchJobs,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  JOB_WORK_MODE_LABELS,
  type JobPosting,
} from "@/lib/api"; /** * `/recruiter/jobs` — organization-scoped posting list. The backend enforces * recruiter role + active Clerk org; this page only renders the returned rows. */
export default async function RecruiterJobsPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    return <OrgRequired />;
  }
  const token = await getToken();
  const jobs = token ? await fetchJobs(token) : [];
  const activeCount = jobs.filter((job) => job.open).length;
  return (
    <div className="flex flex-col gap-8">
      {" "}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        {" "}
        <div>
          {" "}
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {" "}
            Recruiter jobs{" "}
          </p>{" "}
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {" "}
            Job pipelines{" "}
          </h1>{" "}
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {" "}
            Create a posting, configure the interview stages, then share the
            candidate link. Every applicant started from that link is tagged to
            this organization and posting.{" "}
          </p>{" "}
        </div>{" "}
        <Button size="lg" className="gap-2 self-start sm:self-auto" asChild>
          <Link href="/recruiter/jobs/new">
            {" "}
            <PlusCircle className="h-4 w-4" /> New posting{" "}
          </Link>
        </Button>{" "}
      </section>{" "}
      <section className="grid gap-4 sm:grid-cols-3">
        {" "}
        <SummaryCard
          label="Total postings"
          value={String(jobs.length)}
          icon={<BriefcaseBusiness className="h-4 w-4" />}
          hint="Every job posting created in this organization, including drafts, active, and closed roles."
        />{" "}
        <SummaryCard
          label="Active links"
          value={String(activeCount)}
          icon={<ArrowRight className="h-4 w-4" />}
          hint="Postings that are currently open and accepting candidates through their shareable interview link."
        />{" "}
        <SummaryCard
          label="Newest posting"
          value={
            jobs[0]
              ? new Date(jobs[0].createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "—"
          }
          icon={<CalendarClock className="h-4 w-4" />}
          hint="The date your most recently created posting was added."
        />{" "}
      </section>{" "}
      <DataPanel>
        {" "}
        <DataPanelHeader>
          {" "}
          <DataPanelTitle
            eyebrow="Postings"
            title="Configured interview links"
            description="Each row owns a candidate-facing pipeline link."
            hint="This table lists every posting in your organization. Each row is a role with its own candidate-facing interview link — share it, and every applicant who starts from it is automatically tagged to this posting."
          />{" "}
        </DataPanelHeader>{" "}
        {jobs.length === 0 ? (
          <div className="grid min-h-[260px] place-items-center border-t border-border px-6 py-12 text-center">
            {" "}
            <div className="max-w-md">
              {" "}
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
                {" "}
                <BriefcaseBusiness className="h-5 w-5" />{" "}
              </div>{" "}
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                {" "}
                No postings yet{" "}
              </h2>{" "}
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {" "}
                Create the first posting for this organization to generate a
                candidate interview link.{" "}
              </p>{" "}
              <Button className="mt-5 gap-2" asChild>
                <Link href="/recruiter/jobs/new">
                  {" "}
                  <PlusCircle className="h-4 w-4" /> Create posting{" "}
                </Link>
              </Button>{" "}
            </div>{" "}
          </div>
        ) : (
          <Table>
            
            <TableHeader>
              
              <TableRow className="hover:bg-transparent">
                
                <TableHead>Role</TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Seniority{" "}
                    <InfoHint content="The experience level this role targets (e.g. Junior, Mid, Senior). It sets the difficulty of the AI interview questions." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Stages{" "}
                    <InfoHint content="The ordered interview steps a candidate goes through for this posting — for example screening, technical, and coding rounds." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Status{" "}
                    <InfoHint content="Active = link accepts candidates. Draft = not yet live. Closed = no longer accepting. Expired = past its expiry date." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Expires{" "}
                    <InfoHint content="When the candidate link stops accepting new applicants. “Never” means the link stays open until you close the posting." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead className="text-right">
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Link{" "}
                    <InfoHint
                      content="Copy the shareable interview link for this posting and send it to candidates."
                      side="left"
                    />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              
              {jobs.map((job) => (
                <JobRow key={job.id} job={job} />
              ))}
            </TableBody>
          </Table>
        )}{" "}
      </DataPanel>{" "}
    </div>
  );
}
function SummaryCard({
  label,
  value,
  icon,
  hint,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardContent className="flex items-center justify-between p-5">
        {" "}
        <div>
          {" "}
          <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {" "}
            {label}{" "}
            {hint ? (
              <InfoHint content={hint} label={`About ${label}`} />
            ) : null}{" "}
          </p>{" "}
          <p className="mt-1 text-2xl font-semibold text-foreground">
            {value}
          </p>{" "}
        </div>{" "}
        <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-muted/40 text-primary">
          {" "}
          {icon}{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
} /** * Status badge palette: ACTIVE reads as "live/accepting" (emerald), CLOSED as * "no longer accepting" (zinc/muted), DRAFT as "not yet live" (amber). Unknown * statuses fall back to the muted style. */
function statusBadgeClasses(status: string, isExpired = false): string {
  if (isExpired) {
    return "border-red-400/20 bg-red-400/10 text-red-700 dark:text-red-300";
  }
  switch (status) {
    case "ACTIVE":
      return "border-emerald-400/20 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300";
    case "CLOSED":
      return "border-border bg-muted/40 text-muted-foreground";
    case "DRAFT":
      return "border-amber-400/20 bg-amber-400/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-border bg-muted/40 text-muted-foreground";
  }
}
function JobRow({ job }: { job: JobPosting }) {
  const detailsHref = `/recruiter/jobs/${job.id}`;
  return (
    <TableRow className="group">
      
      <TableCell>
        {" "}
        <Link
          href={detailsHref}
          className="font-medium text-foreground underline-offset-4 group-hover:text-primary group-hover:underline"
        >
          {" "}
          {job.title}{" "}
        </Link>{" "}
        <div className="mt-1 max-w-md truncate text-xs text-muted-foreground">
          {" "}
          {job.companyName ? `${job.companyName} · ` : ""}
          {job.location ? `${job.location} · ` : ""}
          {job.workMode ? `${JOB_WORK_MODE_LABELS[job.workMode]} · ` : ""}
          {job.visibility === "PRIVATE" ? "Invite-only" : "Public listing"} ·{" "}
          {job.description}{" "}
        </div>{" "}
        {job.skills.length > 0 && (
          <div className="mt-2 flex max-w-md flex-wrap gap-1">
            {job.skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </TableCell>
      <TableCell>{INTERVIEW_DIFFICULTY_LABELS[job.seniority]}</TableCell>
      <TableCell>
        {" "}
        <div className="flex flex-wrap gap-1.5">
          {" "}
          {job.stages.map((stage) => (
            <span
              key={stage}
              className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {" "}
              {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
            </span>
          ))}{" "}
        </div>{" "}
      </TableCell>
      <TableCell>
        {" "}
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClasses(job.status, job.isExpired)}`}
        >
          {" "}
          {job.isExpired ? "EXPIRED" : job.status}{" "}
        </span>{" "}
      </TableCell>
      <TableCell>{formatExpiry(job.expiresAt)}</TableCell>
      <TableCell className="text-right">
        {" "}
        {job.visibility === "PUBLIC" ? (
          <CopyLinkButton jobId={job.id} />
        ) : (
          <span className="text-xs text-muted-foreground">Invite-only</span>
        )}{" "}
      </TableCell>
      <TableCell>
        {" "}
        <div className="flex items-center justify-end gap-1.5">
          {" "}
          <Button
            asChild
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            title="View candidates"
          >
            <Link
              href={detailsHref}
              aria-label={`View candidates for ${job.title}`}
            >
              {" "}
              <Users className="h-4 w-4" />{" "}
            </Link>
          </Button>{" "}
          <JobRowActions jobId={job.id} status={job.status} />{" "}
        </div>{" "}
      </TableCell>
    </TableRow>
  );
}
function formatExpiry(expiresAt: string | null): string {
  if (!expiresAt) return "Never";
  const expiry = new Date(expiresAt);
  const now = new Date();
  const days = Math.ceil((expiry.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return "Expired";
  if (days === 0) return "Today";
  if (days === 1) return "1 day";
  return `${days} days`;
}
