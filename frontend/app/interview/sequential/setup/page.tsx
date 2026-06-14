import Link from "next/link";
import type { ReactNode } from "react";
import { currentUser } from "@clerk/nextjs/server";
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { StartJobPipelineButton } from "@/components/interview/start-job-pipeline-button";
import {
  fetchPublicJob,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  JOB_WORK_MODE_LABELS,
} from "@/lib/api"; /** * Public recruiter magic-link landing: * `/interview/sequential/setup?jobId=<uuid>`. * * The job details render before authentication via `GET /public/jobs/:id`. * Starting the pipeline still requires Clerk sign-in because the created * SequentialInterview must be owned by a candidate. */
export default async function SequentialJobSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>;
}) {
  const [{ jobId }, user] = await Promise.all([searchParams, currentUser()]);
  const job = jobId ? await fetchPublicJob(jobId) : null;
  const returnPath = `/interview/sequential/setup${jobId ? `?jobId=${jobId}` : ""}`;
  if (!jobId || !job) {
    return (
      <PublicShell>
        {" "}
        <Card className="border-amber-500/25 bg-amber-500/5">
          {" "}
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            {" "}
            <AlertTriangle className="h-10 w-10 text-amber-600 dark:text-amber-400" />{" "}
            <div>
              {" "}
              <h1 className="text-xl font-semibold text-foreground">
                {" "}
                Job link unavailable{" "}
              </h1>{" "}
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                {" "}
                This interview link is missing, invalid, or no longer exists.
                Ask the recruiter for a fresh link.{" "}
              </p>{" "}
            </div>{" "}
            <Button variant="outline" asChild>
              <Link href="/">Go to karworks</Link>
            </Button>{" "}
          </CardContent>{" "}
        </Card>{" "}
      </PublicShell>
    );
  }
  return (
    <PublicShell>
      {" "}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {" "}
        <Card className="overflow-hidden border-border bg-card/85 ">
          {" "}
          <CardContent className="p-0">
            {" "}
            <div className="border-b border-border p-6 sm:p-8">
              {" "}
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {" "}
                <BriefcaseBusiness className="h-3.5 w-3.5" /> Recruiter
                interview link{" "}
              </div>{" "}
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                {" "}
                {job.title}{" "}
              </h1>{" "}
              <p className="mt-3 text-sm text-muted-foreground">
                {" "}
                Seniority bar: {INTERVIEW_DIFFICULTY_LABELS[job.seniority]}{" "}
              </p>{" "}
              {job.companyName && (
                <p className="mt-2 text-sm font-medium text-foreground">
                  {job.companyName}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                {job.location && (
                  <span className="border border-border px-2.5 py-1">
                    {job.location}
                  </span>
                )}
                {job.workMode && (
                  <span className="border border-border px-2.5 py-1">
                    {JOB_WORK_MODE_LABELS[job.workMode]}
                  </span>
                )}
                {job.skills.slice(0, 8).map((skill) => (
                  <span
                    key={skill}
                    className="border border-border px-2.5 py-1 font-mono text-[11px]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              {job.visibility === "PRIVATE" && (
                <p className="mt-4 border border-border bg-muted/30 p-3 text-sm leading-6 text-muted-foreground">
                  This posting is invitation-only. You can read the role
                  context here, but starting the interview requires signing in
                  with an email address invited by the recruiter.
                </p>
              )}
            </div>{" "}
            <div className="grid gap-6 p-6 sm:p-8">
              {" "}
              <section>
                {" "}
                <h2 className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  {" "}
                  Role context{" "}
                  <InfoHint content="The recruiter's description of the role you're interviewing for. The AI uses this to keep its questions relevant to the position." />{" "}
                </h2>{" "}
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                  {" "}
                  {job.description}{" "}
                </p>{" "}
              </section>{" "}
              <section>
                {" "}
                <h2 className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  {" "}
                  Interview stages{" "}
                  <InfoHint content="The sequence of interviews you'll complete for this job, in order. Each numbered stage is a separate session — you progress through them one at a time." />{" "}
                </h2>{" "}
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {" "}
                  {job.stages.map((stage, index) => (
                    <div
                      key={stage}
                      className="rounded-sm border border-border bg-muted/40 p-4"
                    >
                      {" "}
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {" "}
                        <span className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-400/25 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300">
                          {" "}
                          {index + 1}{" "}
                        </span>{" "}
                        Stage{" "}
                      </div>{" "}
                      <p className="mt-3 text-sm font-medium text-foreground">
                        {" "}
                        {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
                      </p>{" "}
                    </div>
                  ))}{" "}
                </div>{" "}
              </section>{" "}
            </div>{" "}
          </CardContent>{" "}
        </Card>{" "}
        <aside className="flex flex-col gap-4">
          {" "}
          <Card className="border-primary/20 bg-primary/5">
            {" "}
            <CardContent className="p-6">
              {" "}
              <div className="flex items-start gap-3">
                {" "}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
                  {" "}
                  {job.open ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}{" "}
                </div>{" "}
                <div>
                  {" "}
                  <h2 className="text-lg font-semibold text-foreground">
                    {" "}
                    {job.open ? "Ready when you are" : "Posting closed"}{" "}
                  </h2>{" "}
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {" "}
                    {job.open
                      ? job.visibility === "PRIVATE"
                        ? "Sign in with your invited email, then we will verify access and create the configured pipeline."
                        : "Sign in as a candidate, then we will create the configured pipeline and attach it to this job."
                      : "This job is no longer accepting interview submissions."}{" "}
                  </p>{" "}
                </div>{" "}
              </div>{" "}
              <div className="mt-6">
                {" "}
                {job.open && user ? (
                  <StartJobPipelineButton jobId={job.id} />
                ) : job.open ? (
                  <div className="grid gap-2">
                    {" "}
                    <Button size="lg" className="gap-2" asChild>
                      <Link
                        href={`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`}
                      >
                        {" "}
                        Sign in to start <ArrowRight className="h-4 w-4" />{" "}
                      </Link>
                    </Button>{" "}
                    <Button size="lg" variant="outline" asChild>
                      <Link
                        href={`/sign-up?redirect_url=${encodeURIComponent(returnPath)}`}
                      >
                        {" "}
                        Create candidate account{" "}
                      </Link>
                    </Button>{" "}
                  </div>
                ) : (
                  <Button size="lg" variant="outline" disabled>
                    {" "}
                    Closed
                  </Button>
                )}{" "}
              </div>{" "}
            </CardContent>{" "}
          </Card>{" "}
        </aside>{" "}
      </div>{" "}
    </PublicShell>
  );
}
function PublicShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground sm:px-6 lg:px-8">
      {" "}
      <div className="mx-auto max-w-6xl">
        {" "}
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-foreground"
        >
          {" "}
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-muted/50 text-emerald-700 dark:text-emerald-300">
            {" "}
            k{" "}
          </span>{" "}
          karworks{" "}
        </Link>{" "}
        {children}{" "}
      </div>{" "}
    </main>
  );
}
