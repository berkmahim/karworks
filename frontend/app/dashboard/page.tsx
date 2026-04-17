import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Clock,
  TrendingUp,
  FileText,
} from "lucide-react";
import { StartInterviewButton } from "@/components/dashboard/start-interview-button";
import { ProfileBanner } from "@/components/dashboard/profile-banner";
import { PastInterviews } from "@/components/dashboard/past-interviews";
import { ProcessTracker } from "@/components/dashboard/process-tracker";
import { CvReviewCard } from "@/components/dashboard/cv-review-card";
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
  const lastInterview = interviews[0] ?? null;

  const hasResume = !!profile?.hasResume;
  const showCvReviewCard = hasResume && !globalReport;

  return (
    <div className="flex flex-col gap-8">
      {showProfileBanner && <ProfileBanner />}

      {/* ── Header ── */}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Candidate Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            Welcome back, {displayName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sharpen your skills with an AI-powered technical interview.
          </p>
        </div>
        <StartInterviewButton />
      </section>

      {/* ── Process Tracker ── */}
      {isCandidate && (
        <ProcessTracker
          profile={profile}
          interviews={interviews}
          globalReport={globalReport}
        />
      )}

      {/* ── CV Review Card (shown after resume upload, before global report) ── */}
      {showCvReviewCard && <CvReviewCard />}

      {/* ── Global Report CTA (shown once report exists) ── */}
      {globalReport && (
        <Link
          href="/reports/global"
          className="group flex items-center gap-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              Your Career Analysis is ready
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {globalReport.technicalIdentity} &middot; {globalReport.interviewCount} interview{globalReport.interviewCount > 1 ? "s" : ""} analysed
            </p>
          </div>
        </Link>
      )}

      {/* ── Stats row ── */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
          label="Interviews Completed"
          value={String(completedCount)}
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          label="Average Overall Score"
          value={averageScore != null ? `${averageScore}` : "—"}
        />
        <StatCard
          icon={<Clock className="h-4 w-4 text-muted-foreground" />}
          label="Last Interview"
          value={
            lastInterview
              ? new Date(lastInterview.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "Never"
          }
        />
      </section>

      {/* ── Past interviews ── */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Past Interviews
        </h2>
        <PastInterviews interviews={interviews} />
      </section>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
