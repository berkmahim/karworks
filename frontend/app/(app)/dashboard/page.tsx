import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Mic,
  TrendingUp,
  FileText,
  UserCog,
  Zap,
  ArrowRight,
  BarChart3,
  Layers,
  PlayCircle,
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
  INTERVIEW_CATEGORY_LABELS,
  type InterviewListItem,
} from "@/lib/api";

export default async function CandidateDashboardPage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const displayName = getDisplayName(user);
  const role = getUserRole(user);

  const isCandidate = role === "CANDIDATE" && !!user;

  const token = isCandidate ? await getToken() : null;
  const [profile, interviews, globalReport] = await Promise.all([
    token && user ? fetchUserProfile(user.id, token) : Promise.resolve(null),
    token ? fetchInterviews(token) : Promise.resolve<InterviewListItem[]>([]),
    token ? fetchGlobalReport(token) : Promise.resolve(null),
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

  return (
    <div className="flex flex-col gap-6">
      {showProfileBanner && <ProfileBanner />}

      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Welcome back, {displayName}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Here&apos;s your career preparation overview.
        </p>
      </div>

      {/* Resume in-progress interview — only shown when there's one to
          resume. Sits above the KPI cards so the candidate's most
          immediate action is the most prominent thing on the page. */}
      {nextUnfinished && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <PlayCircle className="h-5 w-5 text-primary" />
              <div>
                <div className="text-sm font-medium text-foreground">
                  Resume your
                  {nextUnfinished.category
                    ? ` ${INTERVIEW_CATEGORY_LABELS[nextUnfinished.category]}`
                    : ""}{" "}
                  interview
                </div>
                <div className="text-xs text-muted-foreground">
                  Started{" "}
                  {new Date(nextUnfinished.createdAt).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric" },
                  )}
                  {" — pick up where you left off."}
                </div>
              </div>
            </div>
            <Link
              href={
                nextUnfinished.category === "LIVE_CODING"
                  ? `/interview/${nextUnfinished.id}/coding`
                  : `/interview/${nextUnfinished.id}`
              }
              className="inline-flex items-center gap-1.5 self-start rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:self-auto"
            >
              Resume <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<Mic className="h-4 w-4" />}
          iconBg="bg-blue-500/10 text-blue-500"
          label="Interviews Completed"
          value={String(completedCount)}
          sub={completedCount > 0 ? `${interviews.length} total sessions` : "Start your first"}
        />
        <KpiCard
          icon={<BarChart3 className="h-4 w-4" />}
          iconBg="bg-emerald-500/10 text-emerald-500"
          label="Average Score"
          value={averageScore != null ? String(averageScore) : "—"}
          sub={averageScore != null ? "out of 100" : "No evaluations yet"}
        />
        <KpiCard
          icon={<Zap className="h-4 w-4" />}
          iconBg="bg-amber-500/10 text-amber-500"
          label="Credits Remaining"
          value="5"
          sub="Free plan"
        />
        <KpiCard
          icon={<FileText className="h-4 w-4" />}
          iconBg="bg-violet-500/10 text-violet-500"
          label="CV Strength"
          value={cvStrength != null ? String(cvStrength) : hasResume ? "Pending" : "—"}
          sub={cvStrength != null ? "out of 100" : hasResume ? "Generate report to see" : "Upload CV first"}
        />
      </section>

      {/* Split: Quick Actions + Recent Activity */}
      <section className="grid gap-6 lg:grid-cols-5">
        {/* Quick Actions */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Actions
          </h2>

          {/* Daily challenge — top of stack so habit-formers see it first */}
          <DailyChallengeCard />

          {/* Sequential pipeline — the "full job interview simulation" path.
              Surfaced ahead of the single-stage StartInterviewButton because
              it's a higher-commitment, higher-signal experience. */}
          <Link
            href="/interview/sequential/new"
            className="group flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary/60 hover:bg-primary/10"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Layers className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                Run a full pipeline
              </p>
              <p className="text-xs text-muted-foreground">
                HR &rarr; Technical &rarr; Live Coding &mdash; in one sitting
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>

          <StartInterviewButton />

          <Link
            href="/profile/setup"
            className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
              <UserCog className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">Update Profile</p>
              <p className="text-xs text-muted-foreground">Edit your skills, experience & CV</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>

          {hasResume && (
            <Link
              href="/resume-analysis"
              className="group flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 transition-colors hover:border-primary/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">View CV Analysis</p>
                <p className="text-xs text-muted-foreground">Deep insight report &middot; strengths, weaknesses, strategy</p>
              </div>
              <ArrowRight className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          )}

          {globalReport ? (
            <Link
              href="/reports/global"
              className="group flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 transition-colors hover:border-emerald-500/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">Career Analysis</p>
                <p className="text-xs text-muted-foreground">
                  {globalReport.technicalIdentity}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          ) : null}
        </div>

        {/* Progress chart */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Progress
          </h2>
          <ProgressChart interviews={interviews} />
        </div>
      </section>

      {/* Full interview history */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Interview History
        </h2>
        <InterviewHistoryTable interviews={interviews} />
      </section>
    </div>
  );
}

function KpiCard({
  icon,
  iconBg,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}

