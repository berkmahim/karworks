import Link from "next/link";
import type { ReactNode } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Mic,
  TrendingUp,
  FileText,
  UserCog,
  Activity,
  ArrowRight,
  BarChart3,
  Layers,
  PlayCircle,
  CheckCircle2,
  Clock3,
  Gauge,
  BriefcaseBusiness,
} from "lucide-react";
import { StartInterviewButton } from "@/components/dashboard/start-interview-button";
import { ProfileBanner } from "@/components/dashboard/profile-banner";
import { ProgressChart } from "@/components/dashboard/progress-chart";
import { InterviewHistoryTable } from "@/components/dashboard/interview-history-table";
import { DailyChallengeCard } from "@/components/dashboard/daily-challenge-card";
import {
  fetchUserProfile,
  fetchInterviews,
  fetchGlobalReport,
  fetchBenchmarks,
  INTERVIEW_CATEGORY_LABELS,
  type InterviewListItem,
} from "@/lib/api";

function resumeInterviewHref(interview: InterviewListItem): string {
  if (interview.category === "LIVE_CODING")
    return `/interview/${interview.id}/coding`;
  if (interview.category === "AI_USAGE")
    return `/interview/${interview.id}/ai-usage`;
  if (interview.category === "ENGLISH_PROFICIENCY") {
    return `/interview/${interview.id}`;
  }
  return `/interview/${interview.id}`;
}

