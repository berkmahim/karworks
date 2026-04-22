import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Mic,
  TrendingUp,
  FileText,
  UserCog,
  Zap,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { StartInterviewButton } from "@/components/dashboard/start-interview-button";
import { ProfileBanner } from "@/components/dashboard/profile-banner";
import {
  fetchUserProfile,
  fetchInterviews,
  fetchGlobalReport,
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

  const evaluated = interviews.filter((i) => i.hasEvaluation);
  const completedCount = evaluated.length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          evaluated.reduce((sum, i) => sum + (i.overallScore ?? 0), 0) /
            completedCount,
        )
      : null;

  const hasResume = !!profile?.hasResume;
  const cvStrength = globalReport?.averageCvScore ?? null;
  const recentInterviews = interviews.slice(0, 3);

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

        {/* Recent Activity */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Recent Activity
            </h2>
            {interviews.length > 3 && (
              <Link href="/interviews" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            )}
          </div>

          {recentInterviews.length === 0 ? (
            <Card className="bg-card border-border">
              <CardContent className="pt-8 pb-8 flex flex-col items-center gap-2 text-center">
                <Mic className="h-6 w-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  No interviews yet. Start one to see your activity here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card border-border overflow-hidden">
              <div className="divide-y divide-border">
                {recentInterviews.map((interview) => (
                  <RecentInterviewRow key={interview.id} interview={interview} />
                ))}
              </div>
            </Card>
          )}
        </div>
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

function RecentInterviewRow({ interview }: { interview: InterviewListItem }) {
  const date = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  const statusBadge = interview.hasEvaluation ? (
    <Badge className="gap-1 text-[10px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3" /> Evaluated
    </Badge>
  ) : interview.status === "PENDING" || interview.status === "IN_PROGRESS" ? (
    <Badge className="gap-1 text-[10px] border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
      <Clock className="h-3 w-3" /> In progress
    </Badge>
  ) : (
    <Badge className="gap-1 text-[10px] border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
      <AlertCircle className="h-3 w-3" /> {interview.status}
    </Badge>
  );

  const content = (
    <div className={`flex items-center gap-4 px-5 py-3.5 ${interview.hasEvaluation ? "hover:bg-muted/50 cursor-pointer" : ""} transition-colors`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-foreground">Interview</span>
          {statusBadge}
        </div>
        <span className="text-xs text-muted-foreground">{date}</span>
      </div>

      {interview.hasEvaluation ? (
        <div className="flex items-center gap-4 text-sm tabular-nums">
          <ScorePill label="CV" value={interview.cvScore} />
          <ScorePill label="Int" value={interview.interviewScore} />
          <ScorePill label="All" value={interview.overallScore} bold />
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">No scores</span>
      )}
    </div>
  );

  if (interview.hasEvaluation) {
    return (
      <Link href={`/interview/${interview.id}/results`} className="block">
        {content}
      </Link>
    );
  }
  return content;
}

function ScorePill({
  label,
  value,
  bold = false,
}: {
  label: string;
  value?: number | null;
  bold?: boolean;
}) {
  const color =
    value == null
      ? "text-muted-foreground"
      : value >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : value >= 60
      ? "text-blue-600 dark:text-blue-400"
      : value >= 40
      ? "text-amber-600 dark:text-amber-400"
      : "text-red-600 dark:text-red-400";

  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`${bold ? "font-bold" : "font-semibold"} ${color}`}>
        {value ?? "—"}
      </span>
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
  );
}