export default async function CandidateDashboardPage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const displayName = getDisplayName(user);
  const role = getUserRole(user);
  const isCandidate = role === "CANDIDATE" && !!user;
  const token = isCandidate ? await getToken() : null;
  const [profile, interviews, globalReport, benchmarks] = await Promise.all([
    token && user ? fetchUserProfile(user.id, token) : Promise.resolve(null),
    token ? fetchInterviews(token) : Promise.resolve<InterviewListItem[]>([]),
    token ? fetchGlobalReport(token) : Promise.resolve(null),
    token ? fetchBenchmarks(token) : Promise.resolve(null),
  ]);
  const hasTargetRole = !!profile?.targetRole;
  const hasTechStack = (profile?.techStack?.length ?? 0) > 0;
  const showProfileBanner = isCandidate && (!hasTargetRole || !hasTechStack);
  // Only count rows that BOTH say they have a score AND actually have
  // a non-null overallScore. Filtering twice (hasEvaluation + non-null
  // score) defends against the old `?? 0` bug where a hasEvaluation=true
  // row with a null overallScore would silently drag the average down
  // to zero. Live-coding interviews without a final submission yet
  // surface as hasEvaluation=false, so they correctly skip too.
  const scored = interviews.filter(
    (i) => i.hasEvaluation && i.overallScore != null,
  );
  // First unfinished row (newest first — `fetchInterviews` already sorts).
  // Powers the "Resume your interview" CTA above the KPI cards. Hidden
  // entirely when nothing is unfinished so the dashboard isn't cluttered.
  const nextUnfinished = interviews.find(
    (i) =>
      !i.hasEvaluation &&
      (i.status === "PENDING" || i.status === "IN_PROGRESS"),
  );
  const completedCount = scored.length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          scored.reduce((sum, i) => sum + (i.overallScore as number), 0) /
            completedCount,
        )
      : null;
  const hasResume = !!profile?.hasResume;
  const cvStrength = globalReport?.averageCvScore ?? null;
  const profileCompletion =
    [hasTargetRole, hasTechStack, hasResume].filter(Boolean).length * 33 +
    (hasTargetRole && hasTechStack && hasResume ? 1 : 0);
  const latestScore = scored[0]?.overallScore ?? null;
  const latestInterview = interviews[0] ?? null;
  const benchmark = benchmarks?.metrics[0] ?? null;
  return (
    <div className="flex flex-col gap-6">
      {" "}
      {showProfileBanner && <ProfileBanner />}{" "}
      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        {" "}
        <div className="relative overflow-hidden rounded-sm border border-border bg-card/80 p-6 sm:p-8">
          {" "}
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            {" "}
            <div className="max-w-2xl">
              {" "}
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
                {" "}
                <Gauge className="h-3.5 w-3.5 text-primary" /> Candidate command
                center{" "}
              </div>{" "}
              <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
                {" "}
                Welcome back, {displayName}{" "}
              </h1>{" "}
              <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
                {" "}
                Your workspace is organized around the next highest-signal
                action: profile quality, current interview state, and career
                evidence from completed evaluations.{" "}
              </p>{" "}
            </div>{" "}
            <div className="grid min-w-[280px] gap-3 rounded-sm border border-border bg-black/20 p-4">
              {" "}
              <StatusRow
                icon={<UserCog className="h-4 w-4" />}
                label="Profile readiness"
                value={`${profileCompletion}%`}
                active={profileCompletion === 100}
              />{" "}
              <StatusRow
                icon={<Mic className="h-4 w-4" />}
                label="Latest session"
                value={
                  latestInterview
                    ? new Date(latestInterview.createdAt).toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric" },
                      )
                    : "Not started"
                }
                active={!!latestInterview}
              />{" "}
              <StatusRow
                icon={<BarChart3 className="h-4 w-4" />}
                label="Latest score"
                value={latestScore != null ? `${latestScore}/100` : "Pending"}
                active={latestScore != null}
              />{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <aside className="grid gap-3 rounded-sm border border-border bg-card/70 p-5 ">
          {" "}
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {" "}
            Readiness{" "}
          </p>{" "}
          <div className="space-y-3">
            {" "}
            <ReadinessStep
              done={hasTargetRole}
              label="Target role selected"
            />{" "}
            <ReadinessStep done={hasTechStack} label="Tech stack calibrated" />{" "}
            <ReadinessStep
              done={hasResume}
              label="CV uploaded for analysis"
            />{" "}
          </div>{" "}
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted/60">
            {" "}
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${profileCompletion}%` }}
            />{" "}
          </div>{" "}
        </aside>{" "}
      </section>{" "}
      {nextUnfinished && <ResumeInterviewBanner interview={nextUnfinished} />}{" "}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {" "}
        <KpiCard
          icon={<Mic className="h-4 w-4" />}
          iconBg="bg-primary/10 text-primary"
          label="Completed"
          value={String(completedCount)}
          sub={
            completedCount > 0
              ? `${interviews.length} total sessions`
              : "Start your first"
          }
          hint="How many of your interviews have been fully evaluated and given a score."
        />{" "}
        <KpiCard
          icon={<BarChart3 className="h-4 w-4" />}
          iconBg="bg-success/10 text-success"
          label="Average Score"
          value={averageScore != null ? String(averageScore) : "—"}
          sub={averageScore != null ? "out of 100" : "No evaluations yet"}
          hint="The average of your scored interviews, out of 100. A quick read on your overall interview performance."
        />{" "}
        <KpiCard
          icon={<Activity className="h-4 w-4" />}
          iconBg="bg-muted/50 text-foreground"
          label="Benchmark"
          value={benchmark ? `${benchmark.percentile}%` : "—"}
          sub={
            benchmark
              ? `Percentile in ${benchmark.cohortSize} peer sessions`
              : "Complete an interview to compare"
          }
          hint="Where you rank against other candidates. A 90% benchmark means you scored higher than 90% of your peer cohort."
        />{" "}
        <KpiCard
          icon={<FileText className="h-4 w-4" />}
          iconBg="bg-zinc-500/10 text-zinc-700 dark:text-zinc-300"
          label="CV Strength"
          value={
            cvStrength != null
              ? String(cvStrength)
              : hasResume
                ? "Pending"
                : "—"
          }
          sub={
            cvStrength != null
              ? "out of 100"
              : hasResume
                ? "Generate report to see"
                : "Upload CV first"
          }
          hint="An AI rating of your uploaded CV out of 100, based on clarity, relevance, and impact. Upload a CV and generate a report to populate it."
        />{" "}
      </section>{" "}
      <section className="grid gap-6 xl:grid-cols-[420px_1fr]">
        {" "}
        <div className="grid gap-4">
          {" "}
          <SectionHeader
            label="Action cockpit"
            text="Primary work starts here."
          />{" "}
          <StartInterviewButton />{" "}
          <ActionTile
            href="/job-post-interview-builder"
            icon={<BriefcaseBusiness className="h-5 w-5" />}
            title="Job Post Interview Builder"
            text="Paste any external posting and run a job-specific interview."
            accent="primary"
          />{" "}
          <DailyChallengeCard />{" "}
          <ActionTile
            href="/interview/sequential/new"
            icon={<Layers className="h-5 w-5" />}
            title="Run a full pipeline"
            text="HR, technical, and live coding in one sitting."
            accent="primary"
          />{" "}
          <ActionTile
            href="/profile/setup"
            icon={<UserCog className="h-5 w-5" />}
            title="Update profile"
            text="Tune skills, experience, target role, and CV."
          />{" "}
          {hasResume && (
            <ActionTile
              href="/resume-analysis"
              icon={<FileText className="h-5 w-5" />}
              title="View CV analysis"
              text="Deep insight report, strengths, gaps, and strategy."
            />
          )}{" "}
          {globalReport ? (
            <ActionTile
              href="/reports/global"
              icon={<TrendingUp className="h-5 w-5" />}
              title="Career analysis"
              text={globalReport.technicalIdentity}
              accent="primary"
            />
          ) : null}{" "}
        </div>{" "}
        <div className="grid gap-4">
          {" "}
          <SectionHeader
            label="Performance"
            text="Trend line and detailed history."
          />{" "}
          <ProgressChart interviews={interviews} />{" "}
          <InterviewHistoryTable interviews={interviews} />{" "}
        </div>{" "}
      </section>{" "}
    </div>
  );
}
function ResumeInterviewBanner({
  interview,
}: {
  interview: InterviewListItem;
}) {
  return (
    <Card className="overflow-hidden border-primary/40 bg-primary/5">
      {" "}
      <CardContent className="grid gap-4 p-5 md:grid-cols-[auto_1fr_auto] md:items-center">
        {" "}
        <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
          {" "}
          <PlayCircle className="h-5 w-5" />{" "}
        </div>{" "}
        <div>
          {" "}
          <div className="text-sm font-medium text-foreground">
            {" "}
            Resume your{" "}
            {interview.category
              ? ` ${INTERVIEW_CATEGORY_LABELS[interview.category]}`
              : ""}{" "}
            interview{" "}
          </div>{" "}
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {" "}
            <span className="inline-flex items-center gap-1">
              {" "}
              <Clock3 className="h-3.5 w-3.5" /> Started{" "}
              {new Date(interview.createdAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}{" "}
            </span>{" "}
            <span>Pick up where you left off.</span>{" "}
          </div>{" "}
        </div>{" "}
        <Link
          href={resumeInterviewHref(interview)}
          className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {" "}
          Resume <ArrowRight className="h-3.5 w-3.5" />{" "}
        </Link>{" "}
      </CardContent>{" "}
    </Card>
  );
}
function SectionHeader({ label, text }: { label: string; text: string }) {
  return (
    <div>
      {" "}
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {" "}
        {label}{" "}
      </h2>{" "}
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>{" "}
    </div>
  );
}
function StatusRow({
  icon,
  label,
  value,
  active,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      {" "}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {" "}
        <span className={active ? "text-primary" : "text-muted-foreground"}>
          {" "}
          {icon}{" "}
        </span>{" "}
        {label}{" "}
      </div>{" "}
      <span className="text-sm font-semibold text-foreground">
        {value}
      </span>{" "}
    </div>
  );
}
function ReadinessStep({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      {" "}
      <span
        className={
          done
            ? "flex h-6 w-6 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary"
            : "flex h-6 w-6 items-center justify-center rounded-full border border-border bg-muted/40 text-muted-foreground"
        }
      >
        {" "}
        <CheckCircle2 className="h-3.5 w-3.5" />{" "}
      </span>{" "}
      <span className={done ? "text-foreground" : "text-muted-foreground"}>
        {" "}
        {label}{" "}
      </span>{" "}
    </div>
  );
}
function ActionTile({
  href,
  icon,
  title,
  text,
  accent = "muted",
}: {
  href: string;
  icon: ReactNode;
  title: string;
  text: string;
  accent?: "muted" | "primary";
}) {
  const active = accent === "primary";
  return (
    <Link
      href={href}
      className={
        active
          ? "group flex items-center gap-3 rounded-sm border border-primary/30 bg-primary/5 p-4 transition hover:border-primary/50 hover:bg-primary/10"
          : "group flex items-center gap-3 rounded-sm border border-border bg-card/75 p-4 transition hover:border-border hover:bg-muted/50"
      }
    >
      {" "}
      <div
        className={
          active
            ? "flex h-10 w-10 items-center justify-center rounded-sm bg-primary/15 text-primary"
            : "flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-muted/40 text-muted-foreground group-hover:text-foreground"
        }
      >
        {" "}
        {icon}{" "}
      </div>{" "}
      <div className="min-w-0 flex-1">
        {" "}
        <p className="text-sm font-medium text-foreground">{title}</p>{" "}
        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">
          {" "}
          {text}{" "}
        </p>{" "}
      </div>{" "}
      <ArrowRight
        className={
          active
            ? "h-4 w-4 text-primary opacity-70 transition group-hover:translate-x-0.5 group-hover:opacity-100"
            : "h-4 w-4 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
        }
      />{" "}
    </Link>
  );
}
function KpiCard({
  icon,
  iconBg,
  label,
  value,
  sub,
  hint,
}: {
  icon: ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
  hint?: ReactNode;
}) {
  return (
    <Card>
      {" "}
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        {" "}
        <CardTitle className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {" "}
          {label}{" "}
          {hint ? (
            <InfoHint content={hint} label={`About ${label}`} />
          ) : null}{" "}
        </CardTitle>{" "}
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-sm ${iconBg}`}
        >
          {" "}
          {icon}{" "}
        </div>{" "}
      </CardHeader>{" "}
      <CardContent>
        {" "}
        <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {" "}
          {value}{" "}
        </p>{" "}
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>{" "}
      </CardContent>{" "}
    </Card>
  );
}
